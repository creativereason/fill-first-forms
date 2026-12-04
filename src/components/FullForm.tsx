import { useEffect, useRef } from "react";
import { applicable, display, problem } from "../lib/questions";
import { confirmAll, isSettled, recordSuggestion, setAnswer, type Intake } from "../lib/intake";
import { SECTIONS } from "../lib/types";
import { Field } from "./Control";
import { Outcome } from "./Outcome";
import { SourceTag } from "./SourceTag";

export const REVIEW = SECTIONS.length;

/** The whole request as a stepped form, over the same answers as the questions above. */
export function FullForm({ intake, filled, onChange, step, onStep, onSend }: { intake: Intake; filled: string[]; onChange: (i: Intake) => void; step: number; onStep: (n: number) => void; onSend: () => void }) {
  const list = applicable(intake.answers);
  const section = SECTIONS[step];
  const fields = section ? list.filter((q) => q.section === section.id) : [];
  const open = list.filter((q) => !intake.answers[q.id]);
  const guesses = list.filter((q) => intake.sources[q.id] === "assumed");
  const clashes = list.flatMap((q) => { const why = problem(q, intake.answers[q.id], intake.answers); return why ? [{ q, why }] : []; });
  const canSend = Boolean(intake.answers.fullName && intake.answers.reason && intake.answers.startDate) && guesses.length === 0 && clashes.length === 0;

  // When someone moves between steps, take their focus to the new step's heading.
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  useEffect(() => {
    if (moved.current) heading.current?.focus();
    moved.current = false;
  }, [step]);
  const goTo = (n: number) => {
    moved.current = true;
    onStep(n);
  };

  return (
    <div className="space-y-5">
      <ol className="flex flex-wrap gap-2">
        {[...SECTIONS.map((s) => s.title), "Review"].map((title, i) => {
          const mine = list.filter((q) => q.section === SECTIONS[i]?.id);
          const done = mine.filter((q) => isSettled(intake, q)).length;
          return (
            <li key={title}>
              <button type="button" aria-current={i === step ? "step" : undefined} onClick={() => goTo(i)} className={`pill !py-1.5 !text-[13px] ${i === step ? "pill-on" : ""}`}>
                {title}
                {i < REVIEW && <span aria-hidden className={`ml-1.5 text-[11px] ${i === step ? "" : "text-muted-foreground"}`}>{mine.length ? `${done}/${mine.length}` : "—"}</span>}
                {i < REVIEW && <span className="sr-only">{mine.length ? `, ${done} of ${mine.length} answered` : ", no questions yet"}</span>}
              </button>
            </li>
          );
        })}
      </ol>

      <div data-card className="card">
        {section ? (
          <>
            <h3 ref={heading} tabIndex={-1} className="text-2xl font-semibold">{section.title}</h3>
            <p className="text-muted-foreground mt-1 text-sm">{section.blurb}</p>
            {fields.length === 0 ? (
              <p className="text-muted-foreground mt-6 text-sm">
                Choose a reason first. <button type="button" className="link" onClick={() => goTo(SECTIONS.findIndex((s) => s.id === "reason"))}>Go to Reason</button>
              </p>
            ) : (
              <div className="mt-6 grid gap-x-5 gap-y-6 sm:grid-cols-2">
                {fields.map((q) => (
                  <div key={q.id} data-filled={filled.includes(q.id) || undefined} className="data-filled:bg-muted data-filled:ring-ring -m-2 flex flex-col gap-1.5 rounded-lg p-2 transition-colors duration-700 data-filled:ring-1">
                    <label htmlFor={`f-${q.id}`} className="text-sm font-semibold">{q.label}</label>
                    {q.help && <p id={`help-${q.id}`} className="text-muted-foreground text-[13px]">{q.help}</p>}
                    <div className="mt-auto space-y-1.5">
                      <Field question={q} answers={intake.answers} describedBy={[q.help && `help-${q.id}`, intake.sources[q.id] && `source-${q.id}`]} onChange={(v) => onChange(setAnswer(intake, q.id, v))} />
                      <div className="flex min-h-6 items-center gap-2">
                        <span id={`source-${q.id}`}><SourceTag source={intake.sources[q.id]} /></span>
                        {recordSuggestion(intake, q.id) && (
                          <button type="button" className="link text-[13px]" onClick={() => onChange(setAnswer(intake, q.id, recordSuggestion(intake, q.id)!))}>
                            Use your record’s suggestion: {display(q, recordSuggestion(intake, q.id)!)}<span className="sr-only"> for {q.label}</span>
                          </button>
                        )}
                        {intake.sources[q.id] === "assumed" && <button type="button" className="link text-[13px]" onClick={() => onChange(setAnswer(intake, q.id, intake.answers[q.id]))}>Confirm<span className="sr-only"> {q.label}</span></button>}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        ) : (
          <>
            <h3 ref={heading} tabIndex={-1} className="text-2xl font-semibold">Review</h3>
            {guesses.length > 0 && (
              <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-5">
                <p className="font-semibold">Check {guesses.length} guess{guesses.length === 1 ? "" : "es"} before sending</p>
                <ul className="mt-2 space-y-1 text-sm">
                  {guesses.map((q) => <li key={q.id}><span className="text-muted-foreground">{q.label}:</span> {display(q, intake.answers[q.id])}</li>)}
                </ul>
                <button type="button" className="btn-primary mt-4" onClick={() => onChange(confirmAll(intake))}>These are all correct</button>
              </div>
            )}
            {clashes.map(({ q, why }) => (
              <p key={q.id} className="text-destructive mt-4 text-sm">
                {q.label}: {why} <button type="button" className="link" onClick={() => goTo(SECTIONS.findIndex((s) => s.id === q.section))}>Fix it</button>
              </p>
            ))}
            {open.length > 0 && (
              <p className="text-muted-foreground mt-4 text-sm">
                {open.length} unanswered: {open.map((q) => q.label).join(", ")}. You can send without them; HR will follow up.
              </p>
            )}
            <div className="mt-6"><Outcome answers={intake.answers} /></div>
            <details className="border-border mt-7 border-t pt-5">
              <summary className="cursor-pointer text-sm font-semibold">All your answers</summary>
              <dl className="mt-4 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
                {list.filter((q) => intake.answers[q.id]).map((q) => (
                  <div key={q.id}><dt className="text-muted-foreground text-[13px]">{q.label}</dt><dd>{display(q, intake.answers[q.id])}</dd></div>
                ))}
              </dl>
            </details>
          </>
        )}

        <div className="border-border mt-8 flex flex-wrap items-center gap-3 border-t pt-5">
          <button type="button" className="btn-ghost" disabled={step === 0} onClick={() => goTo(step - 1)}>Back</button>
          {step < REVIEW ? (
            <button type="button" className="btn-primary" onClick={() => goTo(step + 1)}>Next</button>
          ) : (
            <>
              <button type="button" className="btn-primary" disabled={!canSend} onClick={onSend}>Send to HR (demo)</button>
              {!canSend && <p className="text-muted-foreground text-[13px]">Needs your name, a reason, a start date, no unchecked guesses, and no fields marked wrong.</p>}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
