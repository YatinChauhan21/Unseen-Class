import React, { lazy, Suspense, useEffect, useMemo, useState } from "react";
import {
  Link,
  NavLink,
  Navigate,
  Route,
  Routes,
  useNavigate,
  useLocation,
  useParams
} from "react-router-dom";
import { api, authConfig, SERVER_URL } from "./api";
import ResourceFilters from "./search/ResourceFilters";
import { filterResources } from "./search/filters";

const Practice = lazy(() => import("./practice/Practice"));
const SearchPage = lazy(() => import("./search/SearchPage"));
const MCQManager = lazy(() => import("./admin/MCQManager"));

function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  useEffect(() => setMenuOpen(false), [location.pathname, location.search]);
  useEffect(() => {
    if (!menuOpen) return;
    const close = e => { if (e.key === "Escape") setMenuOpen(false); };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [menuOpen]);
  return (
    <header className="topbar phase-header">
      <Link className="brand" to="/">
        <img src="/logo.png" alt="Unseen Class" className="brand-logo" width="52" height="52" />
        <span><strong>UNSEEN CLASS</strong><small>Maharashtra SSC Study Hub</small></span>
      </Link>
      <div className="mobile-nav-actions">
        <Link className="mobile-search" to="/search">Search</Link>
        <button type="button" className="menu-button" onClick={() => setMenuOpen(open => !open)} aria-expanded={menuOpen} aria-controls="main-navigation">{menuOpen ? "Close" : "Menu"}</button>
      </div>
      <nav id="main-navigation" className={menuOpen ? "main-navigation open" : "main-navigation"} aria-label="Main navigation">
        <NavLink end to="/">Home</NavLink>
        <NavLink to="/subjects">Subjects</NavLink>
        <NavLink to="/pyqs">PYQs</NavLink>
        <NavLink to="/practice">MCQ Practice</NavLink>
        <NavLink to="/daily-challenge">Daily Challenge</NavLink>
        <NavLink to="/search" className="nav-search">Search</NavLink>
        <a href="https://youtube.com/@unseenclass" target="_blank" rel="noopener noreferrer" className="nav-youtube">YouTube</a>
        <NavLink to="/admin/login" className="admin-link">Admin</NavLink>
      </nav>
    </header>
  );
}

function Footer() {
  return <footer>© {new Date().getFullYear()} Unseen Class · Learn, Practice, Revise, Score</footer>;
}

function HomeSearch() {
  const [query, setQuery] = useState("");
  const navigate = useNavigate();
  return <form className="home-search" onSubmit={e => { e.preventDefault(); navigate("/search" + (query.trim() ? "?q=" + encodeURIComponent(query.trim()) : "")); }}>
    <label className="sr-only" htmlFor="home-search">Search study material</label>
    <input id="home-search" type="search" maxLength={100} value={query} onChange={e => setQuery(e.target.value)} placeholder="Search notes, chapters, PYQs…" />
    <button className="primary-btn" type="submit">Search</button>
  </form>;
}

function PracticeEntry() {
  return <section className="home-practice">
    <div className="home-practice-heading"><h2>Practise what you learn</h2><span>Free · No login</span></div>
    <div className="home-practice-grid">
      <Link to="/practice" className="home-practice-card">
        <span className="home-practice-symbol" aria-hidden="true">MCQ</span>
        <div><h3>MCQ Practice</h3><p>Science 1 &amp; 2, with answers and explanations</p><strong>Start practice →</strong></div>
      </Link>
      <Link to="/daily-challenge" className="home-practice-card daily-entry">
        <span className="home-practice-symbol" aria-hidden="true">5</span>
        <div><h3>Daily Challenge</h3><p>Five fresh revision questions each day</p><strong>Play today →</strong></div>
      </Link>
    </div>
  </section>;
}

