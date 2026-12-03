import { display } from "../lib/questions";
import type { Intake } from "../lib/intake";
import type { Question } from "../lib/types";

/** The first thing the pane says when answers were imported: carry on, or look them over. */
export function RecordOffer({ count, onContinue, onCheck }: { count: number; onContinue: () => void; onCheck: () => void }) {
  return (
    <>
      <h2 className="text-xl leading-snug font-semibold">I’ve imported {count} answers from your employee record.</h2>
      <p className="text-muted-foreground mt-1 text-sm">Would you like to continue, or check them first?</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <button type="button" className="btn-primary" onClick={onContinue}>Continue</button>
        <button type="button" className="btn-ghost" onClick={onCheck}>Check them first</button>
      </div>
    </>
  );
}

/** Tick whatever is wrong; each ticked answer is then asked again, one at a time. */
export function RecordPicker({ qs, intake, picked, onPick, onBack, onDone }: { qs: Question[]; intake: Intake; picked: string[]; onPick: (ids: string[]) => void; onBack: () => void; onDone: () => void }) {
  return (
    <fieldset>
      <legend className="text-xl leading-snug font-semibold">Tick anything you want to change.</legend>
      <p className="text-muted-foreground mt-1 text-sm">I’ll ask about each ticked answer, one at a time. The rest stay as they are.</p>
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {qs.map((q) => (
          <label key={q.id} className="bg-card has-checked:border-primary flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-2.5">
            <input type="checkbox" className="accent-primary mt-0.5 size-4 shrink-0" checked={picked.includes(q.id)} onChange={(e) => onPick(e.target.checked ? [...picked, q.id] : picked.filter((id) => id !== q.id))} />
            <span className="min-w-0 text-sm">
              <span className="text-muted-foreground block text-[13px]">{q.label}</span>
              <span className="block font-medium break-words">{display(q, intake.answers[q.id])}</span>
            </span>
          </label>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-3">
        <button type="button" className="btn-ghost" onClick={onBack}>← Back</button>
        <button type="button" className="btn-primary" onClick={onDone}>{picked.length ? `Change ${picked.length} selected` : "They’re all correct"}</button>
      </div>
    </fieldset>
  );
}
