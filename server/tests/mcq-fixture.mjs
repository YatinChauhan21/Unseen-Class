import express from "express";
import { readFileSync } from "node:fs";
import { createMCQAdminRouter, createMCQPublicRouter } from "../src/mcq/routes.js";
import { questionKey, publicQuestion, adminQuestion, groupCatalog, makeSubjectId, makeChapterId, normalize, indiaDate, dailyIds } from "../src/mcq/validation.js";
const starter=JSON.parse(readFileSync(new URL("../src/mcq/starter.json",import.meta.url),"utf8"));

export class MemoryMCQStore {
  constructor(){this.ready=false;this.chapters=[];this.questions=[];this.counter=0;this.writes=[];}
  async initialized(){return this.ready;}
  async initialize(){
    if(this.ready)return {initialized:true,inserted:0};
    for(const s of starter)for(const c of s.chapters){
      const chapter={_id:c.id,subjectId:s.id,subjectName:s.name,subjectKey:normalize(s.name),chapterName:c.name,chapterKey:normalize(c.name),number:c.number};
      this.chapters.push(chapter);
      this.questions.push(...c.questions.map(q=>this.record(chapter,{...q,published:true},q.id)));
    }
    this.ready=true;this.writes.push("initialize");return {initialized:true,inserted:this.questions.length};
  }
  record(c,q,id){return {...q,_id:id||`new-${++this.counter}`,subjectId:c.subjectId,subjectName:c.subjectName,chapterId:c._id,chapterName:c.chapterName,dedupeKey:questionKey(c._id,q.text),updatedAt:new Date().toISOString()};}
  async catalog(admin){
    if(!this.ready)return {managed:false,subjects:[],total:0,starterCount:100};
    const counts=this.chapters.map(c=>({_id:c._id,total:this.questions.filter(q=>q.chapterId===c._id).length,published:this.questions.filter(q=>q.chapterId===c._id&&q.published).length}));
    const subjects=groupCatalog(this.chapters,counts,admin);
    return {managed:true,subjects,total:subjects.reduce((n,s)=>n+s.count,0),published:subjects.reduce((n,s)=>n+s.published,0)};
  }
  async addChapter(subjectName,chapterName,number){
    const key=normalize(subjectName),cKey=normalize(chapterName);
    const duplicate=this.chapters.find(c=>c.subjectKey===key&&c.chapterKey===cKey);if(duplicate)return duplicate;
    const prior=this.chapters.find(c=>c.subjectKey===key);
    const subjectId=prior?.subjectId||makeSubjectId(subjectName);
    const chapter={_id:makeChapterId(subjectId,chapterName),subjectId,subjectName:prior?.subjectName||subjectName,subjectKey:key,chapterName,chapterKey:cKey,number:number??1};
    this.chapters.push(chapter);this.writes.push("chapter");return chapter;
  }
  async chapter(id){return this.chapters.find(c=>c._id===id);}
  async list({chapterId,q,status,page,pageSize}){
    const list=this.questions.filter(row=>(!chapterId||row.chapterId===chapterId)&&(!q||row.text.toLowerCase().includes(q.toLowerCase()))&&(status==="all"||row.published===(status==="published"))).reverse();
    return{total:list.length,page,pageSize,questions:list.slice((page-1)*pageSize,page*pageSize).map(adminQuestion)};
  }
  async create(c,q){const row=this.record(c,q);if(this.questions.some(r=>r.dedupeKey===row.dedupeKey))throw Object.assign(Error("duplicate"),{code:11000});this.questions.push(row);this.writes.push("create");return adminQuestion(row);}
  async update(id,c,q){const i=this.questions.findIndex(r=>r._id===id);if(i<0)return null;const row=this.record(c,q,id);if(this.questions.some(r=>r._id!==id&&r.dedupeKey===row.dedupeKey))throw Object.assign(Error("duplicate"),{code:11000});this.questions[i]=row;this.writes.push("update");return adminQuestion(row);}
  async publish(id,published){const row=this.questions.find(r=>r._id===id);if(!row)return null;row.published=published;this.writes.push("publish");return adminQuestion(row);}
  async publishChapter(chapterId,published){let changed=0;for(const r of this.questions)if(r.chapterId===chapterId&&r.published!==published){r.published=published;changed++;}this.writes.push("chapter publish");return changed;}
  async remove(id){const i=this.questions.findIndex(r=>r._id===id);if(i<0)return false;this.questions.splice(i,1);this.writes.push("remove");return true;}
  async import(chapter,questions){let inserted=0,skipped=0;for(const q of questions){const key=questionKey(chapter._id,q.text);if(this.questions.some(r=>r.dedupeKey===key))skipped++;else{this.questions.push(this.record(chapter,q));inserted++;}}this.writes.push("import");return{inserted,skipped};}
  async sample(subjectId,chapterId,limit){return this.questions.filter(r=>r.published&&r.subjectId===subjectId&&(!chapterId||r.chapterId===chapterId)).reverse().slice(0,limit).map(publicQuestion);}
  async daily(){const date=indiaDate(),ids=dailyIds(this.questions.filter(r=>r.published),date);return{date,questions:ids.map(id=>publicQuestion(this.questions.find(r=>r._id===id)))};}
}
export function createFixtureAPI(store=new MemoryMCQStore(),authenticate){
  const app=express();
  app.use("/api/admin/mcq",createMCQAdminRouter({getStore:async()=>store,...(authenticate?{authenticate}:{})}));
  app.use("/api/public/mcq",createMCQPublicRouter({getStore:async()=>store}));
  return {app,store};
}
