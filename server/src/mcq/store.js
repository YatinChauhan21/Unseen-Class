import mongoose from "mongoose";
import { readFileSync } from "node:fs";
import { makeSubjectId, makeChapterId, makeQuestionId, normalize, questionKey, groupCatalog, publicQuestion, adminQuestion, indiaDate, dailyIds, literalRegex } from "./validation.js";

const starter = JSON.parse(readFileSync(new URL("./starter.json", import.meta.url), "utf8"));
export const starterCount = starter.reduce((n,s)=>n+s.chapters.reduce((m,c)=>m+c.questions.length,0),0);

export function isolatedDatabaseName(primaryName, configuredName = "unseenclass_mcq") {
  const name = configuredName.trim();
  if (!/^[A-Za-z0-9_-]{1,63}$/.test(name) || ["admin", "local", "config"].includes(name.toLowerCase())) throw new Error("MCQ_DB_NAME must be a non-system MongoDB database name.");
  if (primaryName && name.toLowerCase() === primaryName.toLowerCase()) throw new Error("MCQ_DB_NAME must be different from the existing study-material database.");
  return name;
}

const chapterSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  subjectId: { type: String, required: true },
  subjectName: { type: String, required: true },
  subjectKey: { type: String, required: true },
  chapterName: { type: String, required: true },
  chapterKey: { type: String, required: true },
  number: { type: Number, required: true }
}, { timestamps: true });
chapterSchema.index({ subjectKey: 1, chapterKey: 1 }, { unique: true });

const questionSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  subjectId: { type: String, required: true },
  subjectName: { type: String, required: true },
  chapterId: { type: String, required: true },
  chapterName: { type: String, required: true },
  text: { type: String, required: true, maxlength: 600 },
  options: { type: [String], required: true, validate: options => options.length === 4 },
  answer: { type: Number, required: true, min: 0, max: 3 },
  explanation: { type: String, default: "", maxlength: 1000 },
  published: { type: Boolean, default: false },
  dedupeKey: { type: String, required: true, unique: true }
}, { timestamps: true });
questionSchema.index({ subjectId: 1, chapterId: 1, published: 1 });
questionSchema.index({ chapterId: 1, createdAt: -1 });
const settingsSchema = new mongoose.Schema({ _id: String, initialized: { type: Boolean, default: false } }, { timestamps: true });

