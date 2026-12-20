import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { allQuestions, subjects as starterSubjects } from "./questions";
import { api } from "../api";
import { dailyQuestions, indiaDate, readHistory, scoreQuiz, shuffled, writeAttempt } from "./quiz";

const numberChoices = [5, 10, 20, 30, 50];
const dateLabel = date => {
  try { return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" }).format(new Date(date)); }
  catch { return ""; }
};

function RecentAttempts({ history }) {
  if (!history.length) return null;
  return <section className="practice-history practice-panel">
    <div className="practice-heading"><h2>Recent results</h2><span>On this device</span></div>
    {history.slice(0, 5).map(item => <div className="practice-history-row" key={item.id}>
      <div><strong>{item.title}</strong><small>{dateLabel(item.completedAt)}</small></div>
      <span className="practice-score-small">{item.score}/{item.total}</span>
    </div>)}
  </section>;
}

function QuizRunner({ run, onComplete, onExit }) {
  const [answers, setAnswers] = useState([]);
  const [index, setIndex] = useState(0);
  const question = run.questions[index];
  const answered = index < answers.length;
  const choice = answers[index];
  const heading = useRef(null);
  const score = scoreQuiz(run.questions.slice(0, answers.length), answers);

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    if (index > 0) heading.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [index]);

  function choose(value) {
    if (!answered) setAnswers(previous => previous.length > index ? previous : [...previous, value]);
  }

  function advance() {
    if (!answered) return;
    if (index + 1 === run.questions.length) onComplete(answers);
    else setIndex(previous => previous + 1);
  }

  return <div className="quiz-wrap">
    <div className="quiz-toolbar">
      <button type="button" className="practice-text-btn" onClick={() => {
        if (!answers.length || window.confirm("Leave this quiz? This unfinished attempt will not be saved.")) onExit();
      }}>← Exit quiz</button>
      <span className="quiz-live-score">Correct: {score}</span>
    </div>
    <div className="quiz-panel practice-panel">
      <div className="quiz-progress-label"><span>Question {index + 1} of {run.questions.length}</span><span>{Math.round(answers.length / run.questions.length * 100)}% completed</span></div>
      <div className="quiz-progress" role="progressbar" aria-label="Questions answered" aria-valuemin={0} aria-valuemax={run.questions.length} aria-valuenow={answers.length}>
        <div style={{ width: `${answers.length / run.questions.length * 100}%` }} />
      </div>
      <div className="quiz-question-meta">{question.subject} · {question.chapter}</div>
      <h2 ref={heading} tabIndex={-1} className="quiz-question">{question.text}</h2>
      <div className="quiz-options" role="group" aria-label="Answer options">
        {question.options.map((option, i) => {
          const isCorrect = answered && i === question.answer;
          const isWrong = answered && i === choice && i !== question.answer;
          return <button type="button" key={i} disabled={answered} aria-pressed={choice === i}
            className={`quiz-option${isCorrect ? " correct" : ""}${isWrong ? " incorrect" : ""}`} onClick={() => choose(i)}>
            <span className="option-letter">{String.fromCharCode(65 + i)}</span><span>{option}</span>
            {isCorrect && <span className="option-status">Correct</span>}{isWrong && <span className="option-status">Your answer</span>}
          </button>;
        })}
      </div>
      {answered && <div className={`quiz-feedback ${choice === question.answer ? "positive" : "neutral"}`} role="status">
        <strong>{choice === question.answer ? "Correct!" : choice === null ? "Question skipped" : "Not quite"}</strong>
        <p>{question.explanation || ("Correct answer: " + question.options[question.answer])}</p>
      </div>}
      <div className="quiz-actions">
        {!answered ? <button className="practice-secondary" type="button" onClick={() => choose(null)}>Skip question</button> :
          <button className="primary-btn" type="button" onClick={advance}>{index + 1 === run.questions.length ? "See my results" : "Next question"} →</button>}
      </div>
    </div>
  </div>;
}

