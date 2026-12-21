import React, { useEffect, useMemo, useRef, useState } from "react";
import { analyseResult, hasAnswer, makePaper, remaining, restoreRun, RUN_KEY, timeLabel } from "./engine";

function Timer({end, onFinish}) {
  const [left,setLeft] = useState(()=>remaining(end));
  useEffect(()=>{
    const tick=()=>{
      const value=remaining(end);
      setLeft(value);
      if (!value) onFinish();
    };
    tick();
    const timer=window.setInterval(tick,500);
    document.addEventListener("visibilitychange",tick);
    return ()=>{window.clearInterval(timer);document.removeEventListener("visibilitychange",tick)};
  },[end,onFinish]);
  return <span className={"ep-timer"+(left<=60?" ep-urgent":"")} role="timer" aria-label="Time remaining">{timeLabel(left)}</span>;
}

function Review({paper,run,update,reset}) {
  const result=analyseResult(paper,run.answers,run.grades);
  const [mode,setMode] = useState("all");
  const reviewed = result.details.filter(d=>mode==="all" || (mode==="pending"?d.score===null:d.score!==null && d.score<d.q.marks));
  function grade(q, value) {
    const grades={...run.grades};
    if (value==="") delete grades[q.id];
    else grades[q.id]=Number(value);
    update({grades});
  }
  return <div className="ep-review">
    <section className="ep-sheet ep-score">
      <div><p className="ep-caption">{run.timedOut?"Time’s up · Auto-submitted":"Test submitted"} · {run.label}</p>
        <h2>{result.pending?"Check your written answers":"Your result"}</h2>
        <p>{result.attempted} of {paper.length} answered{result.objective>0 && " · MCQ score "+ result.auto+"/"+result.objective}</p>
        {result.pending>0 && <p role="status">Compare your work with the models and assign marks for {result.pending} remaining {result.pending===1?"answer":"answers"}. Skipped items score zero.</p>}
      </div>
      <div className="ep-total" aria-live="polite"><strong>{result.earned}<small>/{result.total}</small></strong><span>{result.pending?"Marks so far":Math.round(result.earned/result.total*100)+"% · Final score"}</span></div>
    </section>
    <div className="ep-review-body">
      <div>
        <div className="ep-bank-heading"><h2>Answer review</h2>
          <select aria-label="Review answers" value={mode} onChange={e=>setMode(e.target.value)}>
            <option value="all">All questions</option><option value="pending">Needs marking</option><option value="missed">Lost marks</option>
          </select>
        </div>
        {!reviewed.length && <div className="ep-empty">No questions in this view. <button className="ep-link" onClick={()=>setMode("all")}>View all</button></div>}
        {reviewed.map(({q,answered,score})=><article className="ep-bank-row" key={q.id}>
          <div className="ep-item-meta"><span>{paper.indexOf(q)+1}. {q.topic}</span><span>{score===null?"Self-check":score+" / "+q.marks}</span></div>
          <h3>{q.text}</h3>
          <div className="ep-own"><strong>Your answer</strong><p>{answered?(q.options?q.options[run.answers[q.id]]:run.answers[q.id]):"Skipped"}</p></div>
          <div className="ep-solution"><strong>{q.options?"Correct answer · "+q.options[q.answer]:"Model answer"}</strong><p>{q.solution}</p></div>
          {!q.options && answered && <label className="ep-field ep-grade">Marks earned
            <select value={run.grades[q.id]??""} onChange={e=>grade(q,e.target.value)}>
              <option value="">Choose marks</option>
              {Array.from({length:q.marks+1},(_,n)=><option key={n} value={n}>{n} / {q.marks}</option>)}
            </select>
          </label>}
        </article>)}
      </div>
      <aside className="ep-aside">
        <section className="ep-sheet ep-breakdown"><h2>Chapter results</h2>
          {result.chapters.map(c=><div key={c.chapter}><span>{c.chapter}</span><strong>{c.pending?"Pending":c.earned+" / "+c.marks}</strong></div>)}
        </section>
        <button className="primary-btn" onClick={()=>{if (!result.pending || window.confirm("Leave this review and clear the unmarked attempt?"))reset()}}>Set up another test</button>
      </aside>
    </div>
  </div>;
}

