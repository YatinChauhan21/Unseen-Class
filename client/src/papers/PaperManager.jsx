import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api, authConfig } from "../api";
import "./papers.css";

const endpoint = "/admin/practice-papers";

function DocumentField({slot,current}) {
  const required = slot === "paper";
  const [mode,setMode] = useState(current?"keep":required?"upload":"none");
  const label = required ? "Question paper" : "Answer key";
  const modes = [
    ...(current ? [["keep","Keep current"]] : []),
    ["upload","Upload PDF"],["link","PDF link"],
    ...(!required ? [["none",current?"Remove":"Add later"]] : [])
  ];
  return <fieldset className="pp-source">
    <legend>{label}{!required && <small>Optional</small>}</legend>
    <div className="pp-modes">
      {modes.map(([value,text])=><label key={value}>
        <input type="radio" name={slot+"Mode"} value={value} checked={mode===value} onChange={()=>setMode(value)}/>{text}
      </label>)}
    </div>
    {mode==="keep" && <a className="pp-existing" href={current.url} target="_blank" rel="noopener noreferrer">Open {current.name || "current PDF"} ↗</a>}
    {mode==="none" && <p>{current?"Saving will remove this answer key.":"You can add solutions at any time."}</p>}
    {mode==="upload" && <>
      <input required type="file" name={slot} aria-label={label+" PDF"} accept="application/pdf,.pdf"
        onChange={e=>e.target.setCustomValidity(e.target.files[0]?.size>25*1024*1024 ? "Choose a PDF up to 25 MB." : "")}/>
      <p>PDF only, up to 25 MB</p>
    </>}
    {mode==="link" && <>
      <input required type="url" name={slot+"Url"} aria-label={label+" link"} placeholder="https://…" maxLength={2048} pattern="https://.*" title="Enter a public HTTPS link"/>
      <p>Use a public PDF or Google Drive file link. Allow anyone with the link to view and download it.</p>
    </>}
  </fieldset>;
}

