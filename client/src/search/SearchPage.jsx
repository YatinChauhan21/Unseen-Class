import React, { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../api";
import { RESOURCE_TYPES } from "./filters";

const empty = { subjects: [], chapters: [], resources: [], hasMore: false };
function ResultGroup({ title, items, kind }) {
  if (!items.length) return null;
  return <section className="search-group">
    <div className="practice-heading"><h2>{title}</h2><span>{items.length}</span></div>
    <div className="search-results">
      {items.map(item => <Link to={item.path} className="search-result" key={item._id}>
        <span className="search-result-symbol" aria-hidden="true">{kind === "resource" ? "RES" : kind === "subject" ? "S" : "CH"}</span>
        <div>
          {item.type && <span className="resource-type">{item.type}</span>}
          <h3>{item.title || item.name}</h3>
          {(item.subject || item.chapter) && <p>{[item.subject, item.chapter].filter(Boolean).join(" · ")}</p>}
          {item.description && <p className="search-description">{item.description}</p>}
        </div>
        <span className="search-arrow" aria-hidden="true">→</span>
      </Link>)}
    </div>
  </section>;
}

export default function SearchPage() {
  const [params, setParams] = useSearchParams();
  const query = (params.get("q") || "").slice(0, 100);
  const rawType = params.get("type") || "";
  const type = RESOURCE_TYPES.includes(rawType) ? rawType : "";
  const [results, setResults] = useState(empty);
  const [status, setStatus] = useState("idle");
  const [retry, setRetry] = useState(0);
  const active = query.trim().length >= 2 || !!type;

  useEffect(() => {
    const previous = document.title;
    document.title = "Search study material | UnseenClass";
    return () => { document.title = previous; };
  }, []);

  useEffect(() => {
    if (!active) { setResults(empty); setStatus("idle"); return; }
    setStatus("loading");
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const response = await api.get("/public/search", { params: { q: query.trim(), type }, signal: controller.signal });
        if (!controller.signal.aborted) { setResults(response.data); setStatus("ready"); }
      } catch {
        if (!controller.signal.aborted) { setResults(empty); setStatus("error"); }
      }
    }, 220);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [query, type, active, retry]);

  function update(key, value) {
    const updated = new URLSearchParams(params);
    if (value) updated.set(key, value);
    else updated.delete(key);
    setParams(updated, { replace: true });
  }

  const total = results.subjects.length + results.chapters.length + results.resources.length;
  return <section className="section page search-page">
    <Link to="/" className="back">← Home</Link>
    <span className="eyebrow">STUDY MATERIAL</span>
    <h1>Search UnseenClass</h1>
    <p className="muted">Find subjects, chapters, notes, MCQs, formulas and previous-year papers.</p>
    <div className="practice-panel search-panel">
      <label className="filter-search-label"><span>Search study material</span><input type="search" autoFocus maxLength={100} value={query} onChange={e => update("q", e.target.value)} placeholder="Try Gravitation, Science 2 or PYQ…" /></label>
      <div className="filter-chips" role="group" aria-label="Filter search by resource type">
        <button type="button" onClick={() => update("type", "")} className={!type ? "selected" : ""} aria-pressed={!type}>All</button>
        {RESOURCE_TYPES.map(kind => <button type="button" key={kind} onClick={() => update("type", kind)} className={type === kind ? "selected" : ""} aria-pressed={type === kind}>{kind}</button>)}
      </div>
    </div>
    <div className="search-status" role="status" aria-live="polite">
      {status === "idle" && <div className="empty">Enter at least two characters or select a resource type.</div>}
      {status === "loading" && <div className="empty">Searching study material…</div>}
      {status === "error" && <div className="empty">Search is unavailable right now. <button className="practice-text-btn" onClick={() => setRetry(n => n + 1)}>Try again</button></div>}
      {status === "ready" && (total ? <p className="muted">{total} {total === 1 ? "result" : "results"}{results.hasMore ? " shown. Refine your search for more specific results." : " found."}</p> : <div className="empty">No matching materials. Try a different keyword or clear the filter.</div>)}
    </div>
    {status === "ready" && <>
      <ResultGroup title="Subjects" items={results.subjects} kind="subject" />
      <ResultGroup title="Chapters" items={results.chapters} kind="chapter" />
      <ResultGroup title="Study materials" items={results.resources} kind="resource" />
    </>}
  </section>;
}
