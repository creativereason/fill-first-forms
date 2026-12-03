import { useState } from "react";
import type { Question } from "../lib/types";

const inputType = { text: "text", email: "email", tel: "tel", number: "number", date: "date" } as const;

/** One question, answered one at a time. Choices submit on click. */
export function AnswerOne({ question, initial, onAnswer }: { question: Question; initial: string; onAnswer: (v: string) => void }) {
  const [draft, setDraft] = useState(initial);
  if (question.kind === "choice") {
    return (
      <div className="flex flex-wrap gap-2">
        {question.options!.map((o) => (
          <button key={o.value} type="button" aria-pressed={initial === o.value} onClick={() => onAnswer(o.value)} className={`pill ${initial === o.value ? "pill-on" : ""}`}>
            {o.label}
          </button>
        ))}
      </div>
    );
  }
  return (
    <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (draft.trim()) onAnswer(draft.trim()); }}>
      <input autoFocus={false} aria-label={question.ask} className="input max-w-xs" type={inputType[question.kind]} min={question.kind === "number" ? 0 : undefined} value={draft} onChange={(e) => setDraft(e.target.value)} />
      <button type="submit" className="btn-primary" disabled={!draft.trim()}>
        {initial && draft === initial ? "Keep" : "Save"}
      </button>
    </form>
  );
}

/** The same question as a form field. */
export function Field({ question, value, onChange }: { question: Question; value: string; onChange: (v: string) => void }) {
  const id = `f-${question.id}`;
  return (
    <>
      {question.kind === "choice" ? (
        <select id={id} className="input" value={value} onChange={(e) => onChange(e.target.value)}>
          <option value="">Choose…</option>
          {question.options!.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      ) : (
        <input id={id} className="input" type={inputType[question.kind]} min={question.kind === "number" ? 0 : undefined} value={value} onChange={(e) => onChange(e.target.value)} />
      )}
    </>
  );
}
