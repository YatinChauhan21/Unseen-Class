import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api";

const PHRASES = ["Score better.", "Revise faster.", "Practise daily."];
const MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function StudyTitle() {
  const [phrase, setPhrase] = useState(0);
  const [length, setLength] = useState(PHRASES[0].length);
  const [deleting, setDeleting] = useState(false);
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(() => window.matchMedia(MOTION_QUERY).matches);

  useEffect(() => {
    const query = window.matchMedia(MOTION_QUERY);
    const update = () => setReduced(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (reduced || paused) return;
    const fullLength = PHRASES[phrase].length;
    const complete = !deleting && length === fullLength;
    const empty = deleting && length === 0;
    const delay = complete ? 2400 : empty ? 240 : deleting ? 40 : 85;
    const timer = window.setTimeout(() => {
      if (complete) setDeleting(true);
      else if (empty) {
        setPhrase(current => (current + 1) % PHRASES.length);
        setDeleting(false);
      } else setLength(current => current + (deleting ? -1 : 1));
    }, delay);
    return () => window.clearTimeout(timer);
  }, [phrase, length, deleting, paused, reduced]);

  const visible = reduced || paused ? PHRASES[0] : PHRASES[phrase].slice(0, length);
  return <div className="study-title-wrap">
    <h1 className="study-title">
      <span className="sr-only">Study smarter. Score better.</span>
      <span className="study-title-main" aria-hidden="true">Study smarter.</span>
      <span className="study-title-line" aria-hidden="true">
        <span className="study-title-text">{visible}</span>
        {!reduced && !paused && <span className="typing-caret" />}
      </span>
    </h1>
    {!reduced && <button type="button" className={`typing-toggle ${paused ? "is-paused" : ""}`} title={paused ? "Resume animation" : "Pause animation"} aria-label={paused ? "Resume headline animation" : "Pause headline animation"} onClick={() => {
      if (!paused) { setPhrase(0); setLength(PHRASES[0].length); setDeleting(false); }
      setPaused(value => !value);
    }}><span aria-hidden="true" /></button>}
  </div>;
}

function HomeSearch() {
  const [query, setQuery] = useState("");
  const navigate = useNavigate();
  return <form className="home-search" role="search" onSubmit={event => {
    event.preventDefault();
    navigate("/search" + (query.trim() ? "?q=" + encodeURIComponent(query.trim()) : ""));
  }}>
    <label className="sr-only" htmlFor="home-search">Search study material</label>
    <span className="search-glass" aria-hidden="true" />
    <input id="home-search" type="search" maxLength={100} value={query} onChange={event => setQuery(event.target.value)} placeholder="Search notes, chapters, PYQs..." />
    <button className="primary-btn" type="submit">Search</button>
  </form>;
}

// Preserve the site's existing countdown target, explicitly in Indian time.
const EXAM_TARGET = new Date("2027-02-15T00:00:00+05:30").getTime();
const TIME_UNITS = [["days", "Days"], ["hours", "Hours"], ["minutes", "Min"], ["seconds", "Sec"]];
function timeRemaining() {
  const seconds = Math.max(0, Math.floor((EXAM_TARGET - Date.now()) / 1000));
  return { days: Math.floor(seconds / 86400), hours: Math.floor(seconds / 3600) % 24, minutes: Math.floor(seconds / 60) % 60, seconds: seconds % 60 };
}

function ExamCountdown() {
  const [remaining, setRemaining] = useState(timeRemaining);
  useEffect(() => {
    const timer = window.setInterval(() => setRemaining(timeRemaining()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  return <section className="exam-countdown" aria-label="SSC Board 2027 countdown to target date 15 February 2027">
    <div className="exam-countdown-info">
      <span className="calendar-symbol" aria-hidden="true" />
      <div><strong>SSC Board 2027</strong><span>Target date: 15 Feb 2027</span></div>
    </div>
    <div className="exam-countdown-time" aria-live="off">
      {TIME_UNITS.map(([key, label]) => <div className="countdown-unit" key={key}>
        <strong>{String(remaining[key]).padStart(2, "0")}</strong><span>{label}</span>
      </div>)}
    </div>
  </section>;
}

function PracticeEntry() {
  return <aside className="home-practice" aria-labelledby="home-practice-title">
    <div className="home-practice-heading"><h2 id="home-practice-title">Quick practice</h2><span>No login required</span></div>
    <div className="home-practice-grid">
      <Link to="/practice" className="home-practice-card">
        <span className="practice-entry-icon icon-questions" aria-hidden="true"><i /><i /><i /></span>
        <div><h3>MCQ Practice</h3><p>Choose a chapter, answer questions and review explanations.</p></div>
        <span className="entry-arrow" aria-hidden="true">&rarr;</span>
      </Link>
      <Link to="/daily-challenge" className="home-practice-card daily-entry">
        <span className="practice-entry-icon icon-today" aria-hidden="true"><i /></span>
        <div><h3>Daily Challenge</h3><p>Five questions every day to keep your revision on track.</p></div>
        <span className="entry-arrow" aria-hidden="true">&rarr;</span>
      </Link>
    </div>
  </aside>;
}

export default function Home() {
  const [subjects, setSubjects] = useState([]);
  const [status, setStatus] = useState("loading");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setStatus("loading");
    api.get("/public/subjects", { signal: controller.signal })
      .then(response => { setSubjects(response.data); setStatus("ready"); })
      .catch(() => { if (!controller.signal.aborted) setStatus("error"); });
    return () => controller.abort();
  }, [retry]);

  return <div className="home-page">
    <div className="home-intro">
      <ExamCountdown />
      <section className="home-hero">
        <div className="home-hero-copy">
          <p className="board-label">Maharashtra SSC &middot; Class 10</p>
          <StudyTitle />
          <p className="hero-description">Find chapter-wise notes, explore past papers and test yourself with free SSC practice questions.</p>
          <HomeSearch />
          <div className="hero-quick-links">
            <Link to="/subjects">Browse subjects <span aria-hidden="true">&rarr;</span></Link>
            <Link to="/pyqs">Previous year papers <span aria-hidden="true">&rarr;</span></Link>
          </div>
        </div>
        <PracticeEntry />
      </section>
    </div>
    <section className="prep-entrance" aria-labelledby="exam-prep-title">
      <h2 id="exam-prep-title">Exam prep</h2>
      <div>
        <Link to="/practice-papers">Practice Papers <span aria-hidden="true">&rarr;</span></Link>
        <Link to="/pyq-analyser">PYQ Analyser <span aria-hidden="true">→</span></Link>
        <Link to="/question-bank">Question Bank <span aria-hidden="true">→</span></Link>
        <Link to="/mock-tests">Mock Tests <span aria-hidden="true">→</span></Link>
      </div>
    </section>
    <section className="section home-subjects" aria-labelledby="home-subjects-title">
      <div className="section-heading">
        <div><h2 id="home-subjects-title">Explore subjects</h2><p className="muted">Find chapter-wise study materials.</p></div>
        <Link to="/subjects" className="section-link">All subjects <span aria-hidden="true">&rarr;</span></Link>
      </div>
      <div className="subject-grid">
        {subjects.map(subject => <Link className="subject-card" key={subject._id} to={`/subject/${subject.slug}`}>
          <span className="subject-icon" aria-hidden="true">{subject.icon || subject.name.slice(0, 2)}</span>
          <div><h3>{subject.name}</h3><p>{subject.description || "Notes and chapter resources"}</p></div>
          <span className="arrow" aria-hidden="true">&rarr;</span>
        </Link>)}
      </div>
      {status === "loading" && <div className="empty" role="status">Loading subjects...</div>}
      {status === "error" && <div className="empty" role="status">Study materials could not load. <button type="button" className="practice-text-btn" onClick={() => setRetry(value => value + 1)}>Try again</button></div>}
      {status === "ready" && !subjects.length && <div className="empty">Study materials will appear here when published.</div>}
      <Link className="pyq-banner" to="/pyqs">
        <div><strong>Previous year question papers</strong><span>Prepare with subject-wise board papers.</span></div>
        <b>View PYQs <span aria-hidden="true">&rarr;</span></b>
      </Link>
    </section>
  </div>;
}
