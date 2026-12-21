import { get } from "node:https";
import { isIP } from "node:net";
import { lookup } from "node:dns/promises";
import { once } from "node:events";
import ipaddr from "ipaddr.js";

export const pdfLimit = 25 * 1024 * 1024;
export const isPDF = buffer => buffer.subarray(0, 5).toString("latin1") === "%PDF-";

export function publicURL(value) {
  if (typeof value !== "string" || value.length > 2048 || !/^https:\/\//i.test(value)) return null;
  try {
    const url = new URL(value);
    const host = url.hostname;
    if (url.port || url.username || url.password || !host.includes(".") ||
        isIP(host) || host.startsWith("[") || /(?:^|\.)(?:local|localhost|internal)\.?$/.test(host)) return null;
    url.hash = "";
    return url;
  } catch { return null; }
}

export function driveLinks(url) {
  if (url.hostname !== "drive.google.com") return null;
  const id = url.pathname.match(/^\/file\/d\/([^/]+)/)?.[1] ||
    (["/open","/uc"].includes(url.pathname) && url.searchParams.get("id"));
  if (!id || !/^[a-zA-Z0-9_-]{5,180}$/.test(id)) return null;
  const key = url.searchParams.get("resourcekey");
  const suffix = key ? "resourcekey=" + encodeURIComponent(key) : "";
  const base = "https://drive.google.com/file/d/" + id;
  return {
    show: base + "/preview" + (suffix ? "?" + suffix : ""),
    open: base + "/view" + (suffix ? "?" + suffix : ""),
    download: "https://drive.google.com/uc?export=download&id=" + id + (suffix ? "&" + suffix : "")
  };
}

// Only admin-stored URLs are read. Pin a public IPv4 address on each hop,
// keep TLS hostname verification, and never forward cookies or auth headers.
export function publicAddress(address) {
  return isIP(address) === 4 && ipaddr.parse(address).range() === "unicast" &&
    !/^198\.(18|19)\./.test(address) && address !== "168.63.129.16";
}

async function openPDF(value, signal, hops = 0) {
  const url = publicURL(value);
  if (!url || hops > 3) throw Error("Invalid PDF location");
  const { address } = await lookup(url.hostname, {family:4});
  if (!publicAddress(address)) throw Error("Invalid PDF address");
  signal.throwIfAborted();
  const response = await new Promise((resolve,reject) => {
    get(url, {signal, agent:false, family:4, lookup: (_host,_options,cb) => cb(null,address,4),
      headers:{ Accept:"application/pdf, application/octet-stream" }
    },resolve).once("error",reject);
  });
  if ([301,302,303,307,308].includes(response.statusCode) && response.headers.location) {
    response.destroy();
    return openPDF(new URL(response.headers.location,url).href,signal,hops + 1);
  }
  if (response.statusCode !== 200 || Number(response.headers["content-length"]) > pdfLimit) {
    response.destroy();
    throw Error("Cannot read PDF");
  }
  return response;
}

// Validate a small prefix before sending any content. Never embed upstream HTML.
export async function readPDF(url, res, open = openPDF) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  const timer = setTimeout(abort, res ? 60000 : 15000);
  res?.once("close",abort);
  try {
    const stream = await open(url,controller.signal);
    let bytes = 0, prefix = Buffer.alloc(0), checked = false;
    for await (let chunk of stream) {
      bytes += chunk.length;
      if (bytes > pdfLimit) throw Error("File too large");
      if (!checked) {
        prefix = Buffer.concat([prefix,chunk]);
        if (prefix.length < 5) continue;
        if (!isPDF(prefix)) throw Error("PDF required");
        if (!res) return;
        checked = true;
        chunk = prefix;
        res.type("application/pdf").set("X-Content-Type-Options","nosniff");
      }
      if (!res.write(chunk)) await once(res,"drain",{signal:controller.signal});
    }
    if (!checked) throw Error("Empty PDF");
    res.end();
  } finally {
    clearTimeout(timer);
    res?.off("close",abort);
    abort();
  }
}
