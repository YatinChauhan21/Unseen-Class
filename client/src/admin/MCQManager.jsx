import React, { useEffect, useRef, useState } from "react";
import { api, authConfig } from "../api";
import { csvTemplate, readMCQFile } from "./mcqImport";
import "./mcqAdmin.css";

const emptyForm=()=>({text:"",options:["","","",""],answer:0,explanation:"",published:false});
const messageOf=err=>err?.response?.data?.message||err?.message||"Something went wrong. Please try again.";
const letters=["A","B","C","D"];

function downloadTemplate(){
  const url=URL.createObjectURL(new Blob([csvTemplate],{type:"text/csv;charset=utf-8;"}));
  const a=document.createElement("a");a.href=url;a.download="UnseenClass_MCQ_Template.csv";a.click();
  window.setTimeout(()=>URL.revokeObjectURL(url),1000);
}

function ErrorRows({errors}){
  if(!errors?.length)return null;
  return <div className="mcq-import-errors" role="alert">
    <strong>{errors.length} {errors.length===1?"row needs":"rows need"} correction</strong>
    <ul>{errors.slice(0,15).map((row,i)=><li key={i}>Row {row.line}: {row.message}</li>)}</ul>
    {errors.length>15&&<small>And {errors.length-15} more. Correct the spreadsheet and upload it again.</small>}
  </div>;
}

