import express, { Router } from "express";
import { requireAdmin } from "../middleware/auth.js";
import { getMCQStore, starterCount } from "./store.js";
import { parseQuestion, validateBulk } from "./validation.js";

class RequestError extends Error {
  constructor(status, message, details) { super(message); this.status=status; this.details=details; }
}
const bad = message => new RequestError(400,message);
const field = (value, name, max = 100) => {
  if(typeof value !== "string" || !value.trim() || value.trim().length > max) throw bad(`${name} is required (maximum ${max} characters).`);
  return value.trim();
};
const identifier = (value, name) => {
  const id = field(value,name,100);
  if(!/^[A-Za-z0-9_-]+$/.test(id)) throw bad(`Invalid ${name}.`);
  return id;
};
const checkedQuestion = body => {
  try { return parseQuestion(body); } catch (err) { throw bad(err.message); }
};
async function requireInitialized(store) {
  if (!(await store.initialized())) throw new RequestError(409,"Initialize the MCQ Manager first.");
}
async function existingChapter(store, id) {
  const chapter = await store.chapter(identifier(id,"chapter"));
  if (!chapter) throw new RequestError(404,"Practice chapter not found.");
  return chapter;
}
const respond = (getStore, handler) => async (req,res) => {
  try { await handler(await getStore(),req,res); }
  catch(err) {
    if (err instanceof RequestError) return res.status(err.status).json({message:err.message,...(err.details||{})});
    if (err?.code === 11000) return res.status(409).json({message:"This question or chapter already exists."});
    // DB outages, permission errors and internal exceptions must not expose URI,
    // credentials or MongoDB server details in the public/admin response.
    console.error("MCQ service error:", err?.name || "Error", err?.code || "");
    return res.status(503).json({message:"MCQ storage is unavailable. Check the separate database configuration and permissions, then try again."});
  }
};

export function createMCQPublicRouter({ getStore = getMCQStore } = {}) {
  const router = Router();
  router.get("/catalog", respond(getStore, async(store,_req,res) => res.json(await store.catalog(false))));
  router.get("/questions", respond(getStore, async(store,req,res) => {
    await requireInitialized(store);
    const subjectId = identifier(req.query.subject,"subject");
    const chapterId = req.query.chapter && req.query.chapter !== "all" ? identifier(req.query.chapter,"chapter") : "";
    if (chapterId) {
      const chapter = await existingChapter(store,chapterId);
      if(chapter.subjectId !== subjectId) throw bad("Chapter does not belong to the selected subject.");
    }
    const limit = Number(req.query.limit ?? 10);
    if (!Number.isInteger(limit) || limit<1 || limit>50) throw bad("Choose between 1 and 50 questions.");
    res.json({ questions:await store.sample(subjectId,chapterId,limit) });
  }));
  router.get("/daily", respond(getStore, async(store,_req,res) => {
    await requireInitialized(store);
    res.json(await store.daily());
  }));
  return router;
}

export function createMCQAdminRouter({ getStore=getMCQStore, authenticate=requireAdmin } = {}) {
  const router = Router();
  router.use(authenticate);
  router.use(express.json({limit:"3mb"}));
  router.get("/catalog", respond(getStore, async(store,_req,res)=>res.json(await store.catalog(true))));
  router.post("/initialize", respond(getStore, async(store,_req,res)=>{
    const result = await store.initialize();
    res.json({...result,starterCount});
  }));
  router.post("/chapters", respond(getStore, async(store,req,res)=>{
    await requireInitialized(store);
    const subject=field(req.body?.subjectName,"Subject name",100);
    const chapter=field(req.body?.chapterName,"Chapter name",160);
    const number = req.body?.number === undefined || req.body?.number === "" ? undefined : Number(req.body.number);
    if (number !== undefined && (!Number.isInteger(number) || number<1 || number>1000)) throw bad("Chapter number must be between 1 and 1000.");
    const created=await store.addChapter(subject,chapter,number);
    res.status(201).json({id:created._id,subjectId:created.subjectId,name:created.chapterName});
  }));
  router.post("/chapters/:id/publish", respond(getStore, async(store,req,res)=>{
    await requireInitialized(store);
    const chapter=await existingChapter(store,req.params.id);
    if(typeof req.body?.published!=="boolean") throw bad("Published must be true or false.");
    res.json({changed:await store.publishChapter(chapter._id,req.body.published)});
  }));
  router.get("/questions", respond(getStore, async(store,req,res)=>{
    await requireInitialized(store);
    const chapterId=req.query.chapter ? identifier(req.query.chapter,"chapter") : "";
    const q=typeof req.query.q==="string" ? req.query.q.trim().slice(0,100) : "";
    const status=req.query.status || "all";
    if (!["all","published","draft"].includes(status)) throw bad("Invalid status filter.");
    const page=Number(req.query.page ?? 1), pageSize=Number(req.query.pageSize ?? 20);
    if (!Number.isInteger(page)||page<1||page>10000||!Number.isInteger(pageSize)||pageSize<1||pageSize>100) throw bad("Invalid pagination.");
    res.json(await store.list({chapterId,q,status,page,pageSize}));
  }));
  router.post("/questions", respond(getStore, async(store,req,res)=>{
    await requireInitialized(store);
    const chapter=await existingChapter(store,req.body?.chapterId);
    res.status(201).json(await store.create(chapter,checkedQuestion(req.body)));
  }));
  router.put("/questions/:id", respond(getStore, async(store,req,res)=>{
    await requireInitialized(store);
    const id=identifier(req.params.id,"question ID");
    const chapter=await existingChapter(store,req.body?.chapterId);
    const updated=await store.update(id,chapter,checkedQuestion(req.body));
    if (!updated) throw new RequestError(404,"Question not found.");
    res.json(updated);
  }));
  router.patch("/questions/:id/publish", respond(getStore, async(store,req,res)=>{
    await requireInitialized(store);
    if (typeof req.body?.published!=="boolean") throw bad("Published must be true or false.");
    const question=await store.publish(identifier(req.params.id,"question ID"),req.body.published);
    if (!question) throw new RequestError(404,"Question not found.");
    res.json(question);
  }));
  router.delete("/questions/:id", respond(getStore, async(store,req,res)=>{
    await requireInitialized(store);
    if (!(await store.remove(identifier(req.params.id,"question ID")))) throw new RequestError(404,"Question not found.");
    res.json({message:"Question deleted."});
  }));
  router.post("/import", respond(getStore, async(store,req,res)=>{
    await requireInitialized(store);
    const chapter=await existingChapter(store,req.body?.chapterId);
    let batch;
    try { batch=validateBulk(req.body?.rows,req.body?.published); } catch(err) { throw bad(err.message); }
    if(batch.errors.length) throw new RequestError(400,"No rows were imported. Correct the listed errors and try again.",{errors:batch.errors});
    const result=await store.import(chapter,batch.questions);
    res.status(201).json({inserted:result.inserted,skipped:result.skipped+batch.duplicateRows,received:req.body.rows.length});
  }));
  router.use((err,_req,res,_next)=>{
    if (err.type==="entity.too.large") return res.status(413).json({message:"Import is too large. Split it into smaller batches."});
    return res.status(400).json({message:"Invalid MCQ request."});
  });
  return router;
}