class MCQStore {
  constructor(connection) {
    this.chapters = connection.models.PracticeChapter || connection.model("PracticeChapter", chapterSchema, "mcq_chapters");
    this.questions = connection.models.PracticeQuestion || connection.model("PracticeQuestion", questionSchema, "mcq_questions");
    this.settings = connection.models.PracticeSettings || connection.model("PracticeSettings", settingsSchema, "mcq_settings");
    this.cache = new Map();
    this.ready = Promise.all([this.chapters.init(), this.questions.init(), this.settings.init()]);
  }
  async initialized() {
    const setting = await this.settings.findById("manager").lean();
    return setting?.initialized === true;
  }
  invalidate() { this.cache.clear(); }
  async cached(key, loader, ttl = 30000) {
    const entry = this.cache.get(key);
    if (entry && entry.expires > Date.now()) return entry.value;
    const value = await loader();
    if (this.cache.size >= 10) this.cache.clear();
    this.cache.set(key, { expires: Date.now()+ttl, value });
    return value;
  }
  document(chapter, q, id = makeQuestionId()) {
    return {
      _id: id, subjectId: chapter.subjectId, subjectName: chapter.subjectName,
      chapterId: chapter._id, chapterName: chapter.chapterName,
      text:q.text, options:q.options, answer:q.answer, explanation:q.explanation || "",
      published:q.published, dedupeKey:questionKey(chapter._id, q.text)
    };
  }
  async initialize() {
    if (await this.initialized()) return { initialized: true, inserted: 0 };
    const chapterOps = [];
    const questionOps = [];
    for (const subject of starter) for (const chapter of subject.chapters) {
      const meta = { _id:chapter.id, subjectId:subject.id, subjectName:subject.name, subjectKey:normalize(subject.name), chapterName:chapter.name, chapterKey:normalize(chapter.name), number:chapter.number };
      chapterOps.push({ updateOne: { filter:{ _id:chapter.id }, update:{ $setOnInsert:meta }, upsert:true, timestamps:false } });
      for (const q of chapter.questions) {
        const doc = this.document(meta, { ...q, published:true }, q.id);
        questionOps.push({ updateOne: { filter:{ _id:q.id }, update:{ $setOnInsert:{...doc,createdAt:new Date(),updatedAt:new Date()} }, upsert:true, timestamps:false } });
      }
    }
    await this.chapters.bulkWrite(chapterOps, { ordered:false });
    const result = await this.questions.bulkWrite(questionOps, { ordered:false });
    await this.settings.updateOne({ _id:"manager" }, { $set:{ initialized:true } }, { upsert:true });
    this.invalidate();
    return { initialized:true, inserted:result.upsertedCount };
  }
  async catalog(admin = false) {
    const load = async () => {
      if (!(await this.initialized())) return { managed:false, subjects:[], total:0, starterCount };
      const [chapters, counts] = await Promise.all([
        this.chapters.find().lean(),
        this.questions.aggregate([
          ...(admin ? [] : [{ $match:{ published:true } }]),
          { $group:{ _id:"$chapterId", total:{ $sum:1 }, published:{ $sum:{ $cond:["$published",1,0] } } } }
        ])
      ]);
      const subjects = groupCatalog(chapters, counts, admin);
      return { managed:true, subjects, total:subjects.reduce((n,s)=>n+s.count,0), published:subjects.reduce((n,s)=>n+s.published,0) };
    };
    return admin ? load() : this.cached("catalog", load);
  }
  async addChapter(subjectName, chapterName, number) {
    const subjectKey = normalize(subjectName), chapterKey = normalize(chapterName);
    const existing = await this.chapters.findOne({ subjectKey }).lean();
    const subjectId = existing?.subjectId || makeSubjectId(subjectName);
    const chapterId = makeChapterId(subjectId, chapterName);
    const duplicate = await this.chapters.findOne({ subjectKey, chapterKey }).lean();
    if (duplicate) return duplicate;
    const last = await this.chapters.findOne({ subjectId }).sort({ number:-1 }).lean();
    const doc = await this.chapters.create({ _id:chapterId, subjectId, subjectName:existing?.subjectName || subjectName.trim(), subjectKey, chapterName:chapterName.trim(), chapterKey, number:number ?? (last?.number || 0)+1 });
    this.invalidate();
    return doc.toObject();
  }
  async chapter(id) { return this.chapters.findById(id).lean(); }
  async list({ chapterId, q, status, page, pageSize }) {
    const filter = {};
    if (chapterId) filter.chapterId = chapterId;
    if (status === "published") filter.published = true;
    if (status === "draft") filter.published = false;
    if (q) filter.text = literalRegex(q);
    const [total, docs] = await Promise.all([
      this.questions.countDocuments(filter),
      this.questions.find(filter).sort({ createdAt:-1, _id:1 }).skip((page-1)*pageSize).limit(pageSize).lean()
    ]);
    return { total, page, pageSize, questions:docs.map(adminQuestion) };
  }
  async create(chapter, q) {
    const doc = await this.questions.create(this.document(chapter,q));
    this.invalidate();
    return adminQuestion(doc);
  }
  async update(id, chapter, q) {
    const { _id, ...doc } = this.document(chapter,q,id);
    const updated = await this.questions.findByIdAndUpdate(id, {$set:doc}, {new:true,runValidators:true}).lean();
    if (updated) this.invalidate();
    return updated ? adminQuestion(updated) : null;
  }
  async publish(id, published) {
    const updated = await this.questions.findByIdAndUpdate(id,{ $set:{ published } },{ new:true }).lean();
    if (updated) this.invalidate();
    return updated ? adminQuestion(updated) : null;
  }
  async publishChapter(chapterId, published) {
    const result = await this.questions.updateMany({ chapterId, published:!published }, { $set:{ published } });
    this.invalidate();
    return result.modifiedCount;
  }
  async remove(id) {
    const result = await this.questions.deleteOne({ _id:id });
    if (result.deletedCount) this.invalidate();
    return !!result.deletedCount;
  }
  async import(chapter, questions) {
    const now = new Date();
    const operations = questions.map(q => {
      const doc = this.document(chapter,q);
      return { updateOne:{ filter:{ dedupeKey:doc.dedupeKey }, update:{ $setOnInsert:{ ...doc, createdAt:now, updatedAt:now } }, upsert:true, timestamps:false } };
    });
    if (!operations.length) return { inserted:0, skipped:0 };
    const result = await this.questions.bulkWrite(operations,{ ordered:false });
    this.invalidate();
    return { inserted:result.upsertedCount, skipped:questions.length-result.upsertedCount };
  }
  async sample(subjectId, chapterId, limit) {
    const filter = { published:true, subjectId };
    if (chapterId) filter.chapterId = chapterId;
    const docs = await this.questions.aggregate([{ $match:filter },{ $sample:{ size:limit } }]);
    return docs.map(publicQuestion);
  }
  async daily() {
    const date = indiaDate();
    return this.cached("daily:"+date, async () => {
      const rows = await this.questions.find({ published:true }).select("_id subjectId").lean();
      const ids = dailyIds(rows,date);
      const docs = await this.questions.find({ _id:{ $in:ids }, published:true }).lean();
      const map = new Map(docs.map(d=>[d._id,d]));
      return { date, questions:ids.filter(id=>map.has(id)).map(id=>publicQuestion(map.get(id))) };
    });
  }
}

// Sharing the isolated practice connection does not initialize the MCQ bank.
let connectionPromise;
export async function getPracticeConnection() {
  if (!connectionPromise) {
    connectionPromise = (async () => {
      if (mongoose.connection.readyState !== 1) throw new Error("Primary connection is not ready.");
      const dbName = isolatedDatabaseName(mongoose.connection.name, process.env.MCQ_DB_NAME || "unseenclass_mcq");
      // useDb selects a DIFFERENT logical database using the existing connection
      // pool. No MCQ models are registered on the primary study-material DB.
      const separateUri = process.env.MCQ_MONGO_URI?.trim();
      let connection;
      try {
        if (separateUri) {
          connection = mongoose.createConnection(separateUri, { dbName, maxPoolSize:3, serverSelectionTimeoutMS:5000 });
          await connection.asPromise();
        } else connection = mongoose.connection.useDb(dbName, { useCache:true });
        if (connection.name !== dbName || connection === mongoose.connection) throw new Error("MCQ database isolation check failed.");
        return connection;
      } catch (err) {
        if (separateUri && connection) await connection.close().catch(()=>{});
        else if (connection && connection !== mongoose.connection) {
          try { mongoose.connection.removeDb(dbName); } catch {}
        }
        throw err;
      }
    })().catch(error=>{ connectionPromise=undefined; throw error; });
  }
  return connectionPromise;
}

let storePromise;
export async function getMCQStore() {
  if (!storePromise) {
    storePromise = getPracticeConnection().then(async connection => {
      const store = new MCQStore(connection);
      await store.ready;
      return store;
    }).catch(error=>{ storePromise=undefined; throw error; });
  }
  return storePromise;
}
