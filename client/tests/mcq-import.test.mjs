import test from "node:test";
import assert from "node:assert/strict";
import { parseCSV, tableToQuestions, csvTemplate } from "../src/admin/mcqImport.js";
test("CSV understands quoted commas, escaped quotes, multiline question and UTF-8 BOM",()=>{
  const source=csvTemplate+'`"What, then? ""Example""\nSecond line"`,A,B,C,D,B,"A valid explanation"\r\n'.replaceAll("`","");
  const result=tableToQuestions(parseCSV(source));
  assert.equal(result.rows.length,1);assert.equal(result.rows[0].text,'What, then? "Example"\nSecond line');assert.equal(result.rows[0].answer,1);
});
test("CSV validates headers, blanks, options, row limits and correct answer",()=>{
  assert.throws(()=>tableToQuestions(parseCSV("Question,Answer\nA,B")));
  const input=csvTemplate+"Check question,A,B,C,D,4,\r\nBad question,a,A,C,D,B,\r\nAnother,A,B,C,D,X,";
  const result=tableToQuestions(parseCSV(input));
  assert.equal(result.rows.length,1);assert.equal(result.rows[0].answer,3);assert.equal(result.errors.length,2);
  assert.throws(()=>parseCSV('"Unclosed'));
  assert.throws(()=>tableToQuestions(parseCSV(csvTemplate+"Question,A,B,C,D,A,\n".repeat(501))));
});