export default function PaperManager({subjects,onUnauthorized}) {
  const [papers,setPapers] = useState([]);
  const [editing,setEditing] = useState(null);
  const [subject,setSubject] = useState("");
  const [filter,setFilter] = useState("");
  const [revision,setRevision] = useState(0);
  const [attempt,setAttempt] = useState(0);
  const [loading,setLoading] = useState(true);
  const [loadError,setLoadError] = useState("");
  const [saving,setSaving] = useState(false);
  const [notice,setNotice] = useState(null);
  const region = useRef(null);
  const logout = useRef(onUnauthorized);
  useEffect(()=>{
    if (window.matchMedia("(max-width:800px)").matches) region.current?.scrollIntoView({block:"start"});
  },[]);
  useEffect(()=>{
    const controller = new AbortController();
    setLoading(true);
    setLoadError("");
    api.get(endpoint,{...authConfig(),signal:controller.signal}).then(r=>setPapers(r.data))
      .catch(error=>{
        if (controller.signal.aborted) return;
        if (error.response?.status===401) return logout.current();
        setLoadError(error.response?.data?.message || "Could not load saved papers.");
      }).finally(()=>{if(!controller.signal.aborted) setLoading(false);});
    return ()=>controller.abort();
  },[attempt]);
  const subjectName = item => subjects.find(s=>s._id===item.subject)?.name;
  function reset(item = null) {
    setEditing(item);
    if (item) setSubject(subjectName(item)?item.subject:"");
    setRevision(n=>n+1);
    setNotice(null);
    region.current?.scrollIntoView({block:"start"});
  }
  function failed(error) {
    if (error.response?.status===401) return onUnauthorized();
    setNotice({error:true,text:error.response?.data?.message || "Could not save changes. Please try again."});
    region.current?.scrollIntoView({block:"start"});
  }
  async function submit(event) {
    event.preventDefault();
    if (saving) return;
    const body = new FormData(event.currentTarget);
    body.set("published",String(body.has("published")));
    if (editing) body.set("version",String(editing.version));
    setNotice(null);
    setSaving(true);
    try {
      const {data} = editing ? await api.put(endpoint+"/"+editing._id,body,authConfig()) : await api.post(endpoint,body,authConfig());
      setPapers(rows=>editing?rows.map(r=>r._id===data._id ? data : r):[data,...rows]);
      if (filter && filter!==subject) setFilter(subject);
      reset();
      setNotice({text:data.published?"Paper published.":"Draft saved.",item:data});
    } catch(error) { failed(error); }
    finally { setSaving(false); }
  }
  async function remove(item) {
    if (saving || !window.confirm('Delete “'+item.title+'” and its uploaded PDFs? This cannot be undone.')) return;
    setSaving(true);
    try {
      await api.delete(endpoint+"/"+item._id,authConfig());
      setPapers(rows=>rows.filter(p=>p._id!==item._id));
      if (editing?._id===item._id) reset();
      setNotice({text:"Paper deleted."});
    } catch(error) { failed(error); }
    finally { setSaving(false); }
  }
  const visible = papers.filter(p=>!filter || p.subject===filter);
  const choices = subjects.map(s=><option key={s._id} value={s._id}>{s.name}</option>);
  return <div ref={region} className="pp-admin">
    {notice && <div role={notice.error?"alert":"status"} className={notice.error?"error":"success"}>
      {notice.text} {notice.item?.published && <Link to={"/practice-papers/"+notice.item.subject} target="_blank" rel="noopener noreferrer">View on website ↗</Link>}
    </div>}
    <section className="panel">
      <div className="panel-title"><div><h2>{editing?"Edit practice paper":"Add practice paper"}</h2>
        <p>Choose an existing subject and attach the paper and its solutions.</p></div></div>
      {!subjects.length && <p className="muted">Add a subject in Subjects before creating a paper.</p>}
      <form key={revision} onSubmit={submit}>
        <fieldset className="pp-form" disabled={saving || loading || !subjects.length}>
          <label>Subject<select name="subject" required value={subject} onChange={e=>setSubject(e.target.value)}>
            <option value="">Choose a subject</option>{choices}
          </select></label>
          <label>Paper title<input name="title" required maxLength={150} defaultValue={editing?.title} placeholder="e.g. Model Paper 1"/></label>
          <label className="pp-wide">Description <small>Optional</small>
            <input name="description" maxLength={500} defaultValue={editing?.description} placeholder="e.g. Full syllabus · 40 marks · 2 hours"/>
          </label>
          <DocumentField slot="paper" current={editing?.paper}/>
          <DocumentField slot="answers" current={editing?.answers}/>
          <div className="pp-wide pp-submit">
            <label className="check"><input type="checkbox" name="published" defaultChecked={editing?.published ?? true}/>Visible to students</label>
            {editing && <button type="button" className="pp-btn" onClick={()=>reset()}>Cancel</button>}
            <button type="submit" className="primary-btn">{saving?"Saving…":editing?"Save changes":"Save paper"}</button>
          </div>
        </fieldset>
      </form>
    </section>
    <section className="panel">
      <div className="panel-title"><h2>Practice Papers</h2>
        <select aria-label="Filter saved papers by subject" value={filter} onChange={e=>setFilter(e.target.value)}><option value="">All subjects</option>{choices}</select>
      </div>
      {loadError ? <p role="alert">{loadError} <button className="practice-text-btn" onClick={()=>setAttempt(n=>n+1)}>Retry</button></p>
        : loading ? <p role="status">Loading papers…</p>
        : visible.length===0 ? <p className="muted">No papers saved here yet.</p>
        : visible.map(item=><div key={item._id} className="pp-record">
            <div className="pp-title"><small>{subjectName(item) || "Subject removed"} · {subjectName(item)?(item.published?"Published":"Draft"):"Hidden"}</small>
              <h3>{item.title}</h3>
              <a href={item.paper.url} target="_blank" rel="noopener noreferrer">Paper ↗</a>
              {item.answers ? <a href={item.answers.url} target="_blank" rel="noopener noreferrer">Answers ↗</a> : <small>No answer key</small>}
            </div>
            <button className="pp-btn" disabled={saving} onClick={()=>reset(item)}>Edit</button>
            <button className="danger-btn" disabled={saving} onClick={()=>remove(item)}>Delete</button>
          </div>)}
    </section>
  </div>;
}
