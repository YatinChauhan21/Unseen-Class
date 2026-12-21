import React, { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api";
import "./papers.css";

function Icon({name}) {
  const paths = {
    paper:"M14 3H5v18h14V8z M14 3v5h5 M9 12h6 M9 16h5",
    answers:"M14 3H5v18h14V8z M14 3v5h5 M8 14l2.5 2.5L16 11",
    down:"M7 10l5 5 5-5",
    download:"M12 3v12 M7 10l5 5 5-5 M4 16v4h16v-4",
    show:"M2 12q10-15 20 0-10 15-20 0z M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
    close:"M6 6l12 12 M18 6L6 18"
  };
  return <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7"><path d={paths[name]}/></svg>;
}

function Download({doc}) {
  const [status,setStatus] = useState("");
  if (doc.drive) return <a className="pp-btn" target="_blank" rel="noopener noreferrer" href={doc.drive.download}><Icon name="download"/>Download</a>;
  async function save() {
    setStatus("busy");
    try {
      const {data} = await api.get(doc.path+"/download",{responseType:"blob"});
      if (data.type !== "application/pdf" || !data.size) throw Error();
      const link = document.createElement("a");
      link.href = URL.createObjectURL(data);
      link.download = doc.title.replace(/[\\/:*?"<>|]/g,"-") + " - " + doc.label + ".pdf";
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(()=>URL.revokeObjectURL(link.href),30000);
      setStatus("");
    } catch { setStatus("failed"); }
  }
  return <>
    <button className="pp-btn" disabled={status==="busy"} onClick={save}><Icon name="download"/>{status==="busy"?"Saving…":"Download"}</button>
    {status==="failed" && <span role="alert">Download failed. Please try again.</span>}
  </>;
}

function Preview({doc,close}) {
  const dialog = useRef(null);
  const [loading,setLoading] = useState(true);
  const src = doc.drive?.show || api.getUri({url:doc.path+"/show"});
  useEffect(()=>{
    const el = dialog.current;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    el.showModal();
    return ()=>{ el.close(); document.body.style.overflow = overflow; };
  },[]);
  return <dialog className="pp-viewer" ref={dialog} aria-labelledby="preview-title" onCancel={close}>
    <div className="pp-toolbar">
      <div className="pp-title"><small>{doc.label}</small><h2 id="preview-title">{doc.title}</h2></div>
      <button aria-label="Close preview" className="pp-btn pp-close" onClick={close}><Icon name="close"/></button>
    </div>
    <div className="pp-frame">
      {loading && <span role="status">Loading PDF…</span>}
      <iframe title={doc.title+" — "+doc.label} src={src} onLoad={()=>setLoading(false)} referrerPolicy="no-referrer"/>
    </div>
    <div className="pp-toolbar pp-viewer-foot">
      <a href={doc.drive?.open || src} target="_blank" rel="noopener noreferrer">Open in new tab ↗</a>
      <Download doc={doc}/>
    </div>
  </dialog>;
}

const labels = { paper:"Question paper", answers:"Answer key" };
function PaperRow({row,active,select,show}) {
  const doc = active && {title:row.title,label:labels[active],drive:row[active].drive,path:"/public/practice-papers/"+row._id+"/"+active};
  const panel = "options-"+row._id;
  return <article className="pp-row">
    <div className="pp-summary">
      <span className="pp-file"><Icon name="paper"/></span>
      <div className="pp-title">
        <h2>{row.title}</h2>
        {row.description && <p>{row.description}</p>}
        {!row.answers && <small>Answer key not yet available</small>}
      </div>
      <div className="pp-actions">
        {Object.keys(labels).map(slot=>row[slot] &&
          <button key={slot} className={"pp-btn pp-"+slot} onClick={()=>select(active===slot ? "" : slot)}
            aria-expanded={active===slot} aria-controls={panel}>
            {slot==="paper"?"Paper":"Answers"}<Icon name="down"/>
          </button>)}
      </div>
    </div>
    <div id={panel} hidden={!doc}>
      {doc && <div className="pp-tray" key={active}>
        <span><Icon name={active}/>{doc.label}</span>
        <button className="pp-btn" onClick={()=>show(doc)}><Icon name="show"/>Show</button>
        <Download doc={doc}/>
      </div>}
    </div>
  </article>;
}

function PaperList({papers}) {
  const [selection,setSelection] = useState(null);
  const [preview,setPreview] = useState(null);
  const [query,setQuery] = useState("");
  const term = query.trim().toLowerCase();
  const rows = papers.filter(p=>(p.title+" "+p.description).toLowerCase().includes(term));
  if (!papers.length) return <p className="empty">No practice papers have been published for this subject yet.</p>;
  return <>
    <div className="pp-list-top">
      <strong role="status">{rows.length} {rows.length===1?"paper":"papers"}</strong>
      <input type="search" placeholder="Find a paper" aria-label="Find a paper" value={query} onChange={event=>setQuery(event.target.value)}/>
    </div>
    <div className="pp-list">
      {rows.map(row=><PaperRow key={row._id} row={row} active={selection?.id===row._id && selection.slot}
        select={slot=>setSelection({id:row._id,slot})} show={setPreview}/>)}
    </div>
    {!rows.length && <p className="empty">No papers match your search. <button className="practice-text-btn" onClick={()=>setQuery("")}>Clear search</button></p>}
    {preview && <Preview doc={preview} close={()=>setPreview(null)}/>}
  </>;
}

function PapersPage({subjectId}) {
  const [data,setData] = useState(null);
  const [error,setError] = useState("");
  const [attempt,setAttempt] = useState(0);
  useEffect(()=>{
    const controller = new AbortController();
    setError("");
    const path = subjectId ? "/public/practice-papers/"+encodeURIComponent(subjectId) : "/public/subjects";
    api.get(path,{signal:controller.signal}).then(response=>setData(response.data))
      .catch(err=>{if (!controller.signal.aborted) setError(err.response?.data?.message || "Could not load practice papers.");});
    return ()=>controller.abort();
  },[subjectId,attempt]);
  return <section className="section page pp-page">
    {subjectId ? <Link className="back" to="/practice-papers">← All practice papers</Link> : <span className="eyebrow">Maharashtra SSC · Class 10</span>}
    <h1>{data?.subject ? data.subject.name+" practice papers" : "Practice Papers"}</h1>
    <p className="muted">{subjectId ? "Choose Paper or Answers to view the PDF or save it for later." : "Choose a subject to find question papers and answer keys."}</p>
    {error ? <p className="empty" role="alert">{error} <button className="practice-text-btn" onClick={()=>setAttempt(n=>n+1)}>Try again</button></p>
      : !data ? <p className="loader" role="status">Loading…</p>
      : subjectId ? <PaperList papers={data.papers}/>
      : data.length ? <div className="subject-grid">
          {data.map(s=><Link key={s._id} className="subject-card" to={"/practice-papers/"+s._id}>
            <span className="subject-icon" aria-hidden="true">{s.icon && !/^\?+$/.test(s.icon) ? s.icon : <Icon name="paper"/>}</span>
            <div><h2>{s.name}</h2><p>View papers</p></div><span className="arrow" aria-hidden="true">→</span>
          </Link>)}
        </div> : <p className="empty">Subjects will appear here when they are added.</p>}
  </section>;
}

export default function PracticePapers() {
  const {subjectId} = useParams();
  return <PapersPage key={subjectId || "all"} subjectId={subjectId}/>;
}
