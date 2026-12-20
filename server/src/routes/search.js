import { Router } from "express";
import Subject from "../models/Subject.js";
import Chapter from "../models/Chapter.js";
import Resource from "../models/Resource.js";

const resourceTypes = ["Notes", "Important Questions", "MCQ", "PYQ", "Formula Sheet", "Other"];
const escapeRegex = value => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const id = value => String(value);
const termsMatch = (terms, ...fields) => terms.every(term => fields.some(field => String(field ?? "").toLowerCase().includes(term)));

export function createSearchRouter({ subjects = Subject, chapters = Chapter, resources = Resource } = {}) {
  const router = Router();
  router.get("/", async (req, res, next) => {
    try {
      const query = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 100) : "";
      const type = typeof req.query.type === "string" ? req.query.type : "";
      if (type && !resourceTypes.includes(type)) return res.status(400).json({ message: "Unknown resource type." });
      if (query.length < 2 && !type) return res.json({ subjects: [], chapters: [], resources: [], hasMore: false });
      const terms = query.toLowerCase().split(/\s+/).filter(Boolean).slice(0, 8);
      const [subjectList, chapterList] = await Promise.all([
        subjects.find().select("_id name slug description icon order").sort({ order: 1, name: 1 }).lean(),
        chapters.find().select("_id subject name description order").sort({ order: 1, name: 1 }).lean()
      ]);
      const subjectMap = new Map(subjectList.map(s => [id(s._id), s]));
      const chapterMap = new Map(chapterList.map(c => [id(c._id), c]));
      const matchingSubjects = terms.length && !type ? subjectList.filter(s => termsMatch(terms, s.name, s.description, s.slug)).slice(0, 8) : [];
      const matchingChapters = terms.length && !type ? chapterList.filter(c => termsMatch(terms, c.name, c.description, subjectMap.get(id(c.subject))?.name)).slice(0, 12) : [];
      const filter = { published: true };
      if (type) filter.type = type;
      if (terms.length) filter.$and = terms.map(term => {
        const regex = new RegExp(escapeRegex(term), "i");
        const matchingSubjectIds = subjectList.filter(s => termsMatch([term], s.name, s.description, s.slug)).map(s => s._id);
        const matchingChapterIds = chapterList.filter(c => termsMatch([term], c.name, c.description)).map(c => c._id);
        return { $or: [
          { title: regex }, { description: regex }, { type: regex },
          { subject: { $in: matchingSubjectIds } }, { chapter: { $in: matchingChapterIds } }
        ] };
      });
      // Search is an additive, read-only endpoint. Drafts and orphaned records
      // are not linked; the existing collections and download endpoint stay intact.
      const rows = await resources.find(filter).select("_id subject chapter scope title description type fileUrl youtubeUrl").sort({ createdAt: -1 }).limit(61).lean();
      const results = rows.flatMap(row => {
        const subject = subjectMap.get(id(row.subject));
        const chapter = chapterMap.get(id(row.chapter));
        if (!subject || (!row.fileUrl && !row.youtubeUrl)) return [];
        let path;
        if (chapter && id(chapter.subject) === id(subject._id)) path = `/chapter/${chapter._id}?resource=${row._id}`;
        else if (row.scope === "subject" && row.type === "PYQ" && row.fileUrl) path = `/pyqs/${subject.slug}?resource=${row._id}`;
        else return [];
        return [{ _id: row._id, title: row.title, type: row.type, description: row.description, subject: subject.name, chapter: chapter?.name, path }];
      });
      res.json({
        subjects: matchingSubjects.map(s => ({ _id: s._id, name: s.name, description: s.description, path: `/subject/${s.slug}` })),
        chapters: matchingChapters.filter(c => subjectMap.has(id(c.subject))).map(c => ({ _id: c._id, name: c.name, subject: subjectMap.get(id(c.subject)).name, path: `/chapter/${c._id}` })),
        resources: results.slice(0, 40),
        hasMore: rows.length >= 61 || results.length > 40
      });
    } catch (error) { next(error); }
  });
  return router;
}

export default createSearchRouter();
