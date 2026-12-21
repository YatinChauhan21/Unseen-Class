import { Router } from "express";
import multer from "multer";
import { requireAdmin } from "../middleware/auth.js";
import { getPaperStore } from "./store.js";
import { uploadToCloudinary, removeFromCloudinary } from "../utils/pdfStorage.js";
import { publicURL, driveLinks, readPDF, isPDF, pdfLimit } from "./pdf.js";

const slots = ["paper","answers"];
const multipart = multer({
  storage:multer.memoryStorage(),
  limits:{fileSize:pdfLimit,files:2,fields:12,fieldSize:8192}
}).fields(slots.map(name=>({name,maxCount:1})));

class PaperError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const invalid = message => new PaperError(400,message);
const missing = () => new PaperError(404,"This paper or answer key is unavailable.");
const conflict = () => new PaperError(409,"This paper has changed. Refresh the list before editing again.");
function id(value) {
  if (typeof value !== "string" || !/^[0-9a-f]{24}$/i.test(value)) throw invalid("Choose a valid subject or paper.");
  return value;
}
async function uploadFile(file) {
  const result = await uploadToCloudinary(file,{folder:"unseen-class/practice-papers",allowed_formats:["pdf"]});
  return {url:result.secure_url,assetId:result.public_id,name:file.originalname};
}

function describe(row, admin = false) {
  function document(item) {
    if (!item) return null;
    if (admin) return {url:item.url, name:item.name, uploaded:!!item.assetId};
    return {drive:driveLinks(new URL(item.url))};
  }
  return {
    _id:row._id,subject:row.subject,title:row.title,description:row.description,
    paper:document(row.paper),answers:document(row.answers),
    ...(admin ? {published:row.published,version:row.__v} : {})
  };
}

export function createPaperRouters({
  getStore = getPaperStore, authenticate = requireAdmin, upload = uploadFile,
  destroy = assetId => removeFromCloudinary(assetId,{invalidate:true}),
  read = readPDF
} = {}) {
  const admin = Router(), student = Router();
  const route = handler => async (req,res) => {
    res.set("Cache-Control","no-store");
    try { await handler(req,res,await getStore()); }
    catch (error) {
      if (res.headersSent) return res.destroy();
      res.removeHeader("Content-Disposition");
      if (req.params.action==="show") {
        return res.status(error.status || 503).type("text/plain").send("This PDF is unavailable. Please close the preview and try again later.");
      }
      if (error instanceof PaperError) return res.status(error.status).json({message:error.message});
      console.error("Practice paper service:",error.name);
      res.status(503).json({message:"Practice papers are temporarily unavailable. Please try again."});
    }
  };
  async function clean(items) {
    for (const item of items) {
      if (!item?.assetId) continue;
      try { await destroy(item.assetId); }
      catch { console.warn("A replaced practice PDF could not be removed from Cloudinary."); }
    }
  }

  student.get("/:subjectId",route(async (req,res,store) => {
    const subject = await store.subject(id(req.params.subjectId));
    if (!subject) throw new PaperError(404,"This subject is no longer available.");
    const rows = await store.list({subject:subject._id,published:true});
    res.json({subject,papers:rows.map(row=>describe(row))});
  }));
  student.get("/:id/:slot/:action",route(async (req,res,store) => {
    const {slot,action} = req.params;
    if (!slots.includes(slot) || !["show","download"].includes(action)) throw missing();
    const row = await store.get({_id:id(req.params.id),published:true});
    if (!row?.[slot] || !(await store.subject(row.subject))) throw missing();
    const url = row[slot].url;
    const drive = driveLinks(new URL(url));
    if (drive) return res.redirect(drive[action]);
    const name = row.title.replace(/[^A-Za-z0-9_-]+/g,"-").slice(0,80);
    const filename = (name || "practice") + "-" + slot + ".pdf";
    res.set("Content-Disposition",(action==="show"?"inline":"attachment")+'; filename="'+filename+'"');
    try { await read(url,res); }
    catch { throw new PaperError(502,"Could not load this PDF. Please check the link or try again later."); }
  }));

  admin.use(authenticate);
  admin.get("/",route(async (_req,res,store) => {
    res.json((await store.list()).map(row=>describe(row,true)));
  }));

  const parse = (req,res,next) => multipart(req,res,error => {
    if (!error) return next();
    const size = error.code === "LIMIT_FILE_SIZE";
    res.status(size?413:400).json({message:size?"Each PDF must be 25 MB or smaller.":"Check the form and attach at most one PDF per field."});
  });
  const save = route(async (req,res,store) => {
    const previous = req.params.id ? await store.get({_id:id(req.params.id)}) : null;
    if (req.params.id && !previous) throw missing();
    const body = req.body || {};
    if (previous && String(previous.__v) !== String(body.version)) throw conflict();
    const subject = id(body.subject);
    const title = typeof body.title === "string" ? body.title.trim() : "";
    const description = typeof body.description === "string" ? body.description.trim() : "";
    if (!title || title.length > 150 || description.length > 500) throw invalid("Enter a title up to 150 characters and a description up to 500.");
    if (!await store.subject(subject)) throw invalid("Select an existing subject.");
    const values = {subject,title,description,published:body.published === "true" || body.published === true};
    const files = [];
    for (const slot of slots) {
      const mode = body[slot+"Mode"];
      const file = req.files?.[slot]?.[0];
      const label = slot === "paper" ? "question paper" : "answer key";
      if (file && mode !== "upload") throw invalid("Choose one source for the "+label+".");
      if (mode === "keep" && previous?.[slot]) values[slot] = previous[slot];
      else if (mode === "none" && slot === "answers") values.answers = null;
      else if (mode === "upload") {
        if (!file || !isPDF(file.buffer)) throw invalid("Upload a valid PDF for the "+label+".");
        files.push({slot,file});
      } else if (mode === "link") {
        const url = publicURL(body[slot+"Url"]);
        if (!url) throw invalid("Use a public HTTPS link for the "+label+".");
        if (url.hostname === "drive.google.com") {
          if (!driveLinks(url)) throw invalid("Use a Google Drive file link for the "+label+", not a folder.");
        } else {
          try { await read(url.href); }
          catch { throw invalid("Could not open the "+label+". Use a public direct PDF link up to 25 MB or upload the PDF."); }
        }
        values[slot] = previous?.[slot]?.url === url.href ? previous[slot] : {url:url.href};
      } else throw invalid("Choose a PDF or link for the "+label+".");
    }
    const added = [];
    let saved;
    try {
      for (const {slot,file} of files) {
        try { values[slot] = await upload(file); }
        catch { throw new PaperError(502,"PDF upload failed. Check your Cloudinary configuration and file size."); }
        added.push(values[slot]);
      }
      saved = previous ? await store.update(previous._id,previous.__v,values) : await store.create(values);
      if (!saved) throw conflict();
    } catch (error) {
      await clean(added);
      throw error;
    }
    if (previous) await clean(slots.filter(slot=>previous[slot]?.assetId && previous[slot].assetId !== saved[slot]?.assetId)
      .map(slot=>previous[slot]));
    res.status(previous?200:201).json(describe(saved,true));
  });
  admin.post("/",parse,save);
  admin.put("/:id",parse,save);
  admin.delete("/:id",route(async (req,res,store) => {
    const old = await store.remove(id(req.params.id));
    if (!old) throw missing();
    await clean([old.paper,old.answers]);
    res.status(204).end();
  }));
  return {admin,public:student};
}
