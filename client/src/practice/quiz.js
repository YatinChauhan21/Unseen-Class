export const HISTORY_KEY = "unseenclass-practice-history-v1";

export function shuffled(items, random = Math.random) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function indiaDate(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit"
  }).formatToParts(now);
  const get = name => parts.find(part => part.type === name).value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function dailyQuestions(date, pool, count = 5) {
  if (!pool.length) return [];
  // A fixed seeded shuffle makes the same daily set available on every device.
  let seed = 381049;
  const ordered = shuffled(pool, () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  });
  const day = Math.floor(Date.parse(`${date}T00:00:00Z`) / 86400000);
  const groups = [...new Set(ordered.map(question => question.subject))].map(subject => ordered.filter(question => question.subject === subject));
  const wrap = (value, length) => (value % length + length) % length;
  // Alternate a 3+2 and 2+3 split so both Science subjects appear daily.
  // With 50 questions per subject this uses every item once per 20-day cycle.
  if (groups.length === 2 && groups.every(group => group.length >= Math.ceil(count / 2))) {
    const parity = wrap(day, 2);
    const pair = Math.floor(day / 2);
    const evenCounts = [Math.ceil(count / 2), Math.floor(count / 2)];
    const selections = groups.map((group, i) => {
      const even = evenCounts[i];
      const size = parity ? count - even : even;
      const start = wrap(pair * count + (parity ? even : 0), group.length);
      return Array.from({ length: size }, (_, j) => group[(start + j) % group.length]);
    });
    const [first, second] = parity ? [selections[1], selections[0]] : selections;
    return Array.from({ length: Math.max(first.length, second.length) }, (_, i) => [first[i], second[i]].filter(Boolean)).flat();
  }
  const offset = wrap(day * count, ordered.length);
  return Array.from({ length: Math.min(count, pool.length) }, (_, i) => ordered[(offset + i) % ordered.length]);
}

export function scoreQuiz(questions, answers) {
  return questions.reduce((total, question, index) => total + Number(answers[index] === question.answer), 0);
}

export function readHistory(storage) {
  try {
    const value = JSON.parse((storage ?? globalThis.localStorage).getItem(HISTORY_KEY) || "[]");
    if (!Array.isArray(value)) return [];
    return value.filter(x => x && typeof x.id === "string" && typeof x.title === "string" &&
      Number.isInteger(x.total) && x.total > 0 && Number.isInteger(x.score) && x.score >= 0 && x.score <= x.total &&
      Array.isArray(x.questionIds) && Array.isArray(x.answers)).slice(0, 40);
  } catch {
    return [];
  }
}

export function writeAttempt(attempt, storage) {
  const history = readHistory(storage);
  const next = [attempt, ...history.filter(item => item.id !== attempt.id && (!attempt.dailyDate || item.dailyDate !== attempt.dailyDate))].slice(0, 40);
  try {
    (storage ?? globalThis.localStorage).setItem(HISTORY_KEY, JSON.stringify(next));
    return { history: next, saved: true };
  } catch {
    return { history: next, saved: false };
  }
}