function ExamRunner({run,paper,update,reset}) {
  const [confirm,setConfirm]=useState(false);
  const heading=useRef(null);
  const q=paper[run.index];
  const answer=run.answers[q.id];
  const answered=paper.filter(item=>hasAnswer(item,run.answers[item.id])).length;
  const isFlagged=run.flagged.includes(q.id);
  const finish=React.useCallback(()=>update({submitted:true,timedOut:true}),[update]);
  useEffect(()=>{
    heading.current?.focus({preventScroll:true});
    const el=heading.current;
    if(el && (el.getBoundingClientRect().top<75 || el.getBoundingClientRect().top>window.innerHeight*.65))
      el.scrollIntoView({block:"start"});
  },[run.index]);
  function change(answer) {
    if (!remaining(run.end)) return finish();
    const next={...run.answers};
    if(answer===null) delete next[q.id];
    else next[q.id]=answer;
    update({answers:next});
  }
  function go(index) { setConfirm(false);update({index}); }
  return <>
    <div className="ep-run-bar">
      <div><strong>{run.label}</strong><p>{run.total} marks · {answered} of {paper.length} answered</p></div>
      <Timer end={run.end} onFinish={finish}/>
    </div>
    <div className="ep-run-body">
      <section className="ep-sheet ep-problem">
        <div className="ep-item-meta"><span>Question {run.index+1} of {paper.length}</span><span>{q.marks} {q.marks===1?"mark":"marks"}</span></div>
        <h2 ref={heading} tabIndex={-1}>{q.text}</h2>
        {q.options ? <div className="ep-choices" role="group" aria-label="Answer choices">
          {q.options.map((opt,i)=><button key={i} aria-pressed={answer===i} type="button" onClick={()=>change(i)}><b>{String.fromCharCode(65+i)}</b> {opt}</button>)}
        </div> : <label className="ep-field">Your answer
          <textarea key={q.id} rows="6" value={answer??""} maxLength={4000} placeholder={["Diagram","Construction"].includes(q.type)?"Draw on paper. Record your labels or construction steps here.":"Write your answer or working here…"} onChange={e=>change(e.target.value)}/>
        </label>}
        <div className="ep-inline">
          <button className="ep-link" aria-pressed={isFlagged} onClick={()=>update({flagged:isFlagged?run.flagged.filter(id=>id!==q.id):[...run.flagged,q.id]})}>{isFlagged?"Unflag question":"Flag for review"}</button>
          {hasAnswer(q,answer) && <button className="ep-link" onClick={()=>change(null)}>Clear answer</button>}
        </div>
        <div className="ep-inline ep-next">
          <button className="practice-secondary" disabled={!run.index} onClick={()=>go(run.index-1)}>Previous</button>
          {run.index<paper.length-1?<button className="primary-btn" onClick={()=>go(run.index+1)}>Next question →</button>:
            <button className="primary-btn" onClick={()=>setConfirm(true)}>Review &amp; submit</button>}
        </div>
      </section>
      <aside className="ep-sheet ep-navigator"><h2>Questions</h2>
        <div className="ep-map">{paper.map((item,i)=>{
          const done=hasAnswer(item,run.answers[item.id]),flag=run.flagged.includes(item.id);
          return <button key={item.id} type="button" className={(done?"done ":"")+(flag?"flagged":"")} aria-current={run.index===i?"step":undefined}
            aria-label={"Question "+(i+1)+(done?", answered":", unanswered")+(flag?", flagged":"")} onClick={()=>go(i)}>{i+1}</button>;
        })}</div>
        <p className="ep-note">{paper.length-answered} unanswered · {run.flagged.length} flagged</p>
        <button className="primary-btn" onClick={()=>setConfirm(true)}>Submit test</button>
        <button className="ep-link" onClick={()=>{if(window.confirm("Discard this test and its answers?"))reset()}}>Discard attempt</button>
      </aside>
    </div>
    {confirm && <SubmitDialog answered={answered} count={paper.length} flagged={run.flagged.length} close={()=>setConfirm(false)} submit={()=>update({submitted:true,timedOut:!remaining(run.end)})}/>}
  </>;
}