export default function MCQManager({onUnauthorized}){
  const [catalog,setCatalog]=useState(null);
  const [loading,setLoading]=useState(true);
  const [catalogError,setCatalogError]=useState("");
  const [subjectId,setSubjectId]=useState("");
  const [chapterId,setChapterId]=useState("");
  const [mode,setMode]=useState(null);
  const [form,setForm]=useState(emptyForm);
  const [editId,setEditId]=useState("");
  const [bulk,setBulk]=useState(null);
  const [fileName,setFileName]=useState("");
  const [bulkPublish,setBulkPublish]=useState(false);
  const [bulkErrors,setBulkErrors]=useState([]);
  const [reading,setReading]=useState(false);
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState(null);
  const [questionList,setQuestionList]=useState({questions:[],total:0});
  const [query,setQuery]=useState("");
  const [status,setStatus]=useState("all");
  const [page,setPage]=useState(1);
  const [revision,setRevision]=useState(0);
  const [listState,setListState]=useState("loading");
  const [newSubject,setNewSubject]=useState("");
  const [newChapter,setNewChapter]=useState("");
  const [newNumber,setNewNumber]=useState("");
  const editor=useRef(null);
  const fileTicket=useRef(0);
  const pageSize=20;

  const subject=catalog?.subjects?.find(s=>s.id===subjectId)||catalog?.subjects?.[0];
  const chapter=subject?.chapters.find(c=>c.id===chapterId)||subject?.chapters[0];
  const currentChapter=chapter?.id||"";

  function unauthorized(err){
    if(err?.response?.status===401||err?.response?.status===403){onUnauthorized?.();return true;}
    return false;
  }

  async function loadCatalog({signal,initial=false}={}){
    if(initial){setLoading(true);setCatalogError("");}
    try{
      const {data}=await api.get("/admin/mcq/catalog",{...authConfig(),signal});
      if(signal?.aborted)return;
      setCatalog(data);setCatalogError("");
    }catch(err){
      if(signal?.aborted)return;
      if(!unauthorized(err))setCatalogError(messageOf(err));
    }finally{if(!signal?.aborted)setLoading(false);}
  }

  useEffect(()=>{
    const controller=new AbortController();
    loadCatalog({signal:controller.signal,initial:true});
    return ()=>controller.abort();
  },[]);

  useEffect(()=>{
    if(!catalog?.managed||!currentChapter)return;
    const controller=new AbortController();
    setListState("loading");
    const timer=setTimeout(async()=>{
      try{
        const {data}=await api.get("/admin/mcq/questions",{...authConfig(),signal:controller.signal,params:{chapter:currentChapter,q:query.trim(),status,page,pageSize}});
        if(!controller.signal.aborted){setQuestionList(data);setListState("ready");}
      }catch(err){
        if(!controller.signal.aborted&&!unauthorized(err))setListState("error");
      }
    },180);
    return ()=>{clearTimeout(timer);controller.abort();};
  },[currentChapter,query,status,page,revision,catalog?.managed]);

  function resetEditor(){
    ++fileTicket.current;setReading(false);setMode(null);setEditId("");setForm(emptyForm());setBulk(null);setFileName("");setBulkErrors([]);setBulkPublish(false);
  }
  function selectScope(nextSubject,nextChapter){
    resetEditor();setSubjectId(nextSubject);setChapterId(nextChapter);setQuery("");setStatus("all");setPage(1);setNotice(null);
  }
  function showMode(next){
    resetEditor();setNotice(null);setMode(next);
    setTimeout(()=>editor.current?.scrollIntoView({block:"nearest",behavior:"smooth"}),30);
  }
  async function refresh(){
    await loadCatalog();setRevision(n=>n+1);
  }
  async function action(callback){
    if(busy)return;
    setBusy(true);setNotice(null);
    try{await callback();}
    catch(err){if(!unauthorized(err))setNotice({type:"error",text:messageOf(err)});}
    finally{setBusy(false);}
  }

  function initialize(){
    action(async()=>{
      const {data}=await api.post("/admin/mcq/initialize",{},authConfig());
      await refresh();
      setNotice({type:"success",text:`MCQ Manager initialized. ${data.inserted} starter questions imported.`});
    });
  }
  function saveQuestion(event){
    event.preventDefault();
    if(!currentChapter)return;
    action(async()=>{
      const payload={...form,chapterId:currentChapter,answer:Number(form.answer)};
      if(editId)await api.put(`/admin/mcq/questions/${editId}`,payload,authConfig());
      else await api.post("/admin/mcq/questions",payload,authConfig());
      setNotice({type:"success",text:editId?"Question updated.":"Question added."});resetEditor();setPage(1);await refresh();
    });
  }
  function editQuestion(q){
    resetEditor();setForm({text:q.text,options:[...q.options],answer:q.answer,explanation:q.explanation||"",published:q.published});setEditId(q.id);setMode("manual");setNotice(null);
    setTimeout(()=>editor.current?.scrollIntoView({block:"start",behavior:"smooth"}),30);
  }
  function toggle(q){
    action(async()=>{
      await api.patch(`/admin/mcq/questions/${q.id}/publish`,{published:!q.published},authConfig());
      setNotice({type:"success",text:q.published?"Question moved to draft.":"Question published."});setPage(1);await refresh();
    });
  }
  function remove(q){
    if(!window.confirm("Permanently delete this MCQ? Existing PDF resources will not be affected."))return;
    action(async()=>{
      await api.delete(`/admin/mcq/questions/${q.id}`,authConfig());
      if(questionList.questions.length===1&&page>1)setPage(n=>n-1);
      setNotice({type:"success",text:"Question deleted."});await refresh();
    });
  }
  async function chooseFile(event){
    const file=event.target.files?.[0];
    const ticket=++fileTicket.current;
    setBulk(null);setBulkErrors([]);setFileName(file?.name||"");setNotice(null);
    if(!file){setReading(false);return;}
    setReading(true);
    try{
      const parsed=await readMCQFile(file);
      if(ticket===fileTicket.current){setBulk(parsed);setBulkErrors(parsed.errors);}
    }catch(err){if(ticket===fileTicket.current)setNotice({type:"error",text:messageOf(err)});}
    finally{if(ticket===fileTicket.current)setReading(false);}
  }
  function importFile(){
    if(!bulk||bulkErrors.length||!bulk.rows.length||!currentChapter)return;
    action(async()=>{
      try{
        const {data}=await api.post("/admin/mcq/import",{chapterId:currentChapter,published:bulkPublish,rows:bulk.rows},authConfig());
        setNotice({type:"success",text:`${data.inserted} imported, ${data.skipped} duplicate${data.skipped===1?"":"s"} skipped. ${bulkPublish?"Published immediately.":"Saved as drafts."}`});
        resetEditor();setPage(1);await refresh();
      }catch(err){
        setBulkErrors(err.response?.data?.errors||[]);throw err;
      }
    });
  }
  function addChapter(event){
    event.preventDefault();
    action(async()=>{
      const {data}=await api.post("/admin/mcq/chapters",{subjectName:newSubject.trim(),chapterName:newChapter.trim(),number:newNumber},authConfig());
      setNewSubject("");setNewChapter("");setNewNumber("");
      await refresh();selectScope(data.subjectId,data.id);setNotice({type:"success",text:"Practice chapter is ready. Add questions or upload a file."});
    });
  }
  function publishChapter(published){
    const n=published?(chapter.count-chapter.published):chapter.published;
    if(!n||!window.confirm(`${published?"Publish":"Unpublish"} ${n} questions in ${chapter.name}?`))return;
    action(async()=>{
      const {data}=await api.post(`/admin/mcq/chapters/${chapter.id}/publish`,{published},authConfig());
      setNotice({type:"success",text:`${data.changed} questions ${published?"published":"moved to draft"}.`});setPage(1);await refresh();
    });
  }

  if(loading)return <section className="panel mcq-manager"><div className="loader mcq-loader">Loading MCQ Manager…</div></section>;
  if(!catalog)return <section className="panel mcq-manager"><h2>MCQ Manager</h2><div className="error" role="alert">{catalogError||"MCQ storage could not be reached."}</div><p className="muted">Check access to the separate MCQ database. Existing study materials are unaffected.</p><button className="primary-btn" onClick={()=>loadCatalog({initial:true})}>Retry</button></section>;
  if(!catalog.managed)return <section className="panel mcq-manager mcq-setup">
    <span className="eyebrow">PRACTICE HUB</span><h2>Set up MCQ Manager</h2>
    <p>Import the existing {catalog.starterCount||100} starter MCQs into the separate MCQ database. After setup, you can add, edit, publish and upload questions without redeploying.</p>
    <div className="mcq-isolation">Your existing subjects, chapters, PDF files and download counts will not be modified.</div>
    {(notice||catalogError)&&<div className={notice?.type||"error"} role="status">{notice?.text||catalogError}</div>}
    <button className="primary-btn" disabled={busy} onClick={initialize}>{busy?"Importing starter questions…":"Initialize MCQ Manager"}</button>
  </section>;

  const maxPage=Math.max(1,Math.ceil(questionList.total/pageSize));

  return <section className="mcq-manager">
    <div className="mcq-heading">
      <div><h2>MCQ Manager</h2><p className="muted">Manage interactive practice questions independently of PDF resources.</p></div>
      <span className="mcq-db-tag">Separate database</span>
    </div>
    {(notice||catalogError)&&<div className={notice?.type||"error"} role={notice?.type==="error"||catalogError?"alert":"status"}>{notice?.text||catalogError}</div>}
    <div className="mcq-stats">
      <div><strong>{catalog.total}</strong><span>Total questions</span></div>
      <div><strong>{catalog.published}</strong><span>Published</span></div>
      <div><strong>{catalog.total-catalog.published}</strong><span>Drafts</span></div>
    </div>
    <div className="panel mcq-scope">
      <div className="mcq-scope-inputs">
        <label>Practice subject<select aria-label="Practice subject" value={subject?.id||""} disabled={busy} onChange={e=>selectScope(e.target.value,"")}>{catalog.subjects.map(s=><option value={s.id} key={s.id}>{s.name} ({s.count})</option>)}</select></label>
        <label>Practice chapter<select aria-label="Practice chapter" value={currentChapter} disabled={busy} onChange={e=>selectScope(subject.id,e.target.value)}>{subject?.chapters.map(c=><option key={c.id} value={c.id}>{c.number}. {c.name} ({c.count})</option>)}</select></label>
      </div>
      {chapter&&<div className="mcq-chapter-info"><strong>{chapter.count} questions</strong><span>{chapter.published} published · {chapter.count-chapter.published} drafts</span></div>}
      <div className="mcq-tools">
        <button className="primary-btn" disabled={busy||!chapter} onClick={()=>showMode("manual")}>+ Add question</button>
        <button className="mcq-secondary" disabled={busy||!chapter} onClick={()=>showMode("bulk")}>Bulk upload</button>
        <button className="mcq-secondary" onClick={downloadTemplate}>Download CSV template</button>
      </div>
      <details className="mcq-new-chapter">
        <summary>Add a practice subject or chapter</summary>
        <form className="mcq-scope-inputs mcq-catalog-form" onSubmit={addChapter}>
          <label>Subject name<input required maxLength={100} list="mcq-subject-names" placeholder="Science 1 or a new subject" value={newSubject} onChange={e=>setNewSubject(e.target.value)} /></label>
          <datalist id="mcq-subject-names">{catalog.subjects.map(s=><option value={s.name} key={s.id}/>)}</datalist>
          <label>Chapter name<input required maxLength={160} value={newChapter} onChange={e=>setNewChapter(e.target.value)} placeholder="Name of the chapter" /></label>
          <label>Chapter number (optional)<input type="number" min={1} max={1000} value={newNumber} onChange={e=>setNewNumber(e.target.value)} placeholder="Auto" /></label>
          <button disabled={busy} className="mcq-secondary">Add chapter</button>
        </form>
      </details>
    </div>

    {mode==="manual"&&<form ref={editor} className="panel mcq-editor" onSubmit={saveQuestion}>
      <div className="mcq-panel-heading"><div><h3>{editId?"Edit question":"Add question"}</h3><p className="muted">{subject?.name} · {chapter?.name}</p></div><button type="button" className="mcq-secondary" disabled={busy} onClick={resetEditor}>Cancel</button></div>
      <label>Question<textarea required maxLength={600} value={form.text} onChange={e=>setForm({...form,text:e.target.value})} placeholder="Write a complete question" /></label>
      <fieldset className="mcq-options-grid"><legend>Options</legend>{letters.map((letter,i)=><label key={letter}>Option {letter}<input required maxLength={250} value={form.options[i]} onChange={e=>setForm({...form,options:form.options.map((o,j)=>j===i?e.target.value:o)})} /></label>)}</fieldset>
      <label>Correct answer<select value={form.answer} onChange={e=>setForm({...form,answer:Number(e.target.value)})}>{letters.map((letter,i)=><option value={i} key={letter}>{letter}{form.options[i]?" — "+form.options[i].slice(0,80):""}</option>)}</select></label>
      <label>Explanation (optional)<textarea maxLength={1000} value={form.explanation} onChange={e=>setForm({...form,explanation:e.target.value})} placeholder="Explain why the answer is correct" /></label>
      <label className="check mcq-check"><input type="checkbox" checked={form.published} onChange={e=>setForm({...form,published:e.target.checked})} /> Publish immediately</label>
      <button className="primary-btn" disabled={busy} type="submit">{busy?"Saving…":editId?"Save changes":"Add MCQ"}</button>
    </form>}

    {mode==="bulk"&&<div ref={editor} className="panel mcq-editor">
      <div className="mcq-panel-heading"><div><h3>Bulk upload</h3><p className="muted">{subject?.name} · {chapter?.name}</p></div><button type="button" className="mcq-secondary" disabled={busy} onClick={resetEditor}>Cancel</button></div>
      <p className="muted">Upload a CSV or XLSX workbook with the template columns. Use the first worksheet, up to 500 questions. Correct answers: A–D or 1–4. Duplicates in the selected chapter will be skipped, not overwritten.</p>
      <button className="mcq-secondary" onClick={downloadTemplate}>Download template</button>
      <label className="mcq-file-label">Select CSV or XLSX file<input type="file" accept=".csv,.xlsx" disabled={busy} onChange={chooseFile} /></label>
      {reading&&<p role="status">Reading spreadsheet…</p>}
      {bulk&&<div className="mcq-import-preview">
        <h4>{fileName} — {bulk.total} {bulk.total===1?"row":"rows"}, {bulk.rows.length} valid</h4>
        <ErrorRows errors={bulkErrors} />
        {bulk.rows.slice(0,5).map(row=><div key={row.line} className="mcq-preview-row"><strong>Row {row.line}: {row.text}</strong><span>Correct: {letters[row.answer]} — {row.options[row.answer]}</span></div>)}
        {bulk.rows.length>5&&<p className="muted">Showing the first five valid rows.</p>}
        <label className="check mcq-check"><input type="checkbox" checked={bulkPublish} onChange={e=>setBulkPublish(e.target.checked)} /> Publish immediately (otherwise import as drafts)</label>
        <button className="primary-btn" disabled={busy||reading||bulkErrors.length>0||!bulk.rows.length} onClick={importFile}>{busy?"Importing…":`Import ${bulk.rows.length} questions`}</button>
      </div>}
    </div>}

    <div className="panel mcq-list">
      <div className="mcq-panel-heading"><div><h3>Questions</h3><p className="muted">{chapter?.name || "Choose a chapter"}</p></div></div>
      {chapter&&<div className="mcq-batch-actions">
        <button className="mcq-secondary" onClick={()=>publishChapter(true)} disabled={busy||chapter.count===chapter.published}>Publish chapter drafts</button>
        <button className="mcq-secondary" onClick={()=>publishChapter(false)} disabled={busy||!chapter.published}>Unpublish chapter</button>
      </div>}
      <div className="mcq-filters">
        <label>Search questions<input type="search" maxLength={100} value={query} onChange={e=>{setQuery(e.target.value);setPage(1);}} placeholder="Search question text" /></label>
        <label>Status<select value={status} onChange={e=>{setStatus(e.target.value);setPage(1);}}><option value="all">All</option><option value="published">Published</option><option value="draft">Drafts</option></select></label>
      </div>
      {listState==="loading"?<p className="muted">Loading questions…</p>:listState==="error"?<div className="error">Questions could not be loaded. <button className="mcq-secondary" onClick={()=>setRevision(n=>n+1)}>Retry</button></div>:!questionList.questions.length?<div className="empty">No questions match the selected filters.</div>:
      <>
        <p className="mcq-list-count" role="status">{questionList.total} matching questions</p>
        <div className="mcq-question-rows">
          {questionList.questions.map(q=><article className="mcq-question-row" key={q.id}>
            <div className="mcq-row-main"><span className={`mcq-status ${q.published?"published":"draft"}`}>{q.published?"Published":"Draft"}</span><strong>{q.text}</strong><small>Answer {letters[q.answer]}: {q.options[q.answer]}</small></div>
            <div className="mcq-row-actions"><button className="mcq-secondary" disabled={busy} onClick={()=>editQuestion(q)}>Edit</button><button className="mcq-secondary" disabled={busy} onClick={()=>toggle(q)}>{q.published?"Unpublish":"Publish"}</button><button className="danger-btn" disabled={busy} onClick={()=>remove(q)}>Delete</button></div>
          </article>)}
        </div>
        <div className="mcq-pagination"><button className="mcq-secondary" disabled={page<=1} onClick={()=>setPage(n=>n-1)}>Previous</button><span>Page {page} of {maxPage}</span><button className="mcq-secondary" disabled={page>=maxPage} onClick={()=>setPage(n=>n+1)}>Next</button></div>
      </>}
    </div>
  </section>;
}
