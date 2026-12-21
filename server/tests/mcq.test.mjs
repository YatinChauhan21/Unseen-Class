import test from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import { createFixtureAPI } from "./mcq-fixture.mjs";
import { isolatedDatabaseName, starterCount } from "../src/mcq/store.js";
import { parseQuestion, validateBulk, dailyIds, questionKey } from "../src/mcq/validation.js";
import { allQuestions } from "../../client/src/practice/questions.js";

test("Database name guard prevents selecting existing or system databases",()=>{
  assert.equal(isolatedDatabaseName("unseenclass"),"unseenclass_mcq");
  for(const invalid of ["unseenclass","UNSEENCLASS","admin","config","local","bad name",""])assert.throws(()=>isolatedDatabaseName("unseenclass",invalid));
  assert.equal(starterCount,100);
});
test("Validation rejects invalid answers, options and invalid publication flags",()=>{
  const base={text:"What is force measured in?",options:["N","J","W","Pa"],answer:0};
  assert.equal(parseQuestion(base).published,false);
  assert.throws(()=>parseQuestion({...base,answer:4}));
  assert.throws(()=>parseQuestion({...base,options:["N","n","W","Pa"]}));
  assert.throws(()=>parseQuestion({...base,published:"true"}));
  assert.equal(questionKey("c", "  Example  TEXT "),questionKey("c","example text"));
  const batch=validateBulk([{...base,line:2},{...base,line:3},{...base,line:4,answer:-1}],true);
  assert.equal(batch.duplicateRows,1);assert.equal(batch.errors[0].line,4);
});
test("Daily rotation is deterministic, unique and includes both Science subjects",()=>{
  const bank=allQuestions.map(q=>({_id:q.id,subjectId:q.subject}));
  const seen=[];
  for(let i=0;i<20;i++){
    const date=new Date(Date.UTC(2026,11,1+i)).toISOString().slice(0,10);
    const ids=dailyIds(bank,date);assert.equal(ids.length,5);assert.equal(new Set(ids).size,5);
    assert.deepEqual(ids,dailyIds(bank,date));assert.equal(new Set(ids.map(id=>bank.find(q=>q._id===id).subjectId)).size,2);
    seen.push(...ids);
  }
  assert.equal(new Set(seen).size,100);
});
test("Authenticated MCQ API initializes, imports safely, edits and publishes without touching existing data",async()=>{
  const prior=process.env.JWT_SECRET;process.env.JWT_SECRET="isolated-test-secret-not-a-real-credential";
  const { app,store }=createFixtureAPI();
  const server=app.listen(0,"127.0.0.1");await new Promise(resolve=>server.once("listening",resolve));
  const root=`http://127.0.0.1:${server.address().port}/api`;
  const token=jwt.sign({role:"admin"},process.env.JWT_SECRET);
  const req=async(method,path,body,authorized=true)=>{
    const response=await fetch(root+path,{method,headers:{...(authorized?{Authorization:"Bearer "+token}:{}),...(body?{"Content-Type":"application/json"}:{})},...(body?{body:JSON.stringify(body)}:{})});
    return{status:response.status,data:await response.json()};
  };
  const chapter="science-1-ch-1";
  const question={chapterId:chapter,text:"A new practice question",options:["One","Two","Three","Four"],answer:1,explanation:"Example"};
  try{
    assert.equal((await req("GET","/public/mcq/catalog",null,false)).data.managed,false);
    assert.equal((await req("POST","/admin/mcq/initialize",{},false)).status,401);
    assert.equal(store.writes.length,0);
    assert.equal((await req("POST","/admin/mcq/initialize",{})).data.inserted,100);
    assert.equal((await req("POST","/admin/mcq/initialize",{})).data.inserted,0);
    assert.equal((await req("GET","/public/mcq/catalog",null,false)).data.total,100);
    assert.equal((await req("POST","/admin/mcq/questions",{...question,answer:9})).status,400);
    const created=await req("POST","/admin/mcq/questions",question);assert.equal(created.status,201);assert.equal(created.data.published,false);
    assert.equal((await req("GET","/public/mcq/catalog",null,false)).data.total,100);
    assert.equal((await req("POST","/admin/mcq/questions",question)).status,409);
    const id=created.data.id;
    assert.equal((await req("PUT",`/admin/mcq/questions/${id}`,{...question,text:"Edited practice question",published:true})).status,200);
    assert.equal((await req("GET","/public/mcq/catalog",null,false)).data.total,101);
    const quiz=(await req("GET",`/public/mcq/questions?subject=science-1&chapter=${chapter}&limit=10`,null,false)).data.questions;
    assert.ok(quiz.some(q=>q.id===id&&q.text==="Edited practice question"));
    assert.equal((await req("GET",`/public/mcq/questions?subject=science-2&chapter=${chapter}&limit=10`,null,false)).status,400);
    const rows=[{...question,text:"Batch question A",line:2},{...question,text:"Batch question B",line:3,answer:9}];
    assert.equal((await req("POST","/admin/mcq/import",{chapterId:chapter,published:true,rows})).status,400);
    assert.equal(store.questions.length,101);
    rows[1].answer=3;
    const imported=await req("POST","/admin/mcq/import",{chapterId:chapter,published:true,rows:[...rows,rows[0]]});
    assert.deepEqual(imported.data,{inserted:2,skipped:1,received:3});
    const repeated=await req("POST","/admin/mcq/import",{chapterId:chapter,published:true,rows});
    assert.equal(repeated.data.skipped,2);
    assert.equal((await req("PATCH",`/admin/mcq/questions/${id}/publish`,{published:false})).status,200);
    const draft=(await req("GET",`/admin/mcq/questions?chapter=${chapter}&status=draft`)).data;
    assert.equal(draft.total,1);
    assert.equal((await req("POST",`/admin/mcq/chapters/${chapter}/publish`,{published:true})).data.changed,1);
    assert.equal((await req("DELETE",`/admin/mcq/questions/${id}`)).status,200);
    const added=await req("POST","/admin/mcq/chapters",{subjectName:"Geometry",chapterName:"Similarity",number:1});assert.equal(added.status,201);
    const catalog=(await req("GET","/admin/mcq/catalog")).data;assert.ok(catalog.subjects.some(s=>s.name==="Geometry"));
    assert.equal((await req("GET","/public/mcq/daily",null,false)).data.questions.length,5);
  }finally{server.close();if(prior===undefined)delete process.env.JWT_SECRET;else process.env.JWT_SECRET=prior;}
});
