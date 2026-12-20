import { createHash, randomUUID } from "node:crypto";

export const normalize = value => String(value ?? "").normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
const hash = value => createHash("sha256").update(value).digest("hex");
export const makeSubjectId = name => "subject-" + hash(normalize(name)).slice(0, 20);
export const makeChapterId = (subjectId, name) => "chapter-" + hash(subjectId + "\0" + normalize(name)).slice(0, 20);
export const makeQuestionId = () => "mcq-" + randomUUID();
export const questionKey = (chapterId, text) => hash(chapterId + "\0" + normalize(text));
export const literalRegex = value => new RegExp(value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");

export function parseQuestion(input) {
  if (!input || typeof input !== "object") throw new Error("Question data is required.");
  const text = typeof input.text === "string" ? input.text.trim() : "";
  const options = Array.isArray(input.options) ? input.options.map(v => typeof v === "string" ? v.trim() : "") : [];
  const explanation = typeof input.explanation === "string" ? input.explanation.trim() : "";
  if (!text || text.length > 600) throw new Error("Question must contain 1–600 characters.");
  if (options.length !== 4 || options.some(v => !v || v.length > 250)) throw new Error("Exactly four options of 1–250 characters are required.");
  if (new Set(options.map(normalize)).size !== 4) throw new Error("All four options must be different.");
  if (!Number.isInteger(input.answer) || input.answer < 0 || input.answer > 3) throw new Error("Select a correct answer (A, B, C or D).");
  if (explanation.length > 1000) throw new Error("Explanation must be 1000 characters or fewer.");
  if (input.published !== undefined && typeof input.published !== "boolean") throw new Error("Published must be true or false.");
  return { text, options, answer: input.answer, explanation, published: input.published ?? false };
}

export function validateBulk(rows, published) {
  if (!Array.isArray(rows) || !rows.length || rows.length > 500) throw new Error("Import between 1 and 500 questions at a time.");
  if (typeof published !== "boolean") throw new Error("Choose whether to publish imported questions.");
  const errors = [];
  const questions = [];
  const seen = new Set();
  let duplicateRows = 0;
  rows.forEach((row, index) => {
    const line = Number.isInteger(row?.line) && row.line > 0 ? row.line : index + 2;
    try {
      const q = parseQuestion({ ...row, published });
      const key = normalize(q.text);
      if (seen.has(key)) { duplicateRows++; return; }
      seen.add(key);
      questions.push(q);
    } catch (err) { errors.push({ line, message: err.message }); }
  });
  return { errors, questions, duplicateRows };
}

export function groupCatalog(chapters, counts = [], includesDrafts = false) {
  const byId = new Map(counts.map(item => [String(item._id), item]));
  const bySubject = new Map();
  for (const chapter of chapters) {
    const count = byId.get(String(chapter._id));
    const published = count?.published || 0;
    const total = includesDrafts ? count?.total || 0 : published;
    if (!includesDrafts && !published) continue;
    if (!bySubject.has(chapter.subjectId)) bySubject.set(chapter.subjectId, { id: chapter.subjectId, name: chapter.subjectName, chapters: [], count: 0, published: 0 });
    const subject = bySubject.get(chapter.subjectId);
    subject.chapters.push({ id: chapter._id, name: chapter.chapterName, number: chapter.number, count: total, published });
    subject.count += total;
    subject.published += published;
  }
  return [...bySubject.values()].sort((a,b) => a.name.localeCompare(b.name, undefined, { numeric:true })).map(s => ({
    ...s, chapters: s.chapters.sort((a,b) => a.number-b.number || a.name.localeCompare(b.name))
  }));
}

export function publicQuestion(doc) {
  return { id: String(doc._id), text: doc.text, options: doc.options, answer: doc.answer, explanation: doc.explanation || "", subject: doc.subjectName, chapter: doc.chapterName };
}
export function adminQuestion(doc) {
  return { ...publicQuestion(doc), subjectId: doc.subjectId, chapterId: doc.chapterId, published: doc.published, updatedAt: doc.updatedAt };
}
export function indiaDate(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone:"Asia/Kolkata", year:"numeric", month:"2-digit", day:"2-digit" }).formatToParts(now);
  const get = name => parts.find(p => p.type === name).value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}

// Deterministic per-day rotation over a fixed ordering. With two or more
// subjects, round-robin across their individual banks whenever possible.
export function dailyIds(rows, date, limit = 5) {
  if (!rows.length) return [];
  const day = Math.floor(Date.parse(date + "T00:00:00Z") / 86400000);
  const groups = new Map();
  for (const row of rows) {
    if (!groups.has(row.subjectId)) groups.set(row.subjectId, []);
    groups.get(row.subjectId).push(String(row._id));
  }
  const orderedGroups = [...groups.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([,ids])=>ids.sort((a,b)=>hash(a).localeCompare(hash(b))));
  const count = Math.min(limit, rows.length);
  const chosen = [];
  const cursors = orderedGroups.map((ids,i) => {
    const n = orderedGroups.length;
    // In the common 2-subject case the starting subject alternates, so
    // each 2-day pair advances each bank by exactly five positions.
    const cycle = Math.floor(day / n);
    const remainder = ((day % n) + n) % n;
    let offset = cycle * limit;
    for (let r=0; r<remainder; r++) {
      for (let slot=0; slot<limit; slot++) if ((r+slot)%n === i) offset++;
    }
    return ((offset % ids.length)+ids.length)%ids.length;
  });
  let slot = 0;
  while (chosen.length < count && slot < rows.length * orderedGroups.length + count) {
    const i = ((day + slot) % orderedGroups.length + orderedGroups.length) % orderedGroups.length;
    const group = orderedGroups[i];
    const candidate = group[cursors[i]++ % group.length];
    if (!chosen.includes(candidate)) chosen.push(candidate);
    slot++;
  }
  return chosen;
}
