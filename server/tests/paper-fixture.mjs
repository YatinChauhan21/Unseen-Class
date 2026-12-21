import express from "express";
import { Readable } from "node:stream";
import { createPaperRouters } from "../src/papers/routes.js";
import { readPDF } from "../src/papers/pdf.js";

export const testSubjects = [
  {_id:"111111111111111111111111",name:"Science 1",slug:"science-1",icon:"S1"},
  {_id:"222222222222222222222222",name:"English",slug:"english",icon:"EN"}
];

// A valid one-page test PDF. No external files or cloud services are used.
export function samplePDF(text) {
  const commands = "BT /F1 20 Tf 40 720 Td ("+text+") Tj ET";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    "<< /Length "+commands.length+" >>\nstream\n"+commands+"\nendstream"
  ];
  let pdf="%PDF-1.4\n", offsets="0000000000 65535 f \n";
  objects.forEach((obj,i)=>{
    offsets+=String(pdf.length).padStart(10,"0")+" 00000 n \n";
    pdf+=(i+1)+" 0 obj\n"+obj+"\nendobj\n";
  });
  return Buffer.from(pdf+"xref\n0 6\n"+offsets+"trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n"+pdf.length+"\n%%EOF\n");
}

export function paperFixture(authenticate) {
  const subjects = structuredClone(testSubjects);
  const rows = new Map(), assets = new Map();
  const deleted = [], reads = [];
  let serial = 0;
  const matches = (row,filter)=>Object.entries(filter).every(([k,v])=>row[k]===v);
  const store = {
    subject:id=>subjects.find(s=>s._id===id),
    list:filter=>[...rows.values()].reverse().filter(row=>matches(row,filter||{})),
    get:filter=>[...rows.values()].find(row=>matches(row,filter)),
    create:values=>{
      const row={...values,_id:String(++serial).padStart(24,"0"),__v:0};
      rows.set(row._id,row);
      return row;
    },
    update:(id,v,values)=>{
      if(rows.get(id)?.__v!==v)return null;
      const row={...values,_id:id,__v:v+1};
      rows.set(id,row);
      return row;
    },
    remove:id=>{const row=rows.get(id);rows.delete(id);return row;}
  };
  const api = createPaperRouters({
    authenticate, getStore:async()=>store,
    upload:async file=>{
      if(file.originalname==="fail.pdf")throw Error("Cloud unavailable");
      const assetId="asset"+(++serial);
      const url="https://uploads.example/"+assetId+".pdf";
      assets.set(url,file.buffer);
      return {assetId,url,name:file.originalname};
    },
    destroy:async id=>{deleted.push(id);assets.delete("https://uploads.example/"+id+".pdf");},
    read: (url,res)=>readPDF(url,res,async()=>{
      reads.push(url);
      const bytes=assets.get(url) || (url.endsWith(".pdf")?samplePDF("Linked answer key"):Buffer.from("<html>Not a PDF</html>"));
      return Readable.from([bytes.subarray(0,3),bytes.subarray(3)]);
    })
  });
  const app=express();
  app.use(express.json());
  app.use("/api/admin/practice-papers",api.admin);
  app.use("/api/public/practice-papers",api.public);
  return {app,subjects,rows,assets,deleted,reads,store};
}