function Results({ run, answers, saved, onExit, onRetry, daily }) {
  const score = scoreQuiz(run.questions, answers);
  const [review, setReview] = useState(score === run.questions.length ? "all" : "missed");
  const missed = run.questions.filter((q, index) => answers[index] !== q.answer).length;
  return <div className="quiz-wrap">
    <div className="practice-panel result-summary">
      <span className="result-kicker">{daily ? "Daily challenge complete" : "Practice complete"}</span>
      <div className="result-score" aria-label={`${score} out of ${run.questions.length} correct`}><strong>{score}</strong><span>/{run.questions.length}</span></div>
      <h2>{score === run.questions.length ? "Excellent work!" : "Great practice!"}</h2>
      <p>{score === run.questions.length ? "You got every question right." : `Review your ${missed} missed ${missed === 1 ? "question" : "questions"} and keep practising.`}</p>
      {!saved && <p className="practice-warning">Your browser could not save this result locally.</p>}
      <div className="result-actions">
        <button className="primary-btn" onClick={onExit}>{daily ? "Back to challenge" : "Choose another quiz"}</button>
        {onRetry && <button className="practice-secondary" onClick={onRetry}>Try again</button>}
        {daily && <Link className="practice-secondary" to="/practice">More practice</Link>}
      </div>
    </div>
    <div className="practice-heading review-heading"><h2>Answer review</h2>
      <div className="filter-chips" role="group" aria-label="Review filter">
        <button type="button" className={review === "missed" ? "selected" : ""} onClick={() => setReview("missed")} aria-pressed={review === "missed"}>Missed ({missed})</button>
        <button type="button" className={review === "all" ? "selected" : ""} onClick={() => setReview("all")} aria-pressed={review === "all"}>All ({run.questions.length})</button>
      </div>
    </div>
    {run.questions.map((q, i) => {
      const correct = answers[i] === q.answer;
      if (review === "missed" && correct) return null;
      return <article className="review-card practice-panel" key={q.id}>
        <div className="quiz-question-meta">{q.subject} · {q.chapter}</div>
        <h3>{i + 1}. {q.text}</h3>
        <p className={correct ? "answer-good" : "answer-bad"}>Your answer: {answers[i] == null ? "Skipped" : q.options[answers[i]]}</p>
        {!correct && <p className="answer-good">Correct answer: {q.options[q.answer]}</p>}
        {q.explanation && <p>{q.explanation}</p>}
      </article>;
    })}
    {review === "missed" && !missed && <div className="empty">No missed questions. Well done!</div>}
  </div>;
}

const localCatalog = starterSubjects.map(subject => ({
  ...subject,
  count:subject.chapters.reduce((n,c)=>n+c.questions.length,0),
  chapters:subject.chapters.map(c=>({...c,count:c.questions.length}))
}));
const validQuestion = q => q && typeof q.id==="string" && typeof q.text==="string" && Array.isArray(q.options) && q.options.length===4 && Number.isInteger(q.answer) && q.answer>=0 && q.answer<4;

