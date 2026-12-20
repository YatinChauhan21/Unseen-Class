const MAX_FILE = 5 * 1024 * 1024;
const MAX_XML = 15 * 1024 * 1024;
const decoder = new TextDecoder("utf-8");

export function parseCSV(text) {
  const rows=[];
  let cells=[], cell="", quoted=false, afterQuote=false, line=1, startLine=1;
  const source=text.replace(/^\uFEFF/,"");
  function finishCell(){cells.push(cell);cell="";afterQuote=false;}
  function finishRow(){finishCell();if(cells.some(value=>value.trim()))rows.push({line:startLine,cells});cells=[];startLine=line+1;}
  for(let i=0;i<source.length;i++){
    const char=source[i];
    if(quoted) {
      if(char==='"') { if(source[i+1]==='"'){cell+='"';i++;} else {quoted=false;afterQuote=true;} }
      else { cell+=char; if(char==="\n")line++; }
      continue;
    }
    if(char==='"' && !cell && !afterQuote){quoted=true;continue;}
    if(char===","){finishCell();continue;}
    if(char==="\r"||char==="\n"){ if(char==="\r"&&source[i+1]==="\n")i++;finishRow();line++;continue; }
    if(afterQuote && char.trim())throw Error(`Unexpected text after a quote on line ${line}.`);
    if(!afterQuote)cell+=char;
  }
  if(quoted)throw Error("The CSV contains an unclosed quotation mark.");
  if(cell||cells.length)finishRow();
  return rows;
}

const headerKey = value=>String(value||"").toLowerCase().replace(/[^a-z0-9]/g,"");
const aliases = [
  ["question","text","questiontext","mcq"],
  ["optiona","a","option1"],
  ["optionb","b","option2"],
  ["optionc","c","option3"],
  ["optiond","d","option4"],
  ["correct","answer","correctanswer","correctoption"],
  ["explanation","reason","solution"]
];
const templateHeaders = ["Question","Option A","Option B","Option C","Option D","Correct","Explanation"];
export const csvTemplate = "\uFEFF"+templateHeaders.join(",")+"\r\n";

export function tableToQuestions(table) {
  if(!table.length)throw Error("The file is empty.");
  const header=table[0].cells.map(headerKey);
  const columns=aliases.map(variants=>header.findIndex(name=>variants.includes(name)));
  const missing=templateHeaders.filter((_,i)=>i<6&&columns[i]<0);
  if(missing.length)throw Error("Missing columns: "+missing.join(", ")+". Download the template for the correct format.");
  const rows=[], errors=[];
  const input=table.slice(1).filter(row=>row.cells.some(value=>String(value||"").trim()));
  if(input.length>500)throw Error("Import at most 500 questions at a time.");
  if(!input.length)throw Error("Add at least one question below the header.");
  for(const {line,cells} of input){
    const read=i=>columns[i]<0?"":String(cells[columns[i]]??"").trim();
    const text=read(0), options=[1,2,3,4].map(read), raw=read(5).toUpperCase(), explanation=read(6);
    const answer=/^[A-D]$/.test(raw)?raw.charCodeAt(0)-65:/^[1-4]$/.test(raw)?Number(raw)-1:-1;
    const normalized=options.map(v=>v.normalize("NFKC").trim().replace(/\s+/g," ").toLowerCase());
    let message;
    if(!text||text.length>600)message="Question must contain 1–600 characters.";
    else if(options.some(v=>!v||v.length>250))message="Provide four options of 1–250 characters.";
    else if(new Set(normalized).size!==4)message="All four options must be different.";
    else if(answer<0)message="Correct answer must be A, B, C, D or 1–4.";
    else if(explanation.length>1000)message="Explanation must be 1000 characters or fewer.";
    if(message)errors.push({line,message}); else rows.push({line,text,options,answer,explanation});
  }
  return {rows,errors,total:input.length};
}

