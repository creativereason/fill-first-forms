import { useEffect, useRef, useState } from "react";
import { applicable, display } from "../lib/questions";
import { applyDescription, isSettled, nextQuestion, progress, setAnswer, type Intake } from "../lib/intake";
import type { Question } from "../lib/types";
import { isAgreement, readReply, readText } from "../lib/reply";
import { todayIso } from "../lib/dates";
import { AnswerOne } from "./Control";
import { SourceTag } from "./SourceTag";

export type Entry = { kind: "answer"; id: string } | { kind: "said"; text: string; filled: string[]; asked?: string };

export interface Chat {
  intake: Intake;
  /** What has happened in the pane, oldest first. */
  thread: Entry[];
  /** Questions already put to the person, so Back can return to them. */
  trail: string[];
}

const EXAMPLES = [
  "My mom is having surgery on January 12 and I need about 4 weeks off. It’s scheduled.",
  "My migraines flare up and I need a few days a month",
  "We’re expecting a baby in 3 months and I want time to bond",
];

function Answered({ q, intake, onEdit }: { q: Question; intake: Intake; onEdit: () => void }) {
  return (
    <li className="space-y-1.5">
      <p className="text-muted-foreground text-sm">{q.ask}</p>
      <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1.5">
        <SourceTag source={intake.sources[q.id]} />
        <button type="button" onClick={onEdit} className="link text-[13px]">
          Change<span className="sr-only"> {q.label}</span>
        </button>
        <p className="bg-muted max-w-full rounded-2xl rounded-br-md border px-3.5 py-1.5 text-sm break-words">{display(q, intake.answers[q.id])}</p>
      </div>
    </li>
  );
}

