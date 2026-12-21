import React, { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { SUBJECTS, byFrequency, filterItems, indexBank, paperIndex, session } from "./engine";
import "./exams.css";

const MockTests = lazy(() => import("./MockTests"));
const loadBank = {
  "science-1": () => import("./data/science-1.json"),
  "science-2": () => import("./data/science-2.json"),
  geometry: () => import("./data/geometry.json")
};
const tabs = [
  ["analysis", "/pyq-analyser", "PYQ Analyser"],
  ["bank", "/question-bank", "Question Bank"],
  ["test", "/mock-tests", "Mock Tests"]
];
const labels = { analysis:"Explore past papers", bank:"Question Bank", test:"Mock Tests" };
const counts = (n, noun) => n + " " + noun + (n === 1 ? "" : "s");

function examLink(path, values) {
  const p = new URLSearchParams();
  for (const [key,value] of Object.entries(values)) if (value) p.set(key,value);
  return path + "?" + p;
}

function Select({ title, value, options, change, all, name }) {
  return <label className="ep-field">{title}
    <select name={name} value={value} onChange={e => change(e.target.value)}>
      {all && <option value="">{all}</option>}
      {options.map(([v,label]) => <option value={v} key={v}>{label}</option>)}
    </select>
  </label>;
}

function RefList({ item, subject, year }) {
  const refs = item.refs.filter(([y]) => !year || y === Number(year));
  const unlisted = item.years.filter(y => (!year || y === Number(year)) && !refs.some(r => r[0] === y));
  return <div className="ep-refs">
    {refs.map(([y,num,marks,label]) => <span key={y+num}>{session(subject,y)} · {num} · {marks}M — {label}</span>)}
    {unlisted.map(y => <span key={y}>{session(subject,y)} · Topic only</span>)}
  </div>;
}

function PaperIndex({subject, all, filters, change, reset, base}) {
  const [limit,setLimit] = useState(12);
  useEffect(()=>setLimit(12),[filters.year,filters.chapter,filters.boardMarks,filters.search]);
  const pool = filterItems(all,{chapter:filters.chapter});
  const rows = paperIndex(pool, filters);
  const choices = [...new Set(all.flatMap(q=>q.refs.map(ref=>ref[2])))].sort();
  return <section className="ep-sheet">
    <div className="ep-sheet-head">
      <div><h2>Paper index</h2><div className="ep-caption" role="status">{counts(rows.length,"reference")}</div></div>
      <Select title="Board marks" name="boardMarks" value={filters.boardMarks} change={v=>change("boardMarks",v)}
        all="All marks" options={choices.map(n=>[n,counts(n,"mark")])}/>
    </div>
    <p className="ep-note">These are short descriptions of past questions. Open a topic for a related practice question.</p>
    {subject.id==="science-1" && <p className="ep-note">Selected questions from 2019 and 2022–24 are indexed. Use Topic frequency for 2025 and 2026.</p>}
    {!rows.length && <Empty reset={reset}/>}
    {rows.slice(0,limit).map(row=><article className="ep-paper-item" key={row.key}>
      <div className="ep-item-meta"><span>{session(subject,row.year)} · {row.num}</span><span>{counts(row.marks,"mark")}</span></div>
      <h3>{row.label}</h3>
      <div>{row.related.map(q=><Link className="ep-link" key={q.id} to={examLink("/question-bank",{...base,topic:q.id})}>{q.topic} →</Link>)}</div>
    </article>)}
    {rows.length>limit && <button type="button" className="ep-more" onClick={()=>setLimit(n=>n+12)}>Show {Math.min(12,rows.length-limit)} more references</button>}
  </section>;
}

function Analysis({subject, items, all, filters, change, reset, base}) {
  const [sort,setSort] = useState("frequency");
  const [limit,setLimit] = useState(10);
  const [expanded,setExpanded] = useState("");
  useEffect(() => { setLimit(10); setExpanded(""); }, [filters.year,filters.chapter,sort,filters.search]);
  const rows = items.slice();
  if (sort === "frequency") rows.sort(byFrequency);
  const picks = filterItems(all,{chapter:filters.chapter}).sort(byFrequency).filter(q=>q.years.length>1).slice(0,3);
  const indexMode=filters.mode==="papers";
  return <>
    <div className="ep-modes" role="group" aria-label="View past papers">
      <button type="button" aria-pressed={!indexMode} onClick={()=>change("mode","")}>Topic frequency</button>
      <button type="button" aria-pressed={indexMode} onClick={()=>change("mode","papers")}>Paper index</button>
    </div>
    <div className="ep-analysis-grid">
      {indexMode ? <PaperIndex {...{subject,all,filters,change,reset,base}}/> : <section className="ep-sheet">
        <div className="ep-sheet-head">
          <div><h2>Topic appearances</h2><div className="ep-caption" role="status">{counts(items.length,"topic")} · {filters.year ? session(subject,Number(filters.year)) + " selection" : subject.years.length + " papers"}</div></div>
          <select aria-label="Order topics by" value={sort} onChange={e=>setSort(e.target.value)}>
            <option value="frequency">Most frequent</option><option value="chapter">Chapter order</option>
          </select>
        </div>
        <p className="ep-note">Each filled column means the topic appeared in that paper. Open a row for its references.</p>
        <div className="ep-matrix" style={{"--ep-years":subject.years.length}}>
          <div className="ep-matrix-head"><span>Topic</span>
            <div className="ep-year-grid">{subject.years.map(y=><span key={y} title={session(subject,y)}>{y}</span>)}</div>
            <span>Papers</span><span />
          </div>
          {rows.slice(0,limit).map(q=><div className="ep-matrix-row" key={q.id}>
            <button type="button" className="ep-matrix-toggle" aria-expanded={expanded===q.id}
              aria-controls={"ref-"+q.id} onClick={()=>setExpanded(expanded===q.id?"":q.id)}>
              <span className="ep-topic"><strong>{q.topic}</strong><small>{q.number}. {q.chapter}</small></span>
              <span className="ep-year-grid" aria-hidden="true">{subject.years.map(y=><span key={y}
                title={session(subject,y)} className={(q.years.includes(y)?"present ":"")+(y===Number(filters.year)?"chosen":"")}/>)}</span>
              <span className="ep-freq">{q.years.length}<small>/{subject.years.length}</small></span>
              <span className="ep-expand" aria-hidden="true">{expanded===q.id?"−":"+"}</span>
            </button>
            <div id={"ref-"+q.id} hidden={expanded!==q.id} className="ep-matrix-detail">
              <RefList item={q} subject={subject}/>
              <Link className="ep-link" to={examLink("/question-bank",{...base, topic:q.id})}>Practise this topic →</Link>
            </div>
          </div>)}
        </div>
        {!items.length && <Empty reset={reset}/>}
        {rows.length>limit && <button type="button" className="ep-more" onClick={()=>setLimit(n=>n+10)}>Show {Math.min(10,rows.length-limit)} more topics</button>}
      </section>}
      <aside className="ep-aside">
        <section className="ep-sheet ep-picks">
          <h2>2027 revision picks</h2>
          <p className="ep-note">Topics from the most papers in your selected chapters. These are practice suggestions, not predictions.</p>
          {picks.map(q=><Link key={q.id} to={examLink("/question-bank",{...base,topic:q.id})}>
            <span>{q.topic}<small>{q.years.length} of {subject.years.length} papers</small></span><span aria-hidden="true">→</span>
          </Link>)}
          {picks.length===0 && <p className="ep-note">No topics repeated in this selection.</p>}
        </section>
        <section className="ep-sheet ep-method">
          <h2>Paper coverage</h2>
          <p>{subject.source}</p>
          <p>{subject.years.map(y=>session(subject,y)).join(" · ")}</p>
          <p>Counts show distinct papers for a topic, including similar questions. They do not represent compulsory marks.</p>
          <Link className="ep-link" to="/pyqs">Browse original papers →</Link>
        </section>
      </aside>
    </div>
  </>;
}

function Empty({reset}) {
  return <div className="ep-empty"><p>No matching topics. Try a different filter.</p>
    <button type="button" className="practice-text-btn" onClick={reset}>Clear filters</button></div>;
}

function PracticeQuestion({q,subject,year}) {
  const [choice,setChoice] = useState(null);
  const [reveal,setReveal] = useState(false);
  return <article className="ep-bank-row">
    <div className="ep-item-meta"><span>{q.number}. {q.chapter}</span><span>{q.type} · {counts(q.marks,"mark")}</span></div>
    <h2>{q.text}</h2>
    {q.options && <div className="ep-bank-options" role="group" aria-label="Try a response">
      {q.options.map((opt,i)=><button type="button" key={i} aria-pressed={i===choice}
        className={reveal && q.answer===i?"right":reveal && i===choice?"wrong":""}
        onClick={()=>{setChoice(i);setReveal(false)}}>{String.fromCharCode(65+i)}. {opt}</button>)}
    </div>}
    <div className="ep-row-actions">
      <button type="button" aria-expanded={reveal} className="ep-link" onClick={()=>setReveal(!reveal)}>{reveal?"Hide answer":choice!==null?"Check answer":"Show model answer"}</button>
      <details><summary>{counts(year?1:q.years.length,"related paper")}</summary>
        <div><strong>{q.topic}</strong><RefList item={q} subject={subject} year={year}/></div>
      </details>
    </div>
    {reveal && <div className="ep-solution" role="status"><strong>{q.options?(choice===null?"Answer":choice===q.answer?"Correct":"Correct answer")+" · "+q.options[q.answer]:"Model answer"}</strong><p>{q.solution}</p></div>}
  </article>;
}

function QuestionBank({subject,items,all,filters,change,reset,base}) {
  const [limit,setLimit] = useState(8);
  const [order,setOrder] = useState("chapter");
  const selected = all.find(q=>q.id===filters.topic);
  useEffect(()=>setLimit(8),[JSON.stringify(filters),order]);
  const rows = [...items];
  if(order==="marks")rows.sort((a,b)=>a.marks-b.marks);
  if(order==="frequency")rows.sort(byFrequency);
  return <section className="ep-bank">
    <div className="ep-bank-heading"><div>
      <h2 role="status">{counts(items.length,"practice question")}</h2>
      {selected && <button className="ep-link" onClick={()=>change("topic","")}>Clear topic · {selected.topic} ×</button>}
    </div>
    <select aria-label="Order questions by" value={order} onChange={event=>setOrder(event.target.value)}>
      <option value="chapter">Chapter order</option><option value="marks">Marks: low to high</option><option value="frequency">Most frequent</option>
    </select></div>
    {!items.length && <Empty reset={reset}/>}
    {rows.slice(0,limit).map(q=><PracticeQuestion key={q.id} q={q} subject={subject} year={filters.year}/>)}
    {limit<rows.length && <button type="button" className="ep-more" onClick={()=>setLimit(n=>n+8)}>Show {Math.min(8,rows.length-limit)} more questions</button>}
    <div className="ep-bank-bottom"><Link className="ep-link" to={examLink("/mock-tests",base)}>Take a timed test →</Link><Link className="ep-link" to="/pyqs">Original PYQ PDFs →</Link></div>
  </section>;
}

function SubjectView({data,subject,view,params,setParams}) {
  const all = useMemo(()=>indexBank(data),[data]);
  const filter = key => params.get(key)||"";
  const chapter = data.chapters[Number(filter("chapter"))-1] ? String(Number(filter("chapter"))) : "";
  const year = subject.years.includes(Number(filter("year"))) ? filter("year") : "";
  const filters = {chapter,year,search:filter("search").slice(0,100),type:filter("type"),marks:filter("marks"),topic:filter("topic"),mode:filter("mode"),boardMarks:filter("boardMarks")};
  if (view!=="bank") Object.assign(filters,{type:"",marks:"",topic:""});
  const base = {subject:subject.id,chapter};
  function change(key,value) {
    const updated = new URLSearchParams(params);
    if (key==="subject") return setParams({subject:value,...(filters.mode==="papers"?{mode:"papers"}:{})});
    if (key==="chapter") updated.delete("topic");
    if (value) updated.set(key,value);
    else updated.delete(key);
    setParams(updated,{replace:key==="search"});
  }
  const reset = ()=>setParams({subject:subject.id,...(filters.mode==="papers"?{mode:"papers"}:{})});
  const items = filterItems(all,filters);
  const props = {subject,items,all,filters,change,reset,base};
  const showFilter = view !== "test";
  const chapterOnly = filterItems(all,{chapter});
  const choices = <div className={"ep-controls ep-controls-"+view}>
    <Select title="Subject" name="subject" value={subject.id} change={v=>change("subject",v)} options={SUBJECTS.map(s=>[s.id,s.name])}/>
    <Select title="Chapter" name="chapter" value={chapter} change={v=>change("chapter",v)} all={showFilter?"All chapters":"Full syllabus"} options={data.chapters.map((c,i)=>[i+1,(i+1)+". "+c.name])}/>
    {showFilter && <Select title="Paper year" name="year" value={year} change={v=>change("year",v)} all="All years" options={subject.years.slice().reverse().map(y=>[y,session(subject,y)])}/>}
    {view==="bank" && <>
      <Select title="Practice marks" name="marks" value={filters.marks} change={v=>change("marks",v)} all="All marks" options={[...new Set(all.map(q=>q.marks))].sort().map(n=>[n,counts(n,"mark")])}/>
      <Select title="Question type" name="type" value={filters.type} change={v=>change("type",v)} all="All types" options={[...new Set(all.map(q=>q.type))].sort().map(t=>[t,t])}/>
    </>}
    {showFilter && <label className="ep-field ep-search">Search<input type="search" name="search" value={filters.search} maxLength={100} placeholder={view==="bank"?"Question or topic":"Find a topic"} onChange={e=>change("search",e.target.value)}/></label>}
    {showFilter && <button className="ep-link ep-reset" type="button" onClick={reset}>Reset</button>}
  </div>;
  return <>
    {showFilter && choices}
    {view==="analysis" && <Analysis {...props}/>}
    {view==="bank" && <QuestionBank {...props}/>}
    {view==="test" && <Suspense fallback={<p role="status">Loading test options…</p>}>
      <MockTests subject={subject} bank={all} chapter={chapter} pool={chapterOnly} controls={choices}/>
    </Suspense>}
  </>;
}

export default function ExamPrep({view}) {
  const [params,setParams] = useSearchParams();
  const subject = SUBJECTS.find(s=>s.id===params.get("subject"))||SUBJECTS[0];
  const [data,setData] = useState(null);
  const [failed,setFailed] = useState(false);
  const [retry,setRetry] = useState(0);
  useEffect(()=>{
    let active = true;
    setFailed(false);
    loadBank[subject.id]().then(module=>{if(active)setData(module.default)}).catch(()=>{if(active)setFailed(true)});
    return ()=>{active=false};
  },[subject.id,retry]);
  const base = {subject:subject.id,chapter:params.get("chapter")};
  return <div className="ep-page">
    <nav aria-label="Exam preparation" className="ep-tabs">{tabs.map(([key,url,title])=><Link key={key} aria-current={view===key?"page":undefined} to={examLink(url,base)}>{title}</Link>)}</nav>
    <div className="ep-heading">
      <h1>{labels[view]}</h1>
      {view==="analysis" && <p>See which topics came up across Maharashtra SSC papers and practise them.</p>}
      {view==="bank" && <p>Original practice questions with suggested marks. Years and paper references show where the related topic appeared.</p>}
    </div>
    {failed ? <div className="ep-empty" role="alert">Couldn’t load this question bank. <button className="ep-link" onClick={()=>setRetry(n=>n+1)}>Retry</button></div> :
      data?.id===subject.id ? <SubjectView key={subject.id+view} {...{data,subject,view,params,setParams}}/> : <p role="status">Loading questions…</p>}
  </div>;
}