export default function Practice({ daily = false }) {
  const [subjectId, setSubjectId] = useState("science-1");
  const [chapterId, setChapterId] = useState("all");
  const [count, setCount] = useState(10);
  const [history, setHistory] = useState(() => readHistory());
  const [run, setRun] = useState(null);
  const [result, setResult] = useState(null);
  const [date, setDate] = useState(() => indiaDate());
  const [catalog,setCatalog] = useState(null);
  const [catalogState,setCatalogState] = useState("loading");
  const [retry,setRetry] = useState(0);
  const [dailySet,setDailySet] = useState(null);
  const [dailyState,setDailyState] = useState("loading");
  const [startBusy,setStartBusy] = useState(false);
  const [startError,setStartError] = useState("");
  const activeRequest = useRef(null);

  useEffect(()=>{
    const controller=new AbortController();
    setCatalogState("loading");
    api.get("/public/mcq/catalog",{signal:controller.signal})
      .then(({data})=>{if(!controller.signal.aborted){setCatalog(data);setCatalogState("ready");}})
      .catch(()=>{if(!controller.signal.aborted)setCatalogState("error");});
    return ()=>controller.abort();
  },[retry]);

  useEffect(() => {
    if (!daily) return;
    const refresh = () => setDate(indiaDate());
    const timer = window.setInterval(refresh, 30000);
    document.addEventListener("visibilitychange", refresh);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", refresh); };
  }, [daily]);

  useEffect(()=>{
    if(!daily||catalogState!=="ready"||!catalog)return;
    if(!catalog.managed){setDailySet({date,questions:dailyQuestions(date,allQuestions)});setDailyState("ready");return;}
    const controller=new AbortController();setDailyState("loading");
    api.get("/public/mcq/daily",{signal:controller.signal}).then(({data})=>{
      if(!controller.signal.aborted){setDailySet(data);setDailyState("ready");}
    }).catch(()=>{if(!controller.signal.aborted)setDailyState("error");});
    return ()=>controller.abort();
  },[daily,date,catalog,catalogState,retry]);

  useEffect(()=>()=>activeRequest.current?.abort(),[]);

  const managed=!!catalog?.managed;
  const subjects=catalogState==="ready"?(managed?catalog.subjects:localCatalog):[];
  const total=subjects.reduce((n,s)=>n+s.count,0);
  const subject=subjects.find(s=>s.id===subjectId)||subjects[0];
  const chapter=subject?.chapters.find(c=>c.id===chapterId);
  const poolCount=chapter?.count??subject?.count??0;
  const availableCounts=[...new Set([...numberChoices.filter(n=>n<=poolCount),Math.min(poolCount,50)].filter(Boolean))].sort((a,b)=>a-b);
  const selectedCount=availableCounts.includes(count)?count:availableCounts[availableCounts.length-1];
  const challengeDate=dailySet?.date||date;
  const dailyAttempt=history.find(item=>item.dailyDate===challengeDate);

  function begin(questions,title){
    if(!questions?.length){setStartError("No published questions are available for this selection yet.");return;}
    setRun({id:`${Date.now()}-${Math.random().toString(36).slice(2,8)}`,questions,title,dailyDate:daily?challengeDate:undefined});
    setResult(null);setStartError("");window.scrollTo({top:0});
  }
  async function startPractice(){
    if(!subject||!selectedCount||startBusy)return;
    const title=`${subject.name} · ${chapter?.name||"All chapters"}`;
    if(!managed){
      const pool=chapter?chapter.questions:subject.chapters.flatMap(c=>c.questions);
      begin(shuffled(pool).slice(0,selectedCount),title);return;
    }
    setStartBusy(true);setStartError("");
    const controller=new AbortController();activeRequest.current=controller;
    try{
      const {data}=await api.get("/public/mcq/questions",{signal:controller.signal,params:{subject:subject.id,chapter:chapter?.id||"all",limit:selectedCount}});
      if(!controller.signal.aborted)begin(data.questions,title);
    }catch(err){if(!controller.signal.aborted)setStartError(err.response?.data?.message||"Could not load questions. Please try again.");}
    finally{if(!controller.signal.aborted)setStartBusy(false);}
  }
  function complete(answers){
    const attempt={id:run.id,title:run.title,dailyDate:run.dailyDate,questionIds:run.questions.map(q=>q.id),answers,score:scoreQuiz(run.questions,answers),total:run.questions.length,completedAt:new Date().toISOString(),...(run.dailyDate?{questions:run.questions}:{})};
    const written=writeAttempt(attempt);setHistory(written.history);setResult({answers,saved:written.saved});window.scrollTo({top:0});
  }
  function exit(){setRun(null);setResult(null);window.scrollTo({top:0});}
  function reviewDaily(){
    const snapshot=dailyAttempt.questions;
    const questions=Array.isArray(snapshot)&&snapshot.length===dailyAttempt.answers.length&&snapshot.every(validQuestion)
      ?snapshot:dailyAttempt.questionIds.map(id=>allQuestions.find(q=>q.id===id));
    if(questions.some(q=>!validQuestion(q))||questions.length!==dailyAttempt.answers.length){
      begin(dailySet?.questions,"Daily challenge");return;
    }
    setRun({id:dailyAttempt.id,questions,title:dailyAttempt.title,dailyDate:challengeDate});
    setResult({answers:dailyAttempt.answers,saved:true});window.scrollTo({top:0});
  }

  const title=daily?"Daily Challenge":"MCQ Practice";
  useEffect(()=>{const previous=document.title;document.title=`${title} | UnseenClass`;return()=>{document.title=previous;};},[title]);

  return <section className="section page practice-page">
    <div className="practice-top"><Link className="back" to="/">← Home</Link><Link className="practice-text-btn" to={daily?"/practice":"/daily-challenge"}>{daily?"MCQ Practice":"Daily Challenge"} →</Link></div>
    {!run&&<>
      <div className="practice-intro"><div><span className="eyebrow">UNSEENCLASS PRACTICE</span><h1>{title}</h1>
        <p className="muted">{daily?"A quick mixed revision set every day.":"Test your understanding chapter by chapter, with instant answers and explanations."}</p></div>
        {catalogState==="ready"&&<div className="practice-intro-stat"><strong>{daily?(dailyAttempt?.total??dailySet?.questions?.length??"–"):total}</strong><span>{daily?"questions today":"practice questions"}</span></div>}
      </div>
      {catalogState==="loading"?<div className="practice-panel">Loading practice subjects…</div>:catalogState==="error"?<div className="practice-panel"><p>Practice questions could not be loaded right now. Your study materials are still available.</p><button className="primary-btn" onClick={()=>setRetry(n=>n+1)}>Retry</button></div>:daily?(
        dailyState==="loading"&&!dailyAttempt?<div className="practice-panel">Loading today's questions…</div>:dailyState==="error"&&!dailyAttempt?<div className="practice-panel"><p>Today's challenge could not be loaded.</p><button className="primary-btn" onClick={()=>setRetry(n=>n+1)}>Retry</button></div>:
        <div className="practice-panel daily-panel">
          <div className="daily-date">{dateLabel(`${challengeDate}T12:00:00+05:30`)}</div>
          <h2>{dailyAttempt?"Today's challenge is complete":dailySet?.questions?.length?"Ready for today's questions?":"No daily questions available yet"}</h2>
          <p className="muted">{dailyAttempt?`You scored ${dailyAttempt.score} out of ${dailyAttempt.total}. Review your answers or try more chapter practice.`:"Mixed published practice questions · Instant feedback · No login"}</p>
          {startError&&<div className="error" role="alert">{startError}</div>}
          <button className="primary-btn" disabled={!dailyAttempt&&!dailySet?.questions?.length} onClick={()=>dailyAttempt?reviewDaily():begin(dailySet?.questions,"Daily challenge")}>{dailyAttempt?"Review today's answers":"Start daily challenge"} →</button>
        </div>
      ):!subject?<div className="practice-panel">No practice questions are currently published. Check back soon.</div>:<>
        <div className="practice-heading"><h2>Choose a subject</h2></div>
        <div className="practice-subjects">
          {subjects.map(s=><button disabled={startBusy} className={`practice-subject ${s.id===subject.id?"selected":""}`} aria-pressed={s.id===subject.id} key={s.id}
            onClick={()=>{setSubjectId(s.id);setChapterId("all");setCount(10);setStartError("");}}>
            <span className="practice-subject-symbol">{s.id==="science-1"?"S1":s.id==="science-2"?"S2":s.name.slice(0,2).toUpperCase()}</span>
            <span><strong>{s.name}</strong><small>{s.chapters.length} chapters · {s.count} questions</small></span>
            <span aria-hidden="true" className="practice-select-mark">{s.id===subject.id?"✓":"→"}</span>
          </button>)}
        </div>
        <div className="practice-chapter-layout">
          <div className="practice-chapter-list">
            <div className="practice-heading chapter-heading"><h2>Choose a chapter</h2><span>{poolCount} available</span></div>
            <label className="practice-chapter-picker"><span className="sr-only">Chapter</span>
              <select disabled={startBusy} aria-label="Choose a chapter" value={chapter?.id||"all"} onChange={e=>{setChapterId(e.target.value);setCount(e.target.value==="all"?10:5);setStartError("");}}>
                <option value="all">All chapters — mixed revision</option>
                {subject.chapters.map(c=><option key={c.id} value={c.id}>{c.number}. {c.name}</option>)}
              </select>
            </label>
            <div className="practice-chapters">
              <button disabled={startBusy} type="button" className={`practice-chapter ${!chapter?"selected":""}`} aria-pressed={!chapter} onClick={()=>{setChapterId("all");setCount(10);setStartError("");}}>
                <span className="chapter-no">All</span><span><strong>All chapters</strong><small>Mixed revision</small></span><span>{subject.count}</span>
              </button>
              {subject.chapters.map(c=><button disabled={startBusy} type="button" key={c.id} className={`practice-chapter ${chapter?.id===c.id?"selected":""}`} aria-pressed={chapter?.id===c.id}
                onClick={()=>{setChapterId(c.id);setCount(5);setStartError("");}}>
                <span className="chapter-no">{String(c.number).padStart(2,"0")}</span><span><strong>{c.name}</strong><small>{c.count} questions</small></span><span>{chapter?.id===c.id?"✓":"→"}</span>
              </button>)}
            </div>
          </div>
          <div className="practice-panel practice-start">
            <div><h2>Start your quiz</h2><p className="muted">{subject.name} · {chapter?.name||"All chapters"}</p>
              {availableCounts.length>1?<div className="filter-chips" role="group" aria-label="Number of questions">
                {availableCounts.map(n=><button disabled={startBusy} type="button" key={n} className={selectedCount===n?"selected":""} aria-pressed={selectedCount===n} onClick={()=>setCount(n)}>{n} questions</button>)}
              </div>:<p className="practice-count-summary">{selectedCount||0} questions</p>}
            </div>
            {startError&&<div className="error" role="alert">{startError}</div>}
            <button disabled={startBusy||!selectedCount} className="primary-btn" onClick={startPractice}>{startBusy?"Loading questions…":"Start practice →"}</button>
          </div>
        </div>
      </>}
      <RecentAttempts history={history}/>
      <p className="practice-note">{managed?"Practice questions are managed by UnseenClass.":"Starter questions are based on UnseenClass Science revision material."} Results are saved only in this browser when storage is available.</p>
    </>}
    {run&&!result&&<QuizRunner key={run.id} run={run} onComplete={complete} onExit={exit}/>}
    {run&&result&&<Results key={run.id} run={run} answers={result.answers} saved={result.saved} daily={daily} onExit={exit} onRetry={daily?null:()=>begin(shuffled(run.questions),run.title)}/>}
  </section>;
}
