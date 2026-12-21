import test from "node:test";
import assert from "node:assert/strict";
import { subjects, allQuestions } from "../src/practice/questions.js";
import { dailyQuestions, indiaDate, readHistory, scoreQuiz, shuffled, writeAttempt } from "../src/practice/quiz.js";
import { filterResources } from "../src/search/filters.js";

test("Question bank has two subjects and 20 complete chapters with unique questions", () => {
  assert.equal(subjects.length, 2);
  assert.equal(subjects.reduce((n, s) => n + s.chapters.length, 0), 20);
  assert.equal(allQuestions.length, 100);
  assert.equal(new Set(allQuestions.map(q => q.id)).size, allQuestions.length);
  for (const q of allQuestions) {
    assert.equal(q.options.length, 4, q.id);
    assert.equal(new Set(q.options).size, 4, q.id);
    assert.ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 4, q.id);
    assert.ok(q.text && q.explanation, q.id);
  }
});

test("Daily set changes at midnight in India and has five unique, repeatable questions", () => {
  assert.equal(indiaDate(new Date("2026-12-20T18:29:59Z")), "2026-12-20");
  assert.equal(indiaDate(new Date("2026-12-20T18:30:00Z")), "2026-12-21");
  const one = dailyQuestions("2026-12-21", allQuestions);
  const two = dailyQuestions("2026-12-22", allQuestions);
  assert.equal(one.length, 5);
  assert.equal(new Set(one.map(q => q.id)).size, 5);
  assert.deepEqual(one, dailyQuestions("2026-12-21", allQuestions));
  assert.ok(two.every(q => !one.some(existing => existing.id === q.id)));
});

test("Scores handle missed questions and skips; shuffle does not mutate question bank", () => {
  const questions = allQuestions.slice(0, 3);
  assert.equal(scoreQuiz(questions, [questions[0].answer, null, (questions[2].answer + 1) % 4]), 1);
  const copy = shuffled(questions, () => 0);
  assert.equal(new Set(copy.map(q => q.id)).size, 3);
  assert.deepEqual(questions, allQuestions.slice(0, 3));
});

test("History is stored locally, daily entries replace duplicates and storage errors are handled", () => {
  const data = new Map();
  const storage = { getItem: key => data.get(key), setItem: (key, value) => data.set(key, value) };
  const entry = { id: "1", title: "Daily challenge", score: 4, total: 5, questionIds: ["q"], answers: [0], dailyDate: "2026-12-21" };
  assert.equal(writeAttempt(entry, storage).saved, true);
  assert.equal(readHistory(storage).length, 1);
  writeAttempt({ ...entry, id: "2", score: 5 }, storage);
  assert.equal(readHistory(storage).length, 1);
  assert.equal(readHistory(storage)[0].score, 5);
  assert.equal(writeAttempt(entry, { getItem() { throw Error(); }, setItem() { throw Error(); } }).saved, false);
});

test("Resource filter searches case-insensitively and matches type and multiple terms", () => {
  const items = [{ title: "March 2026 Science", type: "PYQ" }, { title: "Gravitation notes", type: "Notes" }, { title: "2026 Practice", type: "MCQ" }];
  assert.deepEqual(filterResources(items, "2026 science", "PYQ"), [items[0]]);
  assert.deepEqual(filterResources(items, "GRAVITATION", "Notes"), [items[1]]);
  assert.deepEqual(filterResources(items, "missing"), []);
});
test("Every daily challenge includes both Science subjects, and a full 20-day cycle covers the bank", () => {
  const items = [];
  for (let i = 0; i < 20; i++) {
    const date = new Date(Date.UTC(2026, 11, 1 + i)).toISOString().slice(0, 10);
    const questions = dailyQuestions(date, allQuestions);
    assert.equal(new Set(questions.map(q => q.subject)).size, 2);
    items.push(...questions.map(q => q.id));
  }
  assert.equal(new Set(items).size, 100);
});
