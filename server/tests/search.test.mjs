import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { createSearchRouter } from "../src/routes/search.js";

const subject = { _id:"s1", name:"Science 1", slug:"science-1" };
const chapter = { _id:"c1", subject:"s1", name:"Gravitation" };
const rows = [
  { _id:"r1", subject:"s1", chapter:"c1", type:"Notes", scope:"chapter", title:"Gravitation Notes", published:true, fileUrl:"/uploads/test.pdf" },
  { _id:"r2", subject:"s1", chapter:"c1", type:"MCQ", scope:"chapter", title:"Draft MCQs", published:false, fileUrl:"/uploads/test.pdf" },
  { _id:"r3", subject:"s1", type:"PYQ", scope:"subject", title:"March 2026 (Board)", published:true, fileUrl:"/uploads/test.pdf" },
  { _id:"r4", subject:"unknown", chapter:"unknown", type:"Notes", title:"Orphan notes", published:true, fileUrl:"/uploads/test.pdf" }
];

function matches(row, filter) {
  return Object.entries(filter).every(([key, value]) => {
    if (key === "$and") return value.every(item => matches(row, item));
    if (key === "$or") return value.some(item => matches(row, item));
    if (value instanceof RegExp) return value.test(String(row[key] || ""));
    if (typeof value === "object" && value.$in) return value.$in.includes(row[key]);
    return row[key] === value;
  });
}
function mockModel(data) {
  return { find(filter = {}) {
    let list = data.filter(row => matches(row, filter));
    return { select(){ return this; }, sort(){ return this; }, limit(n){ list = list.slice(0,n); return this; }, async lean(){ return list; } };
  } };
}
test("Read-only public search supports names, literal characters, resource types and excludes drafts/orphans", async () => {
  const app = express();
  app.use("/search", createSearchRouter({ subjects: mockModel([subject]), chapters: mockModel([chapter]), resources: mockModel(rows) }));
  const server = app.listen(0, "127.0.0.1");
  await new Promise(resolve => server.once("listening", resolve));
  const get = async params => {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/search?${new URLSearchParams(params)}`);
    return { status: response.status, data: await response.json() };
  };
  try {
    const a = (await get({ q:"Science 1 Gravitation" })).data;
    assert.equal(a.resources.length, 1);
    assert.equal(a.resources[0].path, "/chapter/c1?resource=r1");
    assert.equal(a.chapters.length, 1);
    assert.equal((await get({ type:"PYQ" })).data.resources[0].path, "/pyqs/science-1?resource=r3");
    assert.equal((await get({ q:"(Board)" })).data.resources.length, 1);
    assert.equal((await get({ q:".*" })).data.resources.length, 0);
    assert.equal((await get({ q:"draft" })).data.resources.length, 0);
    assert.equal((await get({ type:"Notes" })).data.resources.length, 1);
    assert.equal((await get({ type:"Invalid" })).status, 400);
    assert.deepEqual((await get({ q:"" })).data.resources, []);
  } finally { server.close(); }
});
