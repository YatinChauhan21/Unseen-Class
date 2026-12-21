import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { SUBJECTS, indexBank, chapterPool } from "./engine";
import MockTests from "./MockTests";
import "./exams.css";

const loadQuestions = {
  "science-1": () => import("./data/science-1.json"),
  "science-2": () => import("./data/science-2.json"),
  geometry: () => import("./data/geometry.json")
};

function SubjectTest({ subject, data, params, setParams }) {
  const bank = useMemo(() => indexBank(data), [data]);
  const number = Number(params.get("chapter"));
  const chapter = data.chapters[number - 1] ? String(number) : "";
  const controls = (
    <div className="ep-controls">
      <label className="ep-field">Subject
        <select name="subject" value={subject.id} onChange={e => setParams({ subject: e.target.value })}>
          {SUBJECTS.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>
      <label className="ep-field">Chapter
        <select name="chapter" value={chapter} onChange={e => {
          const selected = e.target.value;
          setParams(selected ? { subject: subject.id, chapter: selected } : { subject: subject.id });
        }}>
          <option value="">Full syllabus</option>
          {data.chapters.map((item, i) => <option key={item.name} value={i + 1}>{i + 1}. {item.name}</option>)}
        </select>
      </label>
    </div>
  );
  return <MockTests subject={subject} bank={bank} chapter={chapter} pool={chapterPool(bank, chapter)} controls={controls}/>;
}

export default function ExamPrep() {
  const [params, setParams] = useSearchParams();
  const subject = SUBJECTS.find(item => item.id === params.get("subject")) || SUBJECTS[0];
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    setFailed(false);
    loadQuestions[subject.id]()
      .then(module => { if (active) setData(module.default); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [subject.id, retry]);

  return (
    <div className="ep-page">
      <h1 className="ep-heading">Mock Tests</h1>
      {failed ? (
        <div className="ep-empty" role="alert">Could not load this test. <button className="ep-link" onClick={() => setRetry(n => n + 1)}>Retry</button></div>
      ) : data?.id === subject.id ? (
        <SubjectTest key={subject.id} subject={subject} data={data} params={params} setParams={setParams}/>
      ) : <p role="status">Loading questions...</p>}
    </div>
  );
}
