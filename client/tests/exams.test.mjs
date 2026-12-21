import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SUBJECTS, indexBank, makePaper, sumMarks, chapterPool, analyseResult, restoreRun, remaining, timeLabel } from "../src/exams/engine.js";

const banks = SUBJECTS.map(subject=>indexBank(JSON.parse(readFileSync(new URL("../src/exams/data/"+subject.id+".json",import.meta.url),"utf8"))));
const [science] = banks;

test("Mock questions and answer keys are consistent",()=>{
  const items=banks.flat();
  assert.equal(items.length,157);
  assert.equal(new Set(items.map(q=>q.id)).size,items.length);
  assert.equal(new Set(items.map(q=>q.text)).size,items.length);
  for (const q of items) {
    assert.ok(q.topic && q.chapter && q.text && q.solution);
    assert.ok(Number.isInteger(q.marks) && q.marks>0 && q.marks<=5);
    if(q.type==="MCQ") {
      assert.equal(new Set(q.options).size,4);
      assert.ok(q.options[q.answer]);
    } else assert.equal(q.options,undefined);
  }
});

test("Source references remain available to editors outside the student test data",()=>{
  const refs=JSON.parse(readFileSync(new URL("../src/exams/data/references.json",import.meta.url),"utf8"));
  banks.forEach((bank,i)=>{
    const {sources,years}=refs[SUBJECTS[i].id];
    assert.equal(Object.keys(sources).length,bank.length);
    for(const q of bank) {
      assert.ok(!("years" in q) && !("refs" in q));
      const source=sources[q.id];
      assert.ok(source.years.length && source.years.every(year=>years.includes(year)));
      for(const [year,number,marks,label] of source.refs||[]) {
        assert.ok(source.years.includes(year) && number && marks>=1 && marks<=5 && label);
      }
    }
  });
});

test("Chapter selections preserve the full set and keep all 27 chapters accessible",()=>{
  let count=0;
  for(const bank of banks) {
    assert.deepEqual(chapterPool(bank,""),bank);
    const chapters = new Set(bank.map(q=>q.number));
    count+=chapters.size;
    for(const n of chapters) {
      const selected=chapterPool(bank,String(n));
      assert.ok(selected.length>0 && selected.every(q=>q.number===n));
    }
  }
  assert.equal(count,27);
});
test("Every chapter and subject supports its advertised formats without duplicates",()=>{
  let seed=75;
  const random=()=>((seed=seed*16807%2147483647)/2147483647);
  for(const bank of banks) {
    for(const number of [0,...new Set(bank.map(q=>q.number))]) {
      const pool=chapterPool(bank,number);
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
