import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SUBJECTS, indexBank, byFrequency, session, paperIndex, makePaper, sumMarks, filterItems, analyseResult, restoreRun, remaining, timeLabel } from "../src/exams/engine.js";

const banks = SUBJECTS.map(subject=>indexBank(JSON.parse(readFileSync(new URL("../src/exams/data/"+subject.id+".json",import.meta.url),"utf8"))));
const [science,biology,geometry]=banks;
test("Questions, reference metadata and answer keys are internally consistent",()=>{
  const items=banks.flat();
  assert.equal(items.length,157);
  assert.equal(new Set(items.map(q=>q.id)).size,items.length);
  assert.equal(new Set(items.map(q=>q.text)).size,items.length);
  banks.forEach((bank,i)=>{
    for(const q of bank) {
      assert.ok(q.topic && q.chapter && q.text && q.solution);
      assert.ok(q.years.length && q.years.every(y=>SUBJECTS[i].years.includes(y)));
      assert.equal(new Set(q.years).size,q.years.length);
      assert.ok(Number.isInteger(q.marks)&&q.marks>0&&q.marks<=5);
      if(q.type==="MCQ") {
        assert.equal(new Set(q.options).size,4);
        assert.ok(q.options[q.answer]);
      } else assert.equal(q.options,undefined);
      for(const [year,num,marks,label] of q.refs) {
        assert.ok(q.years.includes(year)&&/^Q[1-6]/.test(num)&&marks>=1&&marks<=5&&label);
      }
      if(i) assert.deepEqual(q.years,[...new Set(q.refs.map(r=>r[0]))]);
    }
  });
});
test("Distinct session and question counts match the source indices",()=>{
  assert.equal(session(SUBJECTS[0],2019),"Jul 2019");
  assert.equal(session(SUBJECTS[1],2025),"Jul 2025");
  assert.equal(session(SUBJECTS[2],2025),"Mar 2025");
  assert.deepEqual(banks.map(b=>paperIndex(b).length),[75,194,192]);
  assert.deepEqual(SUBJECTS[1].years.map(year=>paperIndex(biology,{year}).length),[26,28,28,28,28,28,28]);
  assert.deepEqual(SUBJECTS[2].years.map(year=>paperIndex(geometry,{year}).length),[30,27,27,27,27,27,27]);
  assert.equal(paperIndex(science,{year:2026}).length,0);
  assert.ok(filterItems(science,{year:2026}).length>0);
  assert.equal(science.slice().sort(byFrequency)[0].years.length,6);
  assert.equal(paperIndex(biology,{year:2025,boardMarks:3}).length,8);
});
test("Paper marks are filtered independently of suggested practice marks",()=>{
  const matches=filterItems(science,{chapter:7,year:2023,marks:2,type:"Numerical",search:"lens"});
  assert.equal(matches.length,1);
  assert.equal(paperIndex(matches,{year:2023,boardMarks:1}).length,1);
  assert.equal(paperIndex(matches,{year:2023,boardMarks:2}).length,0);
  assert.equal(filterItems(geometry,{year:2021}).length,0);
});
test("Every chapter and subject supports its advertised formats without duplicates",()=>{
  let seed=75;
  const random=()=>((seed=seed*16807%2147483647)/2147483647);
  for(const bank of banks) {
    for(const number of [0,...new Set(bank.map(q=>q.number))]) {
      const pool=filterItems(bank,{chapter:number});
      for(const total of number?[5,10]:[20,40]){
        for(let i=0;i<3;i++){
          const paper=makePaper(pool,total,random);
          assert.equal(sumMarks(paper),total);
          assert.equal(new Set(paper.map(q=>q.id)).size,paper.length);
          assert.deepEqual(new Set(paper.map(q=>q.number)),new Set(pool.map(q=>q.number)));
          if(!number) assert.ok(paper.some(q=>q.options)&&paper.some(q=>!q.options));
        }
      }
    }
  }
  assert.equal(makePaper([science[0]],20),null);
  assert.equal(makePaper([],5),null);
});
test("Written scores stay pending until awarded, skips score zero and invalid grades are rejected",()=>{
  const a=science.find(q=>q.options),b=science[0],c=science[1],paper=[a,b,c];
  const answers={[a.id]:a.answer,[b.id]:"working",[c.id]:"  "};
  const before=analyseResult(paper,answers,{[b.id]:b.marks+1});
  assert.equal(before.earned,1);
  assert.equal(before.attempted,2);
  assert.equal(before.pending,1);
  const after=analyseResult(paper,answers,{[b.id]:2});
  assert.equal(after.earned,3);
  assert.equal(after.pending,0);
  assert.equal(after.chapters[0].earned,3);
  assert.equal(analyseResult(paper,answers,{[b.id]:0}).pending,0);
});
test("A tab reload keeps the deadline, expires old papers and ignores damaged storage",()=>{
  const paper=makePaper(science,20);
  const run={ids:paper.map(q=>q.id),total:20,index:0,submitted:false,end:Date.now()+50000,answers:{},grades:{},flagged:[]};
  const restore=value=>restoreRun(science,"science-1",{getItem:()=>JSON.stringify(value)});
  assert.equal(restore(run).end,run.end);
  assert.equal(restore({...run,end:Date.now()-1}).timedOut,true);
  assert.equal(restore({...run,ids:["missing"]}),null);
  assert.equal(restore({...run,index:-1}),null);
  assert.equal(restoreRun(science,"science-1",{getItem(){throw Error("disabled")}}),null);
  assert.equal(remaining(1400,1000),1);
  assert.equal(timeLabel(4800),"80:00");
});