function openZip(buffer){
  const bytes=new Uint8Array(buffer), view=new DataView(buffer);
  let end=-1;
  for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65557);i--){
    if(view.getUint32(i,true)===0x06054b50 && i+22+view.getUint16(i+20,true)===bytes.length){end=i;break;}
  }
  if(end<0)throw Error("The Excel file is not a valid XLSX archive.");
  const entries=view.getUint16(end+10,true), directory=view.getUint32(end+16,true);
  if(view.getUint16(end+4,true)!==0||view.getUint16(end+6,true)!==0||entries>10000||directory>=end)throw Error("Unsupported Excel archive.");
  const index=new Map();let p=directory;
  for(let i=0;i<entries;i++){
    if(p+46>end||view.getUint32(p,true)!==0x02014b50)throw Error("Damaged Excel archive.");
    const flags=view.getUint16(p+8,true),method=view.getUint16(p+10,true),size=view.getUint32(p+20,true),expanded=view.getUint32(p+24,true);
    const n=view.getUint16(p+28,true),extra=view.getUint16(p+30,true),comment=view.getUint16(p+32,true),offset=view.getUint32(p+42,true);
    if(p+46+n+extra+comment>end)throw Error("Damaged Excel directory.");
    const name=decoder.decode(bytes.slice(p+46,p+46+n));
    index.set(name,{flags,method,size,expanded,offset});p+=46+n+extra+comment;
  }
  return async name=>{
    const entry=index.get(name);
    if(!entry)return null;
    const {flags,method,size,expanded,offset}=entry;
    if(flags&1||expanded>MAX_XML||offset+30>bytes.length||view.getUint32(offset,true)!==0x04034b50)throw Error("Unsupported or oversized Excel entry.");
    const from=offset+30+view.getUint16(offset+26,true)+view.getUint16(offset+28,true);
    if(from+size>bytes.length)throw Error("Damaged Excel entry.");
    const data=bytes.slice(from,from+size);
    if(method===0) { if(data.length!==expanded)throw Error("Damaged Excel entry.");return decoder.decode(data); }
    if(method!==8)throw Error("Unsupported Excel compression.");
    if(!globalThis.DecompressionStream)throw Error("This browser cannot read XLSX directly. Save your workbook as CSV and import that instead.");
    const reader=new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();
    let total=0,result="";
    const streamDecoder=new TextDecoder("utf-8");
    try {
      while(true){
        const {done,value}=await reader.read();if(done)break;
        total+=value.byteLength;if(total>MAX_XML||total>expanded)throw Error("Excel entry exceeds the permitted size.");
        result+=streamDecoder.decode(value,{stream:true});
      }
      if(total!==expanded)throw Error("Damaged Excel compression.");
      return result+streamDecoder.decode();
    }finally{await reader.cancel().catch(()=>{});}
  };
}

function xml(text,name){
  if(!text)throw Error("Missing "+name+" in Excel file.");
  if(/<!DOCTYPE|<!ENTITY/i.test(text))throw Error("Unsupported XML declaration.");
  const document=new DOMParser().parseFromString(text,"application/xml");
  if(document.getElementsByTagName("parsererror").length)throw Error("Invalid "+name+" XML.");
  return document;
}
const tags=(node,name)=>Array.from(node.getElementsByTagNameNS("*",name));
const first=(node,name)=>tags(node,name)[0];
const textOf=(node,name)=>tags(node,name).map(e=>e.textContent).join("");
function resolveWorksheet(target){
  const normalized=target.replace(/\\/g,"/");
  if(normalized.includes("://"))throw Error("External worksheets are not supported.");
  const parts=(normalized.startsWith("/")?normalized.slice(1):"xl/"+normalized).split("/");
  const stack=[];
  for(const part of parts){if(part===".."&&stack.length)stack.pop();else if(part!=="."&&part!==".."&&part)stack.push(part);}
  const path=stack.join("/");
  if(!/^xl\/worksheets\/[^/]+\.xml$/.test(path))throw Error("Unsupported worksheet path.");
  return path;
}
function columnNumber(ref){
  const match=/^([A-Z]+)\d+$/i.exec(ref||"");
  if(!match)return null;
  let index=0;for(const char of match[1].toUpperCase())index=index*26+char.charCodeAt(0)-64;
  return index-1;
}
export async function parseXLSX(buffer){
  const read=openZip(buffer);
  const workbook=xml(await read("xl/workbook.xml"),"workbook");
  const relationships=xml(await read("xl/_rels/workbook.xml.rels"),"workbook relationships");
  const sheet=first(workbook,"sheet");
  if(!sheet)throw Error("No worksheet found.");
  const relationId=sheet.getAttribute("r:id")||sheet.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships","id");
  const relationship=tags(relationships,"Relationship").find(item=>item.getAttribute("Id")===relationId);
  if(!relationship||relationship.getAttribute("TargetMode")==="External")throw Error("Cannot locate the first worksheet.");
  const path=resolveWorksheet(relationship.getAttribute("Target")||"");
  const shared=await read("xl/sharedStrings.xml");
  const strings=shared?tags(xml(shared,"shared strings"),"si").map(node=>textOf(node,"t")):[];
  const document=xml(await read(path),"worksheet");
  const table=[];
  for(const row of tags(document,"row")){
    const line=Number(row.getAttribute("r"))||table.length+1;
    const cells=[];
    let next=0;
    for(const cell of tags(row,"c")){
      const col=columnNumber(cell.getAttribute("r"))??next;next=col+1;
      if(col>=100)continue;
      const type=cell.getAttribute("t");
      const raw=first(cell,"v")?.textContent??"";
      if(first(cell,"f"))throw Error(`Formula found on row ${line}. Paste values in Excel before importing.`);
      cells[col]=type==="s"?(strings[Number(raw)]??""):type==="inlineStr"?textOf(cell,"t"):raw;
    }
    if(cells.some(value=>String(value||"").trim()))table.push({line,cells});
    if(table.length>501)throw Error("Import at most 500 questions at a time.");
  }
  return table;
}

export async function readMCQFile(file){
  if(!file || file.size>MAX_FILE)throw Error("Choose a CSV or XLSX file smaller than 5 MB.");
  const extension=file.name.split(".").pop().toLowerCase();
  if(extension==="csv")return tableToQuestions(parseCSV(await file.text()));
  if(extension==="xlsx")return tableToQuestions(await parseXLSX(await file.arrayBuffer()));
  throw Error("Only CSV and XLSX are supported. Save older XLS files as XLSX first.");
}