function ExamCountdown() {
  const examDate = new Date("2027-02-15T00:00:00");

  const getTimeLeft = () => {
    const remaining = Math.max(examDate.getTime() - Date.now(), 0);

    return {
      days: Math.floor(remaining / (1000 * 60 * 60 * 24)),
      hours: Math.floor((remaining / (1000 * 60 * 60)) % 24),
      minutes: Math.floor((remaining / (1000 * 60)) % 60),
      seconds: Math.floor((remaining / 1000) % 60)
    };
  };

  const [timeLeft, setTimeLeft] = useState(getTimeLeft);

  useEffect(() => {
    const timer = window.setInterval(() => setTimeLeft(getTimeLeft()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const units = [
    ["days", "Days"],
    ["hours", "Hours"],
    ["minutes", "Minutes"],
    ["seconds", "Seconds"]
  ];

  return (
    <section className="exam-countdown" aria-label="SSC Board exam countdown">
      <div className="exam-countdown-info">
        <span className="exam-calendar" aria-hidden="true">▦</span>
        <div>
          <strong>SSC Board Exam 2027</strong>
          <span>Your goal. Your hard work. Your result.</span>
        </div>
      </div>

      <div className="exam-countdown-time">
        {units.map(([key, label]) => (
          <div className="countdown-unit" key={key}>
            <strong>{String(timeLeft[key]).padStart(2, "0")}</strong>
            <span>{label}</span>
          </div>
        ))}
      </div>

      <div className="exam-countdown-motive">
        <span className="exam-target" aria-hidden="true">◎</span>
        <div>
          <strong>Time to</strong>
          <span>Boost Your Preparation</span>
        </div>
      </div>
    </section>
  );
}

function Home() {
  const [subjects, setSubjects] = useState([]);
  const [subjectStatus, setSubjectStatus] = useState("loading");

  useEffect(() => {
    const controller = new AbortController();
    api.get("/public/subjects", { signal: controller.signal })
      .then(r => { setSubjects(r.data); setSubjectStatus("ready"); })
      .catch(() => { if (!controller.signal.aborted) setSubjectStatus("error"); });
    return () => controller.abort();
  }, []);

  return (
    <>
      <ExamCountdown />
      <section className="hero phase-hero">
        <div>
          <span className="eyebrow">MAHARASHTRA SSC BOARD · CLASS 10</span>
          <h1>Study smarter.<br /><span>Score better.</span></h1>
          <p>Chapter-wise notes, important questions, MCQs and previous-year papers. Study at your own pace, for free.</p>
          <HomeSearch />
          <div className="hero-quick-links">
            <Link to="/subjects">Explore subjects →</Link>
            <Link to="/pyqs">View PYQs →</Link>
            <a href="https://youtube.com/@unseenclass" target="_blank" rel="noopener noreferrer">YouTube</a>
          </div>
        </div>
        <div className="hero-card phase-hero-card">
          <div className="hero-study-illustration" aria-hidden="true">
            <div className="hero-study-paper"><span>REVISION</span><i></i><i></i><i></i><b>✓</b></div>
            <div className="hero-study-badge"><strong>MCQ</strong><small>Practice</small></div>
          </div>
          <strong>Learn. Practise. Revise.</strong>
          <span>Notes, PYQs and interactive practice.</span>
          <Link to="/practice" className="hero-practice-link">Explore practice →</Link>
        </div>
      </section>
      <PracticeEntry />

      <section className="section">
        <div className="section-heading">
          <div>
            <span className="eyebrow">START LEARNING</span>
            <h2>Choose your subject</h2>
          </div>
          <Link to="/subjects">View all →</Link>
        </div>

        <div className="subject-grid">
          {subjects.map(s => (
            <Link className="subject-card" key={s._id} to={`/subject/${s.slug}`}>
              <span className="subject-icon">{s.icon}</span>
              <div>
                <h3>{s.name}</h3>
                <p>{s.description || "Chapter-wise study material"}</p>
              </div>
              <span className="arrow">→</span>
            </Link>
          ))}
        </div>

        {subjectStatus === "loading" && <Empty text="Loading subjects…" />}
        {subjectStatus === "error" && <Empty text="Study materials could not load right now. You can still use MCQ Practice." />}
        {subjectStatus === "ready" && !subjects.length && <Empty text="Subjects will appear here once the admin adds them." />}

        <Link className="pyq-banner" to="/pyqs">
          <span className="pyq-icon">📄</span>
          <div>
            <strong>Previous Year Questions</strong>
            <span>Download PYQ PDFs for every subject in one place.</span>
          </div>
          <b>View PYQs →</b>
        </Link>
      </section>
    </>
  );
}

function Subjects() {
  const [subjects, setSubjects] = useState([]);
  useEffect(() => { api.get("/public/subjects").then(r => setSubjects(r.data)); }, []);

  return (
    <section className="section page">
      <span className="eyebrow">STUDY MATERIAL</span>
      <h1>All Subjects</h1>
      <p className="muted">Pick a subject and start with any chapter.</p>
      <div className="subject-grid">
        {subjects.map(s => (
          <Link className="subject-card" key={s._id} to={`/subject/${s.slug}`}>
            <span className="subject-icon">{s.icon}</span>
            <div><h3>{s.name}</h3><p>{s.description || "View chapters →"}</p></div>
            <span className="arrow">→</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

function SubjectPage() {
  const { slug } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get(`/public/subjects/${slug}`)
      .then(r => setData(r.data))
      .catch(() => setError("Subject not found"));
  }, [slug]);

  if (error) return <section className="section page"><Empty text={error} /></section>;
  if (!data) return <Loader />;

  return (
    <section className="section page">
      <Link className="back" to="/subjects">← All subjects</Link>
      <span className="eyebrow">{data.subject.icon} {data.subject.name}</span>
      <h1>{data.subject.name}</h1>
      <p className="muted">{data.subject.description}</p>

      <div className="chapter-list">
        {data.chapters.map((chapter, i) => (
          <Link className="chapter-row" key={chapter._id} to={`/chapter/${chapter._id}`}>
            <span className="chapter-no">{String(i + 1).padStart(2, "0")}</span>
            <div><strong>{chapter.name}</strong><small>{chapter.description || "Notes & resources"}</small></div>
            <span>→</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

function useResourceFocus(data, setQuery, setType) {
  const location = useLocation();
  const resourceId = new URLSearchParams(location.search).get("resource");
  useEffect(() => {
    setQuery("");
    if (setType) setType("");
  }, [resourceId, data]);
  useEffect(() => {
    if (!resourceId || !data) return;
    const timer = window.setTimeout(() => document.getElementById("resource-" + resourceId)?.scrollIntoView({ behavior: "smooth", block: "center" }), 100);
    return () => window.clearTimeout(timer);
  }, [resourceId, data]);
  return resourceId;
}

async function openResource(resource, setError) {
  setError("");
  const popup = window.open("about:blank", "_blank");
  if (popup) popup.opener = null;
  try {
    const r = await api.post(`/public/resources/${resource._id}/download`);
    if (!r.data.fileUrl) throw new Error("PDF not available");
    const url = new URL(r.data.fileUrl, SERVER_URL + "/").href;
    if (popup) popup.location.href = url;
    else window.location.assign(url);
  } catch {
    if (popup) popup.close();
    setError("Could not open the PDF. Please try again.");
  }
}

function ChapterPage() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [downloadError, setDownloadError] = useState("");
  const [query, setQuery] = useState("");
  const [type, setType] = useState("");
  const focusId = useResourceFocus(data, setQuery, setType);

  useEffect(() => {
    setData(null); setError(""); setDownloadError("");
    const controller = new AbortController();
    api.get(`/public/chapters/${id}`, { signal: controller.signal })
      .then(r => setData(r.data))
      .catch(() => { if (!controller.signal.aborted) setError("Chapter could not be loaded. Please try again."); });
    return () => controller.abort();
  }, [id]);

  if (error) return <section className="section page"><Link to="/subjects" className="back">← All subjects</Link><Empty text={error} /></section>;
  if (!data) return <Loader />;
  const visible = filterResources(data.resources, query, type);
  return (
    <section className="section page">
      <Link className="back" to={`/subject/${data.chapter.subject.slug}`}>← Back to {data.chapter.subject.name}</Link>
      <span className="eyebrow">CHAPTER</span>
      <h1>{data.chapter.name}</h1>
      <p className="muted">{data.chapter.description}</p>
      <ResourceFilters query={query} onQuery={setQuery} type={type} onType={setType} resources={data.resources} />
      {!!data.resources.length && <p className="resource-count" role="status">{visible.length} of {data.resources.length} resources</p>}
      {downloadError && <div className="error" role="alert">{downloadError}</div>}
      <div className="resource-grid">
        {visible.map(r => (
          <article className={`resource-card ${focusId === r._id ? "resource-highlight" : ""}`} id={`resource-${r._id}`} key={r._id}>
            <span className="resource-type">{r.type}</span>
            <h3>{r.title}</h3>
            <p>{r.description || "Study resource for this chapter."}</p>
            <div className="resource-actions">
              {r.fileUrl && <button onClick={() => openResource(r, setDownloadError)}>View / Download PDF</button>}
              {r.youtubeUrl && <a href={r.youtubeUrl} target="_blank" rel="noreferrer">Watch video</a>}
            </div>
          </article>
        ))}
      </div>
      {!visible.length && <Empty text={data.resources.length ? "No resources match these filters." : "Resources are coming soon for this chapter."} />}
    </section>
  );
}

function PYQs() {
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get("/public/pyqs")
      .then(r => setSubjects(r.data))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Loader />;

  return (
    <section className="section page">
      <span className="eyebrow">PREVIOUS YEAR QUESTIONS</span>
      <h1>PYQs</h1>
      <p className="muted">Choose a subject to find all uploaded previous-year question paper PDFs.</p>

      <div className="subject-grid pyq-subject-grid">
        {subjects.map(s => (
          <Link className="subject-card" key={s._id} to={`/pyqs/${s.slug}`}>
            <span className="subject-icon">{s.icon}</span>
            <div><h3>{s.name}</h3><p>View all PYQ PDFs →</p></div>
            <span className="arrow">→</span>
          </Link>
        ))}
      </div>

      {!subjects.length && <Empty text="Subjects will appear here once the admin adds them." />}
    </section>
  );
}

function PYQSubjectPage() {
  const { slug } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [downloadError, setDownloadError] = useState("");
  const [query, setQuery] = useState("");
  const focusId = useResourceFocus(data, setQuery);

  useEffect(() => {
    setData(null); setError(""); setDownloadError("");
    const controller = new AbortController();
    api.get(`/public/pyqs/${slug}`, { signal: controller.signal })
      .then(r => setData(r.data))
      .catch(() => { if (!controller.signal.aborted) setError("Subject could not be loaded. Please try again."); });
    return () => controller.abort();
  }, [slug]);

  if (error) return <section className="section page"><Link to="/pyqs" className="back">← All PYQs</Link><Empty text={error} /></section>;
  if (!data) return <Loader />;
  const visible = filterResources(data.resources, query);
  return (
    <section className="section page">
      <Link className="back" to="/pyqs">← All subjects</Link>
      <span className="eyebrow">{data.subject.name} · PYQs</span>
      <h1>{data.subject.name} PYQs</h1>
      <p className="muted">All previous-year question paper PDFs uploaded for {data.subject.name}.</p>
      <ResourceFilters query={query} onQuery={setQuery} resources={data.resources} typeFilter={false} />
      {!!data.resources.length && <p className="resource-count" role="status">{visible.length} of {data.resources.length} papers</p>}
      {downloadError && <div className="error" role="alert">{downloadError}</div>}
      <div className="pyq-list">
        {visible.map((r, i) => (
          <article className={`pyq-row ${focusId === r._id ? "resource-highlight" : ""}`} id={`resource-${r._id}`} key={r._id}>
            <span className="pyq-number">{String(i + 1).padStart(2, "0")}</span>
            <div><strong>{r.title}</strong><small>Previous Year Question Paper</small>{r.description && <p>{r.description}</p>}</div>
            <button onClick={() => openResource(r, setDownloadError)}>Download PDF</button>
          </article>
        ))}
      </div>
      {!visible.length && <Empty text={data.resources.length ? "No papers match your search." : `No PYQ PDFs have been uploaded for ${data.subject.name} yet.`} />}
    </section>
  );
}

function AdminLogin() {
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const submit = async e => {
    e.preventDefault();
    setError("");
    try {
      const r = await api.post("/auth/login", form);
      localStorage.setItem("unseen_admin_token", r.data.token);
      navigate("/admin");
    } catch (err) {
      setError(err.response?.data?.message || "Login failed");
    }
  };

  return (
    <section className="auth-page">
      <form className="auth-card" onSubmit={submit}>
        <span className="brand-mark large">U</span>
        <span className="eyebrow">ADMIN ACCESS</span>
        <h1>Welcome back</h1>
        <p className="muted">Only the site administrator can access this area.</p>
        {error && <div className="error">{error}</div>}
        <label>Email<input type="email" required value={form.email} onChange={e => setForm({...form, email:e.target.value})} /></label>
        <label>Password<input type="password" required value={form.password} onChange={e => setForm({...form, password:e.target.value})} /></label>
        <button className="primary-btn full">Login securely</button>
      </form>
    </section>
  );
}

function Protected({ children }) {
  return localStorage.getItem("unseen_admin_token") ? children : <Navigate to="/admin/login" replace />;
}

function Admin() {
  const [stats, setStats] = useState(null);
  const [subjects, setSubjects] = useState([]);
  const [chapters, setChapters] = useState([]);
  const [resources, setResources] = useState([]);
  const [tab, setTab] = useState("resources");
  const [message, setMessage] = useState("");

  const [subjectForm, setSubjectForm] = useState({ name:"", description:"", icon:"📚", order:0 });
  const [chapterForm, setChapterForm] = useState({ subject:"", name:"", description:"", order:0 });
  const [resourceForm, setResourceForm] = useState({
    subject:"", chapter:"", title:"", type:"Notes", description:"", youtubeUrl:"", published:true, file:null
  });
  const [pyqForm, setPyqForm] = useState({
    subject:"", title:"", description:"", published:true, file:null
  });

  const headers = useMemo(() => authConfig(), []);

  const loadAll = async () => {
    try {
      const [s, c, r, st] = await Promise.all([
        api.get("/admin/subjects", headers),
        api.get("/admin/chapters", headers),
        api.get("/admin/resources", headers),
        api.get("/admin/stats", headers)
      ]);
      setSubjects(s.data); setChapters(c.data); setResources(r.data); setStats(st.data);
      if (!chapterForm.subject && s.data[0]) setChapterForm(f => ({...f, subject:s.data[0]._id}));
      if (!resourceForm.subject && s.data[0]) setResourceForm(f => ({...f, subject:s.data[0]._id}));
      if (!pyqForm.subject && s.data[0]) setPyqForm(f => ({...f, subject:s.data[0]._id}));
    } catch (e) {
      if (e.response?.status === 401) logout();
    }
  };

  useEffect(() => { loadAll(); }, []);

  const logout = () => {
    localStorage.removeItem("unseen_admin_token");
    location.href = "/admin/login";
  };

  const addSubject = async e => {
    e.preventDefault();
    await api.post("/admin/subjects", subjectForm, headers);
    setSubjectForm({name:"",description:"",icon:"📚",order:0});
    setMessage("Subject added."); loadAll();
  };

  const addChapter = async e => {
    e.preventDefault();
    await api.post("/admin/chapters", chapterForm, headers);
    setChapterForm(f => ({...f,name:"",description:"",order:0}));
    setMessage("Chapter added."); loadAll();
  };

  const addResource = async e => {
    e.preventDefault();
    const fd = new FormData();
    Object.entries(resourceForm).forEach(([k,v]) => {
      if (k === "file") { if (v) fd.append("file", v); }
      else fd.append(k, v);
    });
    await api.post("/admin/resources", fd, {
      headers: { ...headers.headers, "Content-Type": "multipart/form-data" }
    });
    setResourceForm(f => ({...f,title:"",description:"",youtubeUrl:"",file:null}));
    document.getElementById("pdf-input").value = "";
    setMessage("Resource uploaded."); loadAll();
  };

  const addPYQ = async e => {
    e.preventDefault();

    if (!pyqForm.file) {
      setMessage("Please select a PDF file.");
      return;
    }

    try {
      const fd = new FormData();
      fd.append("subject", pyqForm.subject);
      fd.append("title", pyqForm.title);
      fd.append("description", pyqForm.description);
      fd.append("published", pyqForm.published);
      fd.append("file", pyqForm.file);

      await api.post("/admin/pyqs", fd, {
        headers: { ...headers.headers, "Content-Type": "multipart/form-data" }
      });

      setPyqForm(f => ({...f, title:"", description:"", file:null}));
      const input = document.getElementById("pyq-pdf-input");
      if (input) input.value = "";
      setMessage("PYQ uploaded successfully.");
      loadAll();
    } catch (e) {
      setMessage(e.response?.data?.message || "Failed to upload PYQ.");
    }
  };

  const remove = async (kind, id) => {
    if (!confirm("Delete this item? This cannot be undone.")) return;
    await api.delete(`/admin/${kind}/${id}`, headers);
    setMessage("Deleted."); loadAll();
  };

  const selectedChapters = chapters.filter(c => c.subject?._id === resourceForm.subject);

  return (
    <section className="admin-shell">
      <aside className="sidebar">
        <Link className="brand" to="/"><span className="brand-mark">U</span><strong>UNSEEN CLASS</strong></Link>
        <button className={tab==="resources"?"active":""} onClick={()=>setTab("resources")}>📄 Resources</button>
        <button className={tab==="mcqs"?"active":""} onClick={()=>setTab("mcqs")}>Manage MCQs</button>
        <button className={tab==="pyqs"?"active":""} onClick={()=>setTab("pyqs")}>📑 PYQs</button>
        <button className={tab==="chapters"?"active":""} onClick={()=>setTab("chapters")}>📚 Chapters</button>
        <button className={tab==="subjects"?"active":""} onClick={()=>setTab("subjects")}>📘 Subjects</button>
        <div className="sidebar-bottom"><Link to="/" target="_blank">View website ↗</Link><button onClick={logout}>Logout</button></div>
      </aside>

      <main className="admin-main">
        <div className="admin-top">
          <div><span className="eyebrow">ADMIN PANEL</span><h1>Dashboard</h1></div>
          <span className="admin-badge">🔒 Admin</span>
        </div>

        {message && <div className="success">{message}</div>}

        <div className="stats">
          {[
            ["Subjects", stats?.subjects ?? "—", "📘"],
            ["Chapters", stats?.chapters ?? "—", "📚"],
            ["Resources", stats?.resources ?? "—", "📄"],
            ["Downloads", stats?.downloads ?? "—", "⬇️"]
          ].map(([label,value,icon]) => <div className="stat" key={label}><span>{icon}</span><div><strong>{value}</strong><small>{label}</small></div></div>)}
        </div>

        {tab === "mcqs" && <Suspense fallback={<div className="loader">Loading MCQ Manager…</div>}><MCQManager onUnauthorized={logout} /></Suspense>}

        {tab === "resources" && (
          <>
            <div className="panel">
              <div className="panel-title"><div><h2>Upload resource</h2><p>Add a PDF, video link or both.</p></div></div>
              <form className="form-grid" onSubmit={addResource}>
                <label>Subject<select required value={resourceForm.subject} onChange={e=>setResourceForm({...resourceForm,subject:e.target.value,chapter:""})}><option value="">Select subject</option>{subjects.map(s=><option key={s._id} value={s._id}>{s.name}</option>)}</select></label>
                <label>Chapter<select required value={resourceForm.chapter} onChange={e=>setResourceForm({...resourceForm,chapter:e.target.value})}><option value="">Select chapter</option>{selectedChapters.map(c=><option key={c._id} value={c._id}>{c.name}</option>)}</select></label>
                <label>Title<input required value={resourceForm.title} onChange={e=>setResourceForm({...resourceForm,title:e.target.value})} placeholder="e.g. Gravitation Complete Notes" /></label>
                <label>Type<select value={resourceForm.type} onChange={e=>setResourceForm({...resourceForm,type:e.target.value})}>{["Notes","Important Questions","MCQ","PYQ","Formula Sheet","Other"].map(x=><option key={x}>{x}</option>)}</select></label>
                <label className="full-field">Description<textarea value={resourceForm.description} onChange={e=>setResourceForm({...resourceForm,description:e.target.value})} /></label>
                <label>PDF file<input id="pdf-input" type="file" accept="application/pdf" onChange={e=>setResourceForm({...resourceForm,file:e.target.files[0]})} /></label>
                <label>YouTube URL<input value={resourceForm.youtubeUrl} onChange={e=>setResourceForm({...resourceForm,youtubeUrl:e.target.value})} placeholder="https://youtube.com/..." /></label>
                <label className="check"><input type="checkbox" checked={resourceForm.published} onChange={e=>setResourceForm({...resourceForm,published:e.target.checked})} /> Publish immediately</label>
                <button className="primary-btn full-field">Upload resource</button>
              </form>
            </div>

            <div className="panel">
              <div className="panel-title"><h2>All resources</h2><span>{resources.length} total</span></div>
              <div className="table-wrap"><table><thead><tr><th>Title</th><th>Subject</th><th>Chapter</th><th>Type</th><th>Downloads</th><th></th></tr></thead><tbody>
                {resources.map(r=><tr key={r._id}><td><strong>{r.title}</strong><small>{r.published?"Published":"Draft"}</small></td><td>{r.subject?.name}</td><td>{r.chapter?.name}</td><td>{r.type}</td><td>{r.downloads}</td><td><button className="danger-btn" onClick={()=>remove("resources",r._id)}>Delete</button></td></tr>)}
              </tbody></table></div>
            </div>
          </>
        )}

        {tab === "pyqs" && (
          <>
            <div className="panel">
              <div className="panel-title">
                <div>
                  <h2>Upload subject-wise PYQ</h2>
                  <p>Upload a previous-year question paper directly under a subject. No chapter is required.</p>
                </div>
              </div>

              <form className="form-grid" onSubmit={addPYQ}>
                <label>
                  Subject
                  <select
                    required
                    value={pyqForm.subject}
                    onChange={e=>setPyqForm({...pyqForm,subject:e.target.value})}
                  >
                    <option value="">Select subject</option>
                    {subjects.map(s=><option key={s._id} value={s._id}>{s.name}</option>)}
                  </select>
                </label>

                <label>
                  Title
                  <input
                    required
                    value={pyqForm.title}
                    onChange={e=>setPyqForm({...pyqForm,title:e.target.value})}
                    placeholder="e.g. Science 1 March 2025"
                  />
                </label>

                <label className="full-field">
                  Description
                  <textarea
                    value={pyqForm.description}
                    onChange={e=>setPyqForm({...pyqForm,description:e.target.value})}
                    placeholder="e.g. Maharashtra SSC Board March 2025 Question Paper"
                  />
                </label>

                <label>
                  PDF file
                  <input
                    id="pyq-pdf-input"
                    type="file"
                    accept="application/pdf"
                    required
                    onChange={e=>setPyqForm({...pyqForm,file:e.target.files[0]})}
                  />
                </label>

                <label className="check">
                  <input
                    type="checkbox"
                    checked={pyqForm.published}
                    onChange={e=>setPyqForm({...pyqForm,published:e.target.checked})}
                  />
                  Publish immediately
                </label>

                <button className="primary-btn full-field">Upload PYQ</button>
              </form>
            </div>

            <div className="panel">
              <div className="panel-title">
                <div>
                  <h2>Subject-wise PYQs</h2>
                  <p>These PYQs are independent of chapters.</p>
                </div>
              </div>

              <div className="table-wrap">
                <table>
                  <thead>
                    <tr><th>Title</th><th>Subject</th><th>Downloads</th><th></th></tr>
                  </thead>
                  <tbody>
                    {resources.filter(r=>r.type === "PYQ" && r.scope === "subject").map(r=>(
                      <tr key={r._id}>
                        <td><strong>{r.title}</strong><small>{r.published ? "Published" : "Draft"}</small></td>
                        <td>{r.subject?.name}</td>
                        <td>{r.downloads}</td>
                        <td><button className="danger-btn" onClick={()=>remove("resources",r._id)}>Delete</button></td>
                      </tr>
                    ))}
                    {!resources.some(r=>r.type === "PYQ" && r.scope === "subject") && (
                      <tr><td colSpan="4">No subject-wise PYQs uploaded yet.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {tab === "subjects" && (
          <>
            <div className="panel"><div className="panel-title"><h2>Add subject</h2></div>
              <form className="form-grid" onSubmit={addSubject}>
                <label>Name<input required value={subjectForm.name} onChange={e=>setSubjectForm({...subjectForm,name:e.target.value})} placeholder="Science 1" /></label>
                <label>Icon<input value={subjectForm.icon} onChange={e=>setSubjectForm({...subjectForm,icon:e.target.value})} /></label>
                <label>Description<input value={subjectForm.description} onChange={e=>setSubjectForm({...subjectForm,description:e.target.value})} /></label>
                <label>Order<input type="number" value={subjectForm.order} onChange={e=>setSubjectForm({...subjectForm,order:e.target.value})} /></label>
                <button className="primary-btn">Add subject</button>
              </form>
            </div>
            <div className="panel"><div className="panel-title"><h2>Subjects</h2></div>
              <div className="manage-list">{subjects.map(s=><div className="manage-row" key={s._id}><span>{s.icon}</span><div><strong>{s.name}</strong><small>{s.description}</small></div><button className="danger-btn" onClick={()=>remove("subjects",s._id)}>Delete</button></div>)}</div>
            </div>
          </>
        )}

        {tab === "chapters" && (
          <>
            <div className="panel"><div className="panel-title"><h2>Add chapter</h2></div>
              <form className="form-grid" onSubmit={addChapter}>
                <label>Subject<select required value={chapterForm.subject} onChange={e=>setChapterForm({...chapterForm,subject:e.target.value})}><option value="">Select</option>{subjects.map(s=><option key={s._id} value={s._id}>{s.name}</option>)}</select></label>
                <label>Chapter name<input required value={chapterForm.name} onChange={e=>setChapterForm({...chapterForm,name:e.target.value})} placeholder="Gravitation" /></label>
                <label>Description<input value={chapterForm.description} onChange={e=>setChapterForm({...chapterForm,description:e.target.value})} /></label>
                <label>Order<input type="number" value={chapterForm.order} onChange={e=>setChapterForm({...chapterForm,order:e.target.value})} /></label>
                <button className="primary-btn">Add chapter</button>
              </form>
            </div>
            <div className="panel"><div className="panel-title"><h2>Chapters</h2></div>
              <div className="manage-list">{chapters.map(c=><div className="manage-row" key={c._id}><span>📖</span><div><strong>{c.name}</strong><small>{c.subject?.name}</small></div><button className="danger-btn" onClick={()=>remove("chapters",c._id)}>Delete</button></div>)}</div>
            </div>
          </>
        )}
      </main>
    </section>
  );
}

function Loader(){ return <div className="loader">Loading…</div>; }
function Empty({text}){ return <div className="empty">{text}</div>; }

export default function App() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return (
    <>
      <Header />
      <main>
        <Suspense fallback={<Loader />}><Routes>
          <Route path="/" element={<Home />} />
          <Route path="/subjects" element={<Subjects />} />
          <Route path="/subject/:slug" element={<SubjectPage />} />
          <Route path="/chapter/:id" element={<ChapterPage />} />
          <Route path="/pyqs" element={<PYQs />} />
          <Route path="/pyqs/:slug" element={<PYQSubjectPage />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/practice" element={<Practice key="practice" />} />
          <Route path="/daily-challenge" element={<Practice key="daily" daily />} />
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route path="/admin" element={<Protected><Admin /></Protected>} />
        </Routes></Suspense>
      </main>
      <Footer />
    </>
  );
}
