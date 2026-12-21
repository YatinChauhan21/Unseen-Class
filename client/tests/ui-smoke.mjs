/* Isolated UI smoke test: starts a mock HTTP API and a temporary Chrome
   profile. Never loads server/.env or connects to MongoDB. */
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { createServer } from "node:http";
import { mkdtempSync, readFileSync, existsSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, dirname, extname } from "node:path";
import { fileURLToPath } from "node:url";
import { createFixtureAPI } from "../../server/tests/mcq-fixture.mjs";
import { paperFixture, samplePDF } from "../../server/tests/paper-fixture.mjs";
import { testWorkbook } from "./xlsx-fixture.mjs";

const client = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const temp = mkdtempSync(join(process.env.UI_TEST_TEMP || tmpdir(), "unseenclass-ui-"));
const out = join(temp, "dist");
const paperAPI = paperFixture((req,res,next)=>req.headers.authorization==="Bearer mock-admin"?next():res.sendStatus(401));
const subject = {...paperAPI.subjects[0], description: "Physics and chemistry"};
const questionPath = join(temp,"questions.pdf");
writeFileSync(questionPath,samplePDF("Practice questions"));
const chapter = { _id: "c1", name: "Gravitation", subject, description: "Study gravity and motion" };
const resources = [
  { _id: "r1", title: "Gravitation Revision Notes", type:"Notes", description:"Chapter concepts and formulas", fileUrl:"/uploads/test.pdf" },
  { _id: "r2", title: "Gravitation MCQs", type:"MCQ", description:"Practice questions", fileUrl:"/uploads/test.pdf" }
];
const pyq = { _id:"p1", title:"Science 1 March 2026", type:"PYQ", fileUrl:"/uploads/test.pdf" };
const requests = [];
const {app:mcqAPI,store}=createFixtureAPI(undefined,(req,res,next)=>req.headers.authorization==="Bearer mock-admin"?next():res.status(401).json({message:"Test token required"}));
const csvPath=join(temp,"mcq-test.csv"),excelPath=join(temp,"mcq-test.xlsx");
writeFileSync(csvPath,"Question,Option A,Option B,Option C,Option D,Correct,Explanation\r\nCSV test question one,A,B,C,D,B,Example\r\nCSV test question two,W,X,Y,Z,C,Example");
writeFileSync(excelPath,testWorkbook());
const mime = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".png":"image/png" };
const server = createServer((req, res) => {
  const url = new URL(req.url, "http://localhost");
  if (url.pathname.startsWith("/api/")) {
    requests.push(req.method + " " + url.pathname);
    if (url.pathname.includes("/practice-papers")) return paperAPI.app(req,res);
    if(url.pathname.startsWith("/api/admin/mcq")||url.pathname.startsWith("/api/public/mcq")) return mcqAPI(req,res);
    let data;
    if(url.pathname==="/api/admin/subjects")data=paperAPI.subjects;
    else if(url.pathname==="/api/admin/chapters")data=[chapter];
    else if(url.pathname==="/api/admin/resources")data=[];
    else if(url.pathname==="/api/admin/stats")data={subjects:1,chapters:1,resources:0,downloads:0};
    if (url.pathname === "/api/public/subjects" || url.pathname === "/api/public/pyqs") data = paperAPI.subjects;
    else if (url.pathname === "/api/public/subjects/science-1") data = { subject, chapters:[chapter] };
    else if (url.pathname === "/api/public/chapters/c1") data = { chapter, resources };
    else if (url.pathname === "/api/public/pyqs/science-1") data = { subject, resources:[pyq] };
    else if (url.pathname === "/api/public/search") {
      const type = url.searchParams.get("type");
      data = {
        subjects: [],
        chapters: type ? [] : [{ _id:"c1", name:chapter.name, subject:subject.name, path:"/chapter/c1" }],
        resources: resources.filter(r => !type || r.type === type).map(r => ({ ...r, subject:subject.name, chapter:chapter.name, path:`/chapter/c1?resource=${r._id}` })),
        hasMore: false
      };
    }
    if (data) { res.writeHead(200, {"Content-Type":"application/json"}); return res.end(JSON.stringify(data)); }
    res.writeHead(404); return res.end("{}");
  }
  const candidate = resolve(out, "." + decodeURIComponent(url.pathname));
  const file = candidate.startsWith(out) && existsSync(candidate) && statSync(candidate).isFile() ? candidate : join(out, "index.html");
  res.writeHead(200, { "Content-Type":mime[extname(file)] || "application/octet-stream" }); res.end(readFileSync(file));
});
await new Promise(resolve => server.listen(0,"127.0.0.1", resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
const compiler = spawnSync(process.execPath, [join(client,"node_modules/vite/bin/vite.js"),"build","--outDir",out], {
  cwd:client, env:{...process.env,VITE_API_URL:"/api",VITE_SERVER_URL:origin}, encoding:"utf8", windowsHide:true
});
if (compiler.status !== 0) { server.close(); throw Error(compiler.stderr || compiler.stdout); }
const chrome = process.env.CHROME_PATH || "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const profile = join(temp,"profile");
const browser = spawn(chrome, ["--headless=new","--no-sandbox","--disable-gpu","--disable-extensions","--no-first-run","--no-default-browser-check","--remote-debugging-port=0",`--user-data-dir=${profile}`,"about:blank"], {windowsHide:true,stdio:"ignore"});
const sleep = ms => new Promise(resolve => setTimeout(resolve,ms));
async function waitFor(fn, description, timeout = 15000) {
  const deadline = Date.now() + timeout;
  while(Date.now() < deadline) {
    try { const result = await fn(); if(result) return result; } catch {}
    await sleep(100);
  }
  throw Error("Timed out: " + description);
}
let ws;
try {
  const portFile = join(profile,"DevToolsActivePort");
  await waitFor(() => existsSync(portFile), "Chrome startup");
  const port = readFileSync(portFile,"utf8").split(/\r?\n/)[0];
  const target = await waitFor(async () => (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(page => page.type === "page"), "Chrome page");
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve,reject) => { ws.addEventListener("open",resolve,{once:true}); ws.addEventListener("error",reject,{once:true}); });
  let number = 0;
  const handlers = new Map();
  const errors = [];
  ws.addEventListener("message", event => {
    const msg = JSON.parse(event.data);
    if(msg.id) {
      const handler = handlers.get(msg.id); handlers.delete(msg.id);
      if(handler) msg.error ? handler.reject(Error(msg.error.message)) : handler.resolve(msg.result);
    } else if(msg.method === "Runtime.exceptionThrown") errors.push(msg.params.exceptionDetails.text);
  });
  function send(method,params={}) {
    const id=++number;
    return new Promise((resolve,reject) => { handlers.set(id,{resolve,reject}); ws.send(JSON.stringify({id,method,params})); });
  }
  const evaluate = async expression => {
    const response = await send("Runtime.evaluate",{expression,returnByValue:true,awaitPromise:true});
    if(response.exceptionDetails) throw Error(response.exceptionDetails.text);
    return response.result.value;
  };
  const until = selector => waitFor(() => evaluate(`!!document.querySelector(${JSON.stringify(selector)})`),selector);
  const click = async selector => { await until(selector); await evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`); };
  async function textIs(text) { await waitFor(() => evaluate(`document.body.innerText.includes(${JSON.stringify(text)})`),text); }
  async function navigate(path) { await send("Page.navigate",{url:origin+path}); await sleep(150); }
  async function viewport(width,height,mobile) { await send("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor:1,mobile,screenWidth:width,screenHeight:height}); await sleep(100); }
  async function fit(label) {
    const size = await evaluate("({width:innerWidth,scroll:document.documentElement.scrollWidth})");
    assert.ok(size.scroll <= size.width+1, `${label}: page overflow ${JSON.stringify(size)}`);
  }
  async function screen(name) { const result = await send("Page.captureScreenshot",{format:"png",captureBeyondViewport:false}); writeFileSync(join(temp,name+".png"),Buffer.from(result.data,"base64")); }
  await send("Page.enable"); await send("Runtime.enable");
  await viewport(1440,900,false); await navigate("/"); await textIs("Science 1"); await fit("home desktop"); await screen("home-desktop");
  const beforeExam = requests.length;
  console.log("Exam previews: "+temp);
  await click('.prep-entrance a[href="/pyq-analyser"]'); await textIs("Topic frequency");
  await fit("analysis desktop"); await screen("exam-analysis");
  await fill('.ep-controls [name="subject"]',"science-2"); await textIs("194 question groups");
  await fill('.ep-controls [name="year"]',"2025"); await textIs("Jul 2025 selection");
  await click(".ep-modes button:last-child");await textIs("28 references");
  await fill('.ep-sheet-head [name="boardMarks"]',"3");await textIs("8 references");
  await click(".ep-modes button:first-child");await textIs("Topic appearances");
  await fill('.ep-controls [name="search"]',"connecting links");
  await waitFor(()=>evaluate("document.querySelectorAll('.ep-matrix-toggle').length===1"),"filter topics");
  await click('.ep-matrix-toggle'); await textIs("Jul 2025 · Q2(B)(i)");
  await click('.ep-matrix-detail a'); await textIs("1 practice question");
  await click('.ep-row-actions button'); await textIs("feeds its young");
  await click('.ep-reset'); await textIs("58 practice questions");
  await fill('.ep-controls [name="subject"]',"geometry"); await textIs("39 practice questions");
  await fill('.ep-controls [name="type"]',"Theorem"); await textIs("tangent segments");
  await fit("bank desktop"); await screen("exam-bank");
  for(const width of [1062,990,821,780,550,375,320]) {
    await viewport(width,800,width<800); await fit("bank "+width);
    assert.ok(await evaluate("document.querySelector('.ep-tabs a').getBoundingClientRect().width>0"),"Visible exam tabs");
  }
  await click('.ep-tabs a:first-child'); await textIs("Topic frequency"); await fit("analysis narrow");
  await click(".ep-modes button:last-child");await textIs("192 references");await fit("paper index narrow");
  await click(".ep-modes button:first-child");
  await viewport(375,812,true); await screen("exam-analysis-mobile");
  await click('.ep-tabs a:last-child'); await textIs("Choose your paper"); await fit("test mobile");
  await fill('.ep-controls [name="chapter"]',"1"); await textIs("10 marks");
  await click('.ep-formats button:last-child'); await click('.ep-setup .primary-btn'); await textIs("Question 1 of");
  await click('.ep-choices button:first-child'); await click('.ep-inline .ep-link'); await click('.ep-next .primary-btn');
  await fill('.ep-problem textarea',"My working"); await fit("written mobile"); await screen("exam-written");
  await send("Page.reload"); await textIs("Question 2 of");
  await waitFor(()=>evaluate("document.querySelector('.ep-problem textarea')?.value==='My working'"),"recover written input");
  await textIs("1 flagged"); await click('.ep-navigator .primary-btn'); await until('dialog[open]');
  await click('.ep-dialog .practice-secondary'); await click('.ep-navigator .primary-btn'); await click('.ep-dialog .primary-btn');
  await textIs("Check your written answers"); await fill('.ep-grade select',"1"); await textIs("Final score");
  await fit("review mobile"); await screen("exam-review");
  await click('.ep-aside .primary-btn'); await textIs("Choose your paper");
  await fill('.ep-controls [name="chapter"]',""); await textIs("40 marks");
  await viewport(1440,900,false); await click('.ep-formats button:last-child'); await click('.ep-setup .primary-btn');
  await textIs("40 marks · 0 of"); await fit("test desktop"); await screen("exam-running");
  await evaluate("(()=>{const key='unseenclass-exam-run-v1-geometry';const saved=JSON.parse(sessionStorage.getItem(key));saved.end=Date.now()+2000;sessionStorage.setItem(key,JSON.stringify(saved));})()");
  await send("Page.reload"); await textIs("Time’s up"); await textIs("0% · Final score");
  assert.equal(requests.length,beforeExam,"Exam pages must use no database requests");
  console.log("Exam prep passed: paper sessions, cross-links, filters, answers, responsive views, test resume, flags, self-marking and expiry.");
  await navigate("/"); await textIs("Science 1");
  const titleHeight = await evaluate("document.querySelector('.study-title').getBoundingClientRect().height");
  await waitFor(()=>evaluate("document.querySelector('.study-title-text')?.textContent==='Revise faster.'"),"animated headline rotates");
  assert.equal(await evaluate("document.querySelector('.study-title').getBoundingClientRect().height"),titleHeight,"Headline must not shift the page while typing");
  await click(".typing-toggle");
  await textIs("Score better.");
  assert.equal(await evaluate("document.querySelector('.typing-caret')"),null,"Paused headline should not animate");
  await click(".typing-toggle");
  await viewport(375,812,true); await fit("home mobile"); await screen("home-mobile");
  await viewport(320,640,true);
  await waitFor(()=>evaluate("document.querySelector('.study-title-text')?.textContent==='Practise daily.'"),"long headline at narrow viewport");
  await fit("animated headline at 320px");
  await send("Emulation.setEmulatedMedia",{features:[{name:"prefers-reduced-motion",value:"reduce"}]});
  await waitFor(()=>evaluate("!document.querySelector('.typing-toggle') && document.querySelector('.study-title-text')?.textContent==='Score better.'"),"reduced motion static headline");
  await send("Emulation.setEmulatedMedia",{features:[{name:"prefers-reduced-motion",value:"no-preference"}]});
  await viewport(375,812,true);
  await click(".menu-button"); await until(".main-navigation.open");
  assert.ok(await evaluate(`document.querySelector('.main-navigation a[href="/practice-papers"]').getBoundingClientRect().height >= 44`),"Practice Papers must be a visible mobile menu item");
  await screen("mobile-menu");
  await click('.main-navigation a[href="/practice"]');
  await textIs("Choose a chapter"); await fit("practice mobile"); await screen("practice-mobile");
  await evaluate("(()=>{const select=document.querySelector('.practice-chapter-picker select');select.value='science-1-ch-1';select.dispatchEvent(new Event('change',{bubbles:true}));})()");
  await textIs("Science 1 · Gravitation"); await click(".practice-start .primary-btn"); await textIs("Question 1 of 5");
  await screen("quiz-mobile"); await fit("quiz mobile");
  for(let i=0;i<5;i++) {
    await click(".quiz-option"); await until(".quiz-feedback"); await click(".quiz-actions .primary-btn");
    if(i<4) await textIs(`Question ${i+2} of 5`);
  }
  await textIs("Practice complete"); await fit("results mobile"); await screen("result-mobile");
  await click(".result-actions .primary-btn"); await textIs("Recent results");
  await navigate("/daily-challenge"); await textIs("Ready for today's questions?"); await click(".daily-panel .primary-btn");
  for(let i=0;i<5;i++) {
    await click(".quiz-option"); await until(".quiz-feedback"); await click(".quiz-actions .primary-btn");
    if(i<4) await textIs(`Question ${i+2} of 5`);
  }
  await textIs("Daily challenge complete"); await navigate("/daily-challenge"); await textIs("Today's challenge is complete");
  await click(".daily-panel .primary-btn"); await textIs("Answer review");
  await navigate("/search?q=Gravitation"); await textIs("Gravitation Revision Notes"); await fit("search mobile"); await screen("search-mobile");
  await evaluate("[...document.querySelectorAll('.search-panel .filter-chips button')].find(b=>b.textContent==='MCQ').click()");
  await textIs("1 result found."); await click('a.search-result[href*="resource=r2"]'); await until("#resource-r2.resource-highlight");
  await evaluate("[...document.querySelectorAll('.resource-filters .filter-chips button')].find(b=>b.textContent==='Notes').click()");
  await textIs("1 of 2 resources"); assert.equal(await evaluate("document.querySelectorAll('.resource-card').length"),1);
  await navigate("/pyqs/science-1"); await textIs("Science 1 March 2026"); await fit("PYQ mobile");
  await viewport(320,640,true); await navigate("/"); await textIs("MCQ Practice"); await fit("home 320px");
  await navigate("/practice"); await textIs("Choose a chapter"); await fit("practice 320px");
  await viewport(1440,900,false); await fit("practice desktop"); await screen("practice-desktop");
  assert.ok(requests.every(request => request.startsWith("GET ")), "No database-writing requests should happen during Phase 1 UI test");
  async function fill(selector,value){
    await until(selector);
    await evaluate(`(()=>{const el=document.querySelector(${JSON.stringify(selector)});const setter=Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),"value").set;setter.call(el,${JSON.stringify(value)});el.dispatchEvent(new Event(el.tagName==="SELECT"?"change":"input",{bubbles:true}));})()`);
  }
  async function setFile(path,selector='.mcq-editor input[type="file"]'){
    await until(selector);
    const document=await send("DOM.getDocument",{depth:1});
    const node=await send("DOM.querySelector",{nodeId:document.root.nodeId,selector});
    await send("DOM.setFileInputFiles",{nodeId:node.nodeId,files:[path]});
  }
  // Test only against the in-memory store and mock admin token.
  await evaluate("localStorage.setItem('unseen_admin_token','mock-admin')");
  await navigate("/admin");await textIs("Manage MCQs");
  await evaluate("[...document.querySelectorAll('.sidebar button')].find(b=>b.textContent==='Practice Papers').click()");
  await until('.pp-form:not(:disabled)');
  await until('.pp-record, .pp-admin .panel:last-child .muted');
  const english=paperAPI.subjects[1];
  await fill('.pp-form select',english._id);
  await fill('.pp-form [name="title"]',"Revision Set 1");
  await fill('.pp-form [name="description"]',"Reading and writing · 40 marks");
  await setFile(questionPath,'.pp-form [name="paper"]');
  await click('.pp-form [name="published"]');
  await click('.pp-form [type="submit"]');
  await textIs("Draft saved.");await textIs("No answer key");
  await click('.pp-record .pp-btn');await textIs("Edit practice paper");
  await click('.pp-form [name="answersMode"][value="link"]');
  await fill('.pp-form [name="answersUrl"]',"https://pdf.example/answer-key.pdf");
  await click('.pp-form [name="published"]');await fit("paper editor");
  await screen("paper-editor");
  await viewport(375,812,true);await fit("paper editor mobile");
  await evaluate("document.querySelector('.pp-admin').scrollIntoView({block:'start'})");await screen("paper-editor-mobile");
  await click('.pp-form [type="submit"]');await textIs("Paper published.");
  await navigate("/"); await click('.prep-entrance a[href="/practice-papers"]');await textIs("English");
  await fit("paper subjects");await screen("paper-subjects");
  await click('.pp-page a[href="/practice-papers/'+subject._id+'"]');await textIs("No practice papers");
  await click(".pp-page .back");await textIs("English");
  await click('.pp-page a[href="/practice-papers/'+english._id+'"]');
  await textIs("Revision Set 1");await click('.pp-paper');await textIs("Show");await sleep(200);await screen("papers-mobile");
  for (const width of [320,375,768,1161,1440]) {
    await viewport(width,820,width<800);
    await fit("papers "+width);
  }
  await screen("papers-desktop");
  await send("Browser.setDownloadBehavior",{behavior:"allow",downloadPath:temp});
  for(const [slot,label,content] of [["paper","Question paper","Practice questions"],["answers","Answer key","Linked answer key"]]){
    if(slot==="answers") {await viewport(375,812,true);await click('.pp-answers');}
    await click('.pp-tray button:first-of-type');await until("dialog.pp-viewer[open] iframe");
    await waitFor(()=>requests.some(r=>r.endsWith("/"+slot+"/show")),"PDF inline "+slot);
    await fit("preview "+slot);await sleep(350);await screen("preview-"+slot);
    await click('.pp-close');
    await click('.pp-tray button:last-of-type');
    const target=join(temp,"Revision Set 1 - "+label+".pdf");
    await waitFor(()=>existsSync(target),"PDF download "+slot);
    assert.deepEqual(readFileSync(target),samplePDF(content));
  }
  await fill(".pp-list-top input","other");await textIs("No papers match");
  await navigate("/subject/science-1");await until('a[href="/practice-papers/'+subject._id+'"]');
  console.log("Practice Papers passed: draft, publish, upload, linked answers, subject browsing, both previews and downloaded PDF bytes.");
  await viewport(1440,900,false);await navigate("/admin");await textIs("Manage MCQs");
  await evaluate("[...document.querySelectorAll('.sidebar button')].find(b=>b.textContent==='Manage MCQs').click()");
  await textIs("Set up MCQ Manager");await click(".mcq-setup .primary-btn");
  await textIs("100 starter questions imported.");await textIs("5 questions");await fit("MCQ admin desktop");
  await evaluate("document.querySelector('.mcq-manager').scrollIntoView({block:'start'})");await screen("mcq-admin-desktop");
  await evaluate("[...document.querySelectorAll('.mcq-tools button')].find(b=>b.textContent==='Bulk upload').click()");
  await setFile(csvPath);await textIs("2 rows, 2 valid");await screen("mcq-csv-preview");
  await click(".mcq-import-preview .primary-btn");await textIs("2 imported");await textIs("CSV test question two");
  assert.equal(store.questions.filter(q=>q.text.startsWith("CSV test")&&!q.published).length,2);
  await evaluate("[...document.querySelectorAll('.mcq-tools button')].find(b=>b.textContent==='Bulk upload').click()");
  await setFile(excelPath);await textIs("1 row, 1 valid");await textIs("Second is correct.".replace("Second is correct.","Correct: B — Second"));
  await click('.mcq-import-preview input[type="checkbox"]');await click(".mcq-import-preview .primary-btn");
  await textIs("1 imported");await textIs("Excel test question");
  assert.ok(store.questions.some(q=>q.text==="Excel test question"&&q.published&&q.answer===1));
  await click(".mcq-tools .primary-btn");await textIs("Add question");
  await fill(".mcq-editor textarea","Manual test question");
  for(let i=0;i<4;i++)await fill(`.mcq-options-grid label:nth-of-type(${i+1}) input`,["Red","Blue","Green","Yellow"][i]);
  await fill(".mcq-editor select","2");
  await click('.mcq-editor input[type="checkbox"]');await click('.mcq-editor button[type="submit"]');
  await textIs("Question added.");await textIs("Manual test question");
  assert.ok(store.questions.some(q=>q.text==="Manual test question"&&q.published&&q.answer===2));
  await click(".mcq-question-row .mcq-row-actions button:first-child");await textIs("Edit question");
  await fill(".mcq-editor textarea","Updated manual test question");await click('.mcq-editor button[type="submit"]');
  await textIs("Question updated.");await textIs("Updated manual test question");
  await viewport(375,812,true);await evaluate("document.querySelector('.mcq-manager').scrollIntoView({block:'start'})");await fit("MCQ admin mobile");await screen("mcq-admin-mobile");
  await navigate("/practice");await waitFor(()=>evaluate("document.querySelector('.practice-intro-stat strong')?.textContent==='102'"),"102 published practice questions");await fill(".practice-chapter-picker select","science-1-ch-1");
  await textIs("7 available");await click(".practice-start .primary-btn");await textIs("Updated manual test question");await fit("managed quiz mobile");await screen("managed-quiz");
  assert.ok(requests.filter(request=>!request.startsWith("GET ")).every(request=>request.includes("/api/admin/mcq/")||request.includes("/api/admin/practice-papers")),"Only mock admin routes may receive writes");
  assert.deepEqual(errors, []);
  console.log("Browser smoke test passed. All writes stayed in the in-memory stores.");
  console.log("Screenshots: "+temp);
} finally {
  ws?.close();
  browser.kill();
  server.close();
}
