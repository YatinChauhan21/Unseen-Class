// The reference index is editorial data. Practice marks and board marks are independent.
export const SUBJECTS = [
  { id: "science-1", name: "Science 1", years: [2019, 2022, 2023, 2024, 2025, 2026], july: 2019,
    source: "UnseenClass Science 1 chapter-wise repetition study. Year counts cover six papers. Question numbers and marks are available for selected references only." },
  { id: "science-2", name: "Science 2", years: [2019, 2020, 2022, 2023, 2024, 2025, 2026], july: 2025,
    source: "UnseenClass Science 2 paper index, covering 194 question groups. Each group is assigned to one main topic, including internal choices." },
  { id: "geometry", name: "Geometry", years: [2019, 2020, 2022, 2023, 2024, 2025, 2026],
    source: "UnseenClass Geometry question bank, covering 192 sub-question references from seven March papers, including internal choices." }
];

export function session(subject, year) {
  return (subject.july === year ? "Jul " : "Mar ") + year;
}

export function indexBank(data) {
  return data.chapters.flatMap((chapter, i) => chapter.items.map(item => ({
    ...item, chapter: chapter.name, number: i + 1, refs: item.refs || []
  })));
}

export function filterItems(items, { chapter, year, type, marks, search, topic } = {}) {
  const term = (search || "").trim().toLowerCase();
  return items.filter(q => (!chapter || q.number === Number(chapter)) &&
    (!year || q.years.includes(Number(year))) &&
    (!type || q.type === type) && (!marks || q.marks === Number(marks)) &&
    (!topic || q.id === topic) &&
    (!term || [q.topic, q.text, q.chapter, ...q.refs.map(r=>r[3])].some(t => t.toLowerCase().includes(term))));
}

// A paper question can cover more than one topic. Count its locator only once.
export function paperIndex(items, {year, boardMarks, search}={}) {
  const rows = new Map();
  const term = (search || "").trim().toLowerCase();
  for (const q of items) for (const [y,num,marks,label] of q.refs) {
    if (year && y !== Number(year)) continue;
    if (boardMarks && marks !== Number(boardMarks)) continue;
    if (term && ![label,num,q.topic,q.chapter].some(t=>t.toLowerCase().includes(term))) continue;
    const key = y + "-" + num;
    if (!rows.has(key)) rows.set(key, {key, year:y, num, label, marks, related:[]});
    rows.get(key).related.push(q);
  }
  return [...rows.values()].sort((a,b)=>b.year-a.year || a.marks-b.marks || a.num.localeCompare(b.num, "en", {numeric:true}));
}

export function byFrequency(a, b) {
  return b.years.length - a.years.length || a.number - b.number || a.topic.localeCompare(b.topic);
}

export function shuffle(items, random = Math.random) {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export const sumMarks = questions => questions.reduce((n,q) => n + q.marks, 0);

// Find an exact sum while keeping at least one item from every selected chapter.
// Each question is used at most once. Keep a mix of objective and written work.
export function makePaper(pool, total, random = Math.random) {
  if (!Number.isInteger(total) || total < 1 || total > 40) return null;
  const chapters = [...new Set(pool.map(q => q.number))];
  if (!chapters.length) return null;
  let paths = new Map([[0, []]]);
  for (const number of shuffle(chapters, random)) {
    const available = shuffle(pool.filter(q => q.number === number), random);
    const combos = new Map([[0, []]]);
    for (const q of available) {
      for (const [key, set] of [...combos]) {
        const marks = Math.floor(key / 100) + q.marks;
        const objective = key % 100 + Number(!!q.options);
        if (marks > total) continue;
        const next = marks * 100 + objective;
        if (!combos.has(next) || random() < 0.35) combos.set(next, [...set, q]);
      }
    }
    const next = new Map();
    for (const [key, taken] of paths) {
      for (const [extra, set] of combos) {
        if (!extra || Math.floor((key + extra) / 100) > total) continue;
        const pos = key + extra;
        if (!next.has(pos) || random() < 0.16) next.set(pos, [...taken, ...set]);
      }
    }
    paths = next;
  }
  const targetMCQs = Math.max(1, Math.round(total * .25));
  const candidates = [...paths].filter(([k]) => Math.floor(k / 100) === total);
  candidates.sort(([a],[b]) => Math.abs(a % 100 - targetMCQs) - Math.abs(b % 100 - targetMCQs));
  const paper = candidates[0]?.[1];
  if (!paper) return null;
  return shuffle(paper, random).sort((a,b) => a.marks - b.marks);
}

export function hasAnswer(question, value) {
  return question.options ? Number.isInteger(value) && value >= 0 && value < question.options.length
    : typeof value === "string" && value.trim().length > 0;
}

export function analyseResult(paper, answers, grades) {
  const chapters = new Map();
  let earned = 0, pending = 0, attempted = 0, auto = 0, objective = 0;
  const details = paper.map(q => {
    const answered = hasAnswer(q, answers[q.id]);
    const grade = grades[q.id];
    const score = !answered ? 0 : q.options ? Number(answers[q.id] === q.answer) * q.marks
      : Number.isInteger(grade) && grade >= 0 && grade <= q.marks ? grade : null;
    const entry = chapters.get(q.chapter) || {chapter:q.chapter, marks:0, earned:0, pending:0};
    entry.marks += q.marks;
    if (answered) attempted++;
    if (score === null) { pending++; entry.pending++; }
    else { earned += score; entry.earned += score; }
    if (q.options) { auto += score; objective += q.marks; }
    chapters.set(q.chapter, entry);
    return { q, answered, score };
  });
  return { earned, total:sumMarks(paper), pending, attempted, auto, objective, chapters:[...chapters.values()], details };
}

export function timeLabel(seconds) {
  return [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2, "0")).join(":");
}

export function remaining(end, now = Date.now()) {
  return Math.max(0, Math.ceil((end - now) / 1000));
}

export const RUN_KEY = "unseenclass-exam-run-v1";
export function restoreRun(bank, subject, storage) {
  try {
    const run = JSON.parse((storage || window.sessionStorage).getItem(RUN_KEY + "-" + subject));
    if (!run || !Array.isArray(run.ids) || ![5,10,20,40].includes(run.total) ||
      !Number.isInteger(run.index) || run.index < 0 || run.index >= run.ids.length ||
      !Number.isFinite(run.end) || typeof run.submitted !== "boolean" ||
      !run.answers || !run.grades || !Array.isArray(run.flagged) ||
      run.ids.length !== new Set(run.ids).size) return null;
    const paper = run.ids.map(id => bank.find(q => q.id === id));
    if (paper.some(q => !q) || sumMarks(paper) !== run.total) return null;
    if (!run.submitted && !remaining(run.end)) return { ...run, submitted:true, timedOut:true };
    return run;
  } catch { return null; }
}
