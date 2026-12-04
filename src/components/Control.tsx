import { useState } from "react";
import { formatPhone } from "../lib/phone";
import { earliest, problem } from "../lib/questions";
import type { Answers, Question } from "../lib/types";

const inputType = { text: "text", email: "email", tel: "tel", number: "number", date: "date" } as const;

/** The few questions a browser or password manager can rightly fill: the person's own details. */
const OWN_DETAILS: Record<string, string> = { fullName: "name", jobTitle: "organization-title", workEmail: "email", personalEmail: "email", phone: "tel" };

/** Asks password managers to stay out. They guess otherwise, and mostly ignore `autocomplete="off"`. */
export const NOT_MINE = { autoComplete: "off", "data-1p-ignore": true, "data-lpignore": "true", "data-bwignore": true, "data-form-type": "other" } as const;

const fillHints = (q: Question) => ({ name: q.id, ...(OWN_DETAILS[q.id] ? { autoComplete: OWN_DETAILS[q.id] } : NOT_MINE) });

/** Formats a phone number as it's typed. Edits in the middle are left alone until the field is left, so the cursor stays put. */
const typedValue = (q: Question, el: HTMLInputElement) => (q.kind === "tel" && el.selectionStart === el.value.length ? formatPhone(el.value) : el.value);

/** A half-typed phone number isn't a mistake yet, so say so only once the field has been left. */
function useProblem(q: Question, value: string, answers: Answers) {
  const [typing, setTyping] = useState(false);
  const wrong = problem(q, value, answers);
  return { wrong, shown: q.kind === "tel" && typing ? undefined : wrong, setTyping };
}

/** One question, answered one at a time. Choices submit on click. */
export function AnswerOne({ question, answers, onAnswer }: { question: Question; answers: Answers; onAnswer: (v: string) => void }) {
  const initial = answers[question.id] ?? "";
  const [draft, setDraft] = useState(initial);
  const { wrong, shown, setTyping } = useProblem(question, draft, answers);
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
    <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); setTyping(false); if (draft.trim() && !wrong) onAnswer(question.kind === "tel" ? formatPhone(draft) : draft.trim()); }}>
      <input {...fillHints(question)} autoFocus={false} aria-label={question.ask} className="input max-w-xs" type={inputType[question.kind]} min={question.kind === "number" ? 0 : earliest(question, answers)} aria-invalid={Boolean(shown)} aria-describedby={shown ? `wrong-${question.id}` : undefined} value={draft} onChange={(e) => { setTyping(true); setDraft(typedValue(question, e.target)); }} onBlur={() => { setTyping(false); if (question.kind === "tel") setDraft(formatPhone(draft)); }} />
      <button type="submit" className="btn-primary" disabled={!draft.trim() || Boolean(wrong)}>
        {initial && draft === initial ? "Keep" : "Save"}
      </button>
      {shown && <p id={`wrong-${question.id}`} role="alert" className="text-destructive w-full text-[13px]">{shown}</p>}
    </form>
  );
}

/** The same question as a form field. */
export function Field({ question, answers, describedBy = [], onChange }: { question: Question; answers: Answers; describedBy?: (string | false | undefined)[]; onChange: (v: string) => void }) {
  const id = `f-${question.id}`;
  const value = answers[question.id] ?? "";
  const { shown, setTyping } = useProblem(question, value, answers);
  return (
    <>
      {question.kind === "choice" ? (
        <select {...fillHints(question)} id={id} aria-describedby={describedBy.filter(Boolean).join(" ") || undefined} className="input" value={value} onChange={(e) => onChange(e.target.value)}>
          <option value="">Choose…</option>
          {question.options!.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      ) : (
        <input {...fillHints(question)} id={id} className="input" type={inputType[question.kind]} min={question.kind === "number" ? 0 : earliest(question, answers)} aria-invalid={Boolean(shown)} aria-describedby={[...describedBy, shown && `wrong-${id}`].filter(Boolean).join(" ") || undefined} value={value} onChange={(e) => { setTyping(true); onChange(typedValue(question, e.target)); }} onBlur={() => { setTyping(false); if (question.kind === "tel" && value) onChange(formatPhone(value)); }} />
      )}
      {shown && <p id={`wrong-${id}`} role="alert" className="text-destructive text-[13px]">{shown}</p>}
    </>
  );
}
