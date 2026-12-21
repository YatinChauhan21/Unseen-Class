import test from "node:test";
import assert from "node:assert/strict";
import {once} from "node:events";
import jwt from "jsonwebtoken";
import {paperFixture,samplePDF,testSubjects} from "./paper-fixture.mjs";
import {publicURL,publicAddress,driveLinks} from "../src/papers/pdf.js";

const admin = "/api/admin/practice-papers", student = "/api/public/practice-papers";
const [science,english] = testSubjects;
const bytes = samplePDF("Question paper");
function form(extra={},files={}) {
  const body=new FormData();
  const fields = {subject:science._id,title:"Set 1",published:"true",paperMode:"link",paperUrl:"https://papers.example/paper.pdf",answersMode:"none",...extra};
  for (const [k,v] of Object.entries(fields)) body.append(k,v);
  for (const [k,[name,data]] of Object.entries(files)) body.append(k,new Blob([data],{type:"application/pdf"}),name);
  return body;
}
async function setup(t) {
  const prev=process.env.JWT_SECRET;
  process.env.JWT_SECRET="temporary_test_secret";
  const auth={authorization:"Bearer "+jwt.sign({role:"admin"},process.env.JWT_SECRET)};
  const fx=paperFixture();
  const server=fx.app.listen(0,"127.0.0.1");
  await once(server,"listening");
  t.after(()=>{
    server.close();
    if(prev===undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET=prev;
  });
  const origin="http://127.0.0.1:"+server.address().port;
  const send=(path,body,method=body?"POST":"GET",headers=auth)=>fetch(origin+path,{body,method,headers,redirect:"manual"});
  return {...fx,send};
}

test("Only authenticated admins can publish. Validate subject, input source, PDF magic and public links.",async t=>{
  const {send,rows,assets,reads}=await setup(t);
  assert.equal((await send(admin,form(),"POST",{})).status,401);
  assert.equal((await send(admin,null,"GET",{})).status,401);
  assert.equal(reads.length,0);
  for(const body of [form({subject:"bad"}),form({subject:"a".repeat(24)}),form({title:"   "}),form({paperMode:"none"}),
    form({paperMode:"upload"}),form({paperMode:"upload"},{paper:["x.pdf","<html>"]}),
    form({paperUrl:"http://papers.example/doc.pdf"}),form({paperUrl:"https://papers.example/html"}),
    form({paperUrl:"https://drive.google.com/drive/folders/12345"}),
    form({answersMode:"link",answersUrl:"javascript:alert(1)"})]) {
    assert.equal((await send(admin,body)).status,400);
  }
  assert.equal(rows.size+assets.size,0);
});

test("Draft, publish, subject scope, inline view and real downloads for paper and answers",async t=>{
  const {send,subjects,reads,deleted}=await setup(t);
  const created=await send(admin,form({paperMode:"upload",published:"false"},{paper:["set.pdf",bytes]}));
  assert.equal(created.status,201);
  const item=await created.json();
  const path=student+"/"+item._id, edit=admin+"/"+item._id;
  const browse=async subject=>(await send(student+"/"+subject._id)).json();
  assert.equal((await browse(science)).papers.length,0);
  assert.equal((await send(path+"/paper/show")).status,404);
  assert.equal(reads.length,0);
  const change=(v,fields={})=>send(edit,form({version:v,paperMode:"keep",...fields}),"PUT");
  assert.equal((await change(0)).status,200);
  assert.equal((await change(0)).status,409);
  assert.equal((await send(path+"/answers/show")).status,404);
  const published=await change(1,{answersMode:"link",answersUrl:"https://answers.example/test.pdf"});
  assert.equal(published.status,200);
  assert.equal((await published.json()).paper.url,item.paper.url);
  assert.equal((await browse(english)).papers.length,0);
  const catalog=await browse(science);
  assert.equal(catalog.papers.length,1);
  assert.doesNotMatch(JSON.stringify(catalog),/assetId|uploads.example|answers.example/);
  for (const slot of ["paper","answers"]) for(const action of ["show","download"]){
    const res=await send(path+"/"+slot+"/"+action,null,"GET",{});
    assert.equal(res.status,200);
    assert.match(res.headers.get("content-type"),/^application\/pdf/);
    assert.ok(res.headers.get("content-disposition").startsWith(action==="show"?"inline":"attachment"));
    assert.deepEqual(Buffer.from(await res.arrayBuffer()),slot==="paper"?bytes:samplePDF("Linked answer key"));
  }
  assert.equal((await change(2,{answersMode:"none"})).status,200);
  assert.equal((await send(path+"/answers/download")).status,404);
  subjects.shift();
  assert.equal((await send(path+"/paper/download")).status,404);
  assert.equal((await send(student+"/"+science._id)).status,404);
  assert.equal((await send(edit,null,"DELETE")).status,204);
  assert.deepEqual(deleted,["asset1"]);
});

test("Two PDF uploads roll back together on failure and replacements only remove owned assets",async t=>{
  const {send,rows,assets,deleted}=await setup(t);
  const both=form({paperMode:"upload",answersMode:"upload"},{paper:["test.pdf",bytes],answers:["fail.pdf",bytes]});
  assert.equal((await send(admin,both)).status,502);
  assert.equal(rows.size+assets.size,0);
  const saved=await (await send(admin,form({answersMode:"upload"},{answers:["key.pdf",bytes]}))).json();
  const response=await send(admin+"/"+saved._id,form({version:0,paperMode:"keep",answersMode:"upload"},{answers:["new.pdf",bytes]}),"PUT");
  assert.equal(response.status,200);
  assert.equal(assets.size,1);
  assert.equal(deleted.length,2);
  await send(admin+"/"+saved._id,null,"DELETE");
  assert.equal(assets.size,0);
  assert.equal(deleted.length,3);
});

test("Drive share links target separate preview and download URLs without requesting a private share",async t=>{
  const {send,reads}=await setup(t);
  const url="https://drive.google.com/file/d/abc-123_test/view?usp=sharing&resourcekey=example";
  const saved=await (await send(admin,form({paperUrl:url}))).json();
  const drive=driveLinks(publicURL(url));
  assert.match(drive.show,/abc-123_test\/preview\?resourcekey=example/);
  assert.match(drive.download,/export=download&id=abc-123_test&resourcekey=example/);
  for(const action of ["show","download"]){
    const r=await send(student+"/"+saved._id+"/paper/"+action);
    assert.equal(r.status,302);
    assert.equal(r.headers.get("location"),drive[action]);
  }
  assert.deepEqual(reads,[]);
});

test("File delivery accepts public HTTPS locations and excludes local endpoints",()=>{
  for (const value of ["file:///f.pdf","https://localhost/file","https://a:b@host.test/x",
    "https://127.0.0.1/","https://host.local/a.pdf","https://example.com:8080/a.pdf","https://[::1]/"]){
    assert.equal(publicURL(value),null);
  }
  for(const value of ["127.0.0.1","0.0.0.0","10.0.0.1","169.254.169.254","172.17.0.1","192.168.2.2","198.18.0.2","::1"]){
    assert.equal(publicAddress(value),false);
  }
  assert.equal(publicAddress("1.1.1.1"),true);
});