function Rows({ qs, intake, onEdit }: { qs: Question[]; intake: Intake; onEdit: (id: string) => void }) {
  return (
    <ul className="divide-border divide-y">
      {qs.map((q) => (
        <li key={q.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-[13px]">
          <span className="text-muted-foreground">{q.label}</span>
          <span className="font-medium break-words">{display(q, intake.answers[q.id])}</span>
          <span className="ml-auto flex items-center gap-3">
            <SourceTag source={intake.sources[q.id]} />
            <button type="button" className="link" onClick={() => onEdit(q.id)}>
              Change<span className="sr-only"> {q.label}</span>
            </button>
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * The whole guided flow in one pane of fixed height: history scrolls inside it,
 * the current question stays docked above the box you can type in.
 */
export function Conversation({
  chat,
  guided,
  onTurn,
  onGuided,
  onSkipToForm,
  onReview,
  onStartOver,
}: {
  chat: Chat;
  guided: boolean;
  /** Something happened here. `showing` is the question now on screen, if any. */
  onTurn: (next: Chat, showing: Question | undefined) => void;
  onGuided: () => void;
  onSkipToForm: (showing: Question | undefined) => void;
  onReview: () => void;
  onStartOver: () => void;
}) {
  const { intake, thread, trail } = chat;
  const [editing, setEditing] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [recordOpen, setRecordOpen] = useState(false);
  const [text, setText] = useState("");

  const list = applicable(intake.answers);
  const current = list.find((q) => q.id === editing) ?? nextQuestion(intake);
  const p = progress(intake);
  const skipped = list.filter((q) => intake.skipped.includes(q.id) && !isSettled(intake, q)).length;
  const canGoBack = trail.some((id) => id !== current?.id && list.some((q) => q.id === id));

  const fromRecord = list.filter((q) => intake.sources[q.id] === "record");
  const given = thread.flatMap((e) => (e.kind === "answer" ? [e.id] : []));
  const heard = thread.flatMap((e) => (e.kind === "said" ? e.filled : []));
  const pick = (ids: string[]) => ids.flatMap((id) => list.find((q) => q.id === id && intake.answers[id]) ?? []);
  // Anything typed straight into the form below still shows up in the history.
  const typed = list.filter((q) => intake.sources[q.id] === "you" && !given.includes(q.id) && !heard.includes(q.id));

  const pane = useRef<HTMLElement>(null);
  const history = useRef<HTMLDivElement>(null);
  const dock = useRef<HTMLDivElement>(null);
  const acted = useRef(false);

  useEffect(() => {
    const el = history.current;
    if (el) el.scrollTop = thread.length || typed.length ? el.scrollHeight : 0;
  }, [thread, typed.length, collapsed]);

  useEffect(() => {
    if (dock.current) dock.current.scrollTop = 0;
    if (!acted.current) return;
    acted.current = false;
    // Keep the person in the pane: focus the next question and show the whole pane.
    dock.current?.focus({ preventScroll: true });
    pane.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  });

  function turn(next: Chat, show: string | null) {
    acted.current = true;
    setEditing(show);
    const shown = applicable(next.intake.answers).find((q) => q.id === show) ?? nextQuestion(next.intake);
    onTurn(next, shown);
  }

  const record = (id: string): Entry[] => [...thread.filter((e) => !(e.kind === "answer" && e.id === id)), { kind: "answer", id }];

  function answer(q: Question, value: string) {
    turn({ intake: setAnswer(intake, q.id, value), thread: record(q.id), trail: [...trail, q.id] }, null);
  }

  function skip(q: Question) {
    const next = isSettled(intake, q) ? intake : { ...intake, skipped: [...intake.skipped.filter((s) => s !== q.id), q.id] };
    turn({ intake: next, thread, trail: [...trail, q.id] }, null);
  }

  function back() {
    const rest = [...trail];
    let id = rest.pop();
    while (id && (id === current?.id || !list.some((q) => q.id === id))) id = rest.pop();
    if (id) turn({ intake, thread, trail: rest }, id);
  }

  /** The box takes either an answer to the question on screen, or a description that may fill several. */
  function send(value: string) {
    const words = value.trim();
    if (!words) return;
    setText("");
    const asking = guided ? current : undefined;
    if (asking) {
      const agreed = intake.sources[asking.id] === "assumed" && isAgreement(words) && !asking.options?.some((o) => o.value === "yes");
      const direct = agreed ? intake.answers[asking.id] : readReply(asking, words, todayIso());
      if (direct !== undefined) return answer(asking, direct);
    }
    const result = applyDescription(intake, words);
    const plain = asking && result.filled.length === 0 ? readText(asking, words) : undefined;
    if (asking && plain !== undefined) return answer(asking, plain);
    turn({ intake: result.intake, thread: [...thread, { kind: "said", text: words, filled: result.filled, asked: asking?.label }], trail }, null);
  }

  function edit(id: string) {
    acted.current = true;
    setEditing(id);
    if (!guided) onGuided();
  }

  const guess = current && intake.sources[current.id] === "assumed";
  const revisiting = current && isSettled(intake, current);

  return (
    <section id="questions" ref={pane} aria-label="Guided questions" className={`bg-card scroll-m-4 flex flex-col overflow-hidden rounded-xl border shadow-md ${collapsed ? "" : "h-[min(40rem,calc(100dvh-2rem))] min-h-[32rem]"}`}>
      <header className="border-b px-4 py-3 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm">
          <p>
            <strong>{p.answered}</strong> of {p.estimate && "about "}{p.total} questions answered
            {p.toConfirm > 0 && <span className="ml-2 text-amber-800">· {p.toConfirm} to check</span>}
          </p>
          <div className="flex gap-4 text-[13px]">
            <button type="button" className="link" onClick={() => onSkipToForm(current)}>Skip to the form ↓</button>
            <button type="button" className="text-muted-foreground hover:text-foreground cursor-pointer" onClick={onStartOver}>Start over</button>
            <button type="button" aria-expanded={!collapsed} className="text-muted-foreground hover:text-foreground cursor-pointer" onClick={() => setCollapsed(!collapsed)}>{collapsed ? "Expand" : "Collapse"}</button>
          </div>
        </div>
        <div role="progressbar" aria-label="Questions answered" aria-valuemin={0} aria-valuemax={p.total} aria-valuenow={p.answered} className="bg-muted mt-2 flex h-1.5 overflow-hidden rounded-full">
          <div className="bg-primary transition-all" style={{ width: `${((p.answered - p.toConfirm) / p.total) * 100}%` }} />
          <div className="bg-amber-500 transition-all" style={{ width: `${(p.toConfirm / p.total) * 100}%` }} />
        </div>
      </header>

      {!collapsed && (
        <>
          <div ref={history} data-history className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
            <p className="text-muted-foreground text-sm">Answer one question at a time, or type in the box below: a reply to the question, or what’s going on in your own words. Either way the form underneath fills in.</p>
            {fromRecord.length > 0 && (
              <div className="rounded-xl border border-dashed px-4 py-3">
                <button type="button" aria-expanded={recordOpen} onClick={() => setRecordOpen(!recordOpen)} className="flex w-full cursor-pointer flex-wrap items-center justify-between gap-2 text-left text-sm">
                  <span><strong>{fromRecord.length} already answered</strong> from your employee record</span>
                  <span className="link text-[13px]">{recordOpen ? "Hide" : "Show"}</span>
                </button>
                {recordOpen && <div className="mt-2 border-t"><Rows qs={fromRecord} intake={intake} onEdit={edit} /></div>}
              </div>
            )}
            {thread.length === 0 && (
              <div className="flex flex-col items-start gap-2">
                <p className="text-muted-foreground text-[13px]">For example:</p>
                {EXAMPLES.map((ex) => <button key={ex} type="button" className="pill !text-[13px]" onClick={() => setText(ex)}>{ex}</button>)}
              </div>
            )}
            <ol className="space-y-4">
              {thread.map((e, i) => {
                if (e.kind === "answer") {
                  const [q] = pick([e.id]);
                  return q && intake.sources[q.id] !== "record" ? <Answered key={`a-${e.id}`} q={q} intake={intake} onEdit={() => edit(q.id)} /> : null;
                }
                const qs = pick(e.filled.filter((id) => !given.includes(id)));
                return (
                  <li key={`s-${i}`} className="space-y-2">
                    <p className="bg-muted ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md border px-3.5 py-2 text-sm">{e.text}</p>
                    <p className="text-sm">{e.filled.length ? `Filled in ${e.filled.length} from that.` : e.asked ? `I couldn’t read that as an answer for “${e.asked}”. Answer in the panel below, or say more about what’s going on.` : "Nothing in that matched a question. Try naming who needs care and when."}</p>
                    {qs.length > 0 && <div className="rounded-xl border px-4"><Rows qs={qs} intake={intake} onEdit={edit} /></div>}
                  </li>
                );
              })}
              {typed.map((q) => <Answered key={`t-${q.id}`} q={q} intake={intake} onEdit={() => edit(q.id)} />)}
            </ol>
          </div>

          <div ref={dock} data-dock tabIndex={-1} aria-live="polite" className="bg-muted/50 max-h-[62%] shrink-0 overflow-y-auto border-t px-4 py-4 outline-none sm:px-5">
            {!guided ? (
              <p className="text-muted-foreground text-sm">
                Guided questions are off. Use the form below, or type here. <button type="button" className="link" onClick={() => { acted.current = true; onGuided(); }}>Back to guided questions</button>
              </p>
            ) : current ? (
              <>
                <p className="eyebrow">Question {list.indexOf(current) + 1} of {p.estimate && "about "}{p.total}</p>
                <h2 className="mt-1.5 text-xl leading-snug font-semibold">{current.ask}</h2>
                {current.help && <p className="text-muted-foreground mt-1 text-sm">{current.help}</p>}
                {guess && (
                  <p className="mt-2.5 flex flex-wrap items-center gap-2 text-sm">
                    <SourceTag source="assumed" />
                    <span>We read <strong>{display(current, intake.answers[current.id])}</strong>.</span>
                    <button type="button" className="btn-primary !h-8" onClick={() => answer(current, intake.answers[current.id])}>Yes, that’s right</button>
                  </p>
                )}
                <div className="mt-3">
                  <AnswerOne key={current.id} question={current} initial={intake.answers[current.id] ?? ""} onAnswer={(v) => answer(current, v)} />
                </div>
                <div className="text-muted-foreground mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px]">
                  <button type="button" className="btn-ghost !h-8" disabled={!canGoBack} onClick={back}>← Back</button>
                  <button type="button" className="link" onClick={() => skip(current)}>{revisiting ? "Continue without changing" : "Skip for now"}</button>
                  <button type="button" className="link" onClick={() => onSkipToForm(current)}>I’d rather fill in the form</button>
                  {current.cite && <span className="ml-auto">Why we ask: 29 CFR {current.cite}</span>}
                </div>
              </>
            ) : (
              <>
                <h2 className="text-xl font-semibold">{skipped ? `That’s the end. You skipped ${skipped}.` : "That’s every question."}</h2>
                <p className="text-muted-foreground mt-1 text-sm">Check what you told us and what happens next.</p>
                <div className="mt-3 flex flex-wrap gap-3">
                  <button type="button" className="btn-ghost" disabled={!canGoBack} onClick={back}>← Back</button>
                  <button type="button" className="btn-primary" onClick={onReview}>Review and send ↓</button>
                  {skipped > 0 && <button type="button" className="btn-ghost" onClick={() => turn({ intake: { ...intake, skipped: [] }, thread, trail }, null)}>Go back to skipped</button>}
                </div>
              </>
            )}
          </div>

          <form className="flex items-end gap-2 border-t p-3 sm:px-5" onSubmit={(e) => { e.preventDefault(); send(text); }}>
            <textarea
              aria-label="Type your answer, or say what’s going on"
              rows={2}
              className="input min-w-0 flex-1 resize-none"
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(text); } }}
              placeholder={guided && current ? "Type an answer, or describe it" : "Describe it in your own words"}
            />
            <button type="submit" className="btn-primary" disabled={!text.trim()}>Send</button>
          </form>
        </>
      )}
    </section>
  );
}