function SubmitDialog({answered,count,flagged,close,submit}) {
  const ref=useRef(null);
  useEffect(()=>{
    const dialog=ref.current;
    dialog.showModal();
    return ()=>dialog.close();
  },[]);
  return <dialog className="ep-dialog" ref={ref} onCancel={close} aria-labelledby="ep-confirm-heading">
    <h2 id="ep-confirm-heading">Submit this test?</h2>
    <p>{answered} of {count} answered · {flagged} flagged</p><p>Skipped questions get zero marks. You won’t be able to edit your answers.</p>
    <div className="ep-inline"><button className="practice-secondary" onClick={close}>Go back</button><button className="primary-btn" onClick={submit}>Confirm submission</button></div>
  </dialog>;
}

export default function MockTests({subject,bank,chapter,pool,controls}) {
  const [run,setRun]=useState(()=>restoreRun(bank,subject.id));
  const [saved,setSaved]=useState(true);
  const [size,setSize]=useState(20);
  const [error,setError]=useState("");
  const options=chapter?[5,10]:[20,40];
  const total=options.includes(size)?size:options[0];
  const minutes=total*2;
  const label=subject.name+" · "+(chapter?pool[0]?.chapter:"Full syllabus");
  const paper=useMemo(()=>run?.ids.map(id=>bank.find(q=>q.id===id)),[bank,run?.ids]);
  const update=React.useCallback(patch=>setRun(previous=>previous?{...previous,...patch}:previous),[]);
  useEffect(()=>{
    try {
      const key=RUN_KEY+"-"+subject.id;
      if(run) window.sessionStorage.setItem(key,JSON.stringify(run));
      else window.sessionStorage.removeItem(key);
      setSaved(true);
    }catch{setSaved(false)}
  },[run,subject.id]);
  useEffect(()=>{window.scrollTo(0,0)},[run?.submitted]);
  function start() {
    const chosen=makePaper(pool,total);
    if (!chosen) return setError("This selection cannot fill that paper. Choose a different mark total.");
    setError("");
    setRun({ids:chosen.map(q=>q.id),label,total,end:Date.now()+minutes*60000,answers:{},grades:{},flagged:[],index:0,submitted:false});
  }
  const props={run,paper,update,reset:()=>setRun(null)};
  return <>
    {!saved && <p className="ep-warning" role="alert">Browser storage unavailable. Keep this page open to retain your attempt.</p>}
    {!run ? <>
      <p className="ep-test-intro">Choose a full paper or a shorter chapter test. Each attempt uses a new selection from the practice bank.</p>
      {controls}
      <div className="ep-analysis-grid">
        <section className="ep-sheet ep-setup">
          <h2>Choose your paper</h2>
          <div className="ep-formats">{options.map(n=><button type="button" key={n} aria-pressed={total===n} onClick={()=>setSize(n)}>
            <strong>{n} marks</strong><span>{n*2} minutes</span>
          </button>)}</div>
          <p>{label}</p>
          <button className="primary-btn" onClick={start}>Start timed test →</button>
          {error && <p className="ep-warning" role="alert">{error}</p>}
        </section>
        <section className="ep-sheet ep-method">
          <h2>How it works</h2>
          <p>Use paper for diagrams and write your key steps on screen. MCQs are marked automatically. Compare written answers with the models and assign your marks.</p>
          <p>The timer continues if you leave this page. Your work stays in this browser tab and submits when time runs out.</p>
          <p>These are revision tests with suggested timings and marks, not official board papers.</p>
        </section>
      </div>
    </> : run.submitted ? <Review {...props}/> : <ExamRunner {...props}/>}
  </>;
}
