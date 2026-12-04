import { useEffect, useRef, useState } from "react";
import { acknowledge } from "../lib/acknowledge";
import { MAX_MESSAGE, applySuggestions, shareable } from "../lib/assist";
import { EXPLAIN, isHelpRequest } from "../lib/explain";
import { extract } from "../lib/extract";
import { askAssistant, type Assistant } from "../lib/useAssistant";
import { applicable, display, problem } from "../lib/questions";
import { applyDescription, guessedFrom, isSettled, nextQuestion, progress, recordSuggestion, setAnswer, type Intake } from "../lib/intake";
import type { Question } from "../lib/types";
import { isAgreement, readReply, readText } from "../lib/reply";
import { todayIso } from "../lib/dates";
import { AnswerOne, NOT_MINE } from "./Control";
import { RecordPicker } from "./RecordCheck";
import { SourceTag } from "./SourceTag";

export type Entry = { kind: "answer"; id: string } | { kind: "said"; text: string; filled: string[]; asked?: string; reply?: string };

export interface Chat {
  intake: Intake;
  /** What has happened in the pane, oldest first. */
  thread: Entry[];
  /** Questions already put to the person, so Back can return to them. */
  trail: string[];
  /** False on a first visit, until the person says what's going on or asks for the questions. */
  started: boolean;
  /** Checking the imported record is optional: not looked at, ticking answers, or looked over. */
  record: "unchecked" | "pick" | "checked";
  /** Record answers ticked for a change. Once past the picker, they are asked in this order. */
  queue: string[];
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
        <p className="bg-muted order-last max-w-full rounded-2xl rounded-br-md border px-3.5 py-1.5 text-sm break-words">
          <span className="sr-only">Answer: </span>{display(q, intake.answers[q.id])}
        </p>
        <SourceTag source={intake.sources[q.id]} />
        <button type="button" onClick={onEdit} className="link min-h-6 text-[13px]">
          Change<span className="sr-only"> {q.label}</span>
        </button>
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
  assistant,
  chat,
  guided,
  onTurn,
  onGuided,
  onSkipToForm,
  onReview,
  onStartOver,
}: {
  /** Set when a model is configured on the server. */
  assistant: Assistant | null;
  chat: Chat;
  guided: boolean;
  /** Something happened here. `showing` is the question now on screen, if any. */
  onTurn: (next: Chat, showing: Question | undefined) => void;
  onGuided: () => void;
  onSkipToForm: (showing: Question | undefined) => void;
  onReview: () => void;
  onStartOver: () => void;
}) {
  const { intake, thread, trail, started, record, queue } = chat;
  const [editing, setEditing] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [text, setText] = useState("");
  const [waiting, setWaiting] = useState<string | null>(null);
  const [explaining, setExplaining] = useState<string | null>(null);

  const list = applicable(intake.answers);
  const questionFor = (c: Chat, edit: string | null) => {
    const qs = applicable(c.intake.answers);
    return qs.find((q) => q.id === edit) ?? (c.record === "checked" ? qs.find((q) => q.id === c.queue[0]) : undefined) ?? nextQuestion(c.intake);
  };
  const current = questionFor(chat, editing);
  const p = progress(intake);
  const skipped = list.filter((q) => intake.skipped.includes(q.id) && !isSettled(intake, q)).length;
  const canGoBack = trail.some((id) => id !== current?.id && list.some((q) => q.id === id));

  const fromRecord = list.filter((q) => intake.sources[q.id] === "record");
  const picking = guided && !editing && record === "pick" && fromRecord.length > 0;
  // How far through the ticked answers: counted from the ones still waiting.
  const walking = !editing && record === "checked" && current !== undefined && queue[0] === current.id;
  // Nothing is asked until the person has had their say, or asked to be asked.
  const opening = guided && !started && !editing && !picking && !walking;
  const [walkSize, setWalkSize] = useState(queue.length);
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
    if (!el) return;
    // After someone writes, show their words with the reply under them, not the end of what got filled in.
    const said = thread.at(-1)?.kind === "said" && !typed.length && !waiting ? [...el.querySelectorAll("[data-said]")].at(-1) : undefined;
    if (said) el.scrollTop += said.getBoundingClientRect().top - el.getBoundingClientRect().top - 8;
    else el.scrollTop = thread.length || typed.length || waiting ? el.scrollHeight : 0;
  }, [thread, typed.length, collapsed, waiting]);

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
    onTurn(next, questionFor(next, show));
  }

  const logged = (id: string): Entry[] => [...thread.filter((e) => !(e.kind === "answer" && e.id === id)), { kind: "answer", id }];

  const without = (id: string) => queue.filter((x) => x !== id);

  function answer(q: Question, value: string) {
    turn({ ...chat, intake: setAnswer(intake, q.id, value), thread: logged(q.id), trail: [...trail, q.id], queue: without(q.id) }, null);
  }

  function skip(q: Question) {
    const next = isSettled(intake, q) ? intake : { ...intake, skipped: [...intake.skipped.filter((s) => s !== q.id), q.id] };
    turn({ ...chat, intake: next, trail: [...trail, q.id], queue: without(q.id) }, null);
  }

  const begin = () => turn({ ...chat, started: true }, null);
  const checkRecord = () => turn({ ...chat, record: "pick", queue: [] }, null);

  function back() {
    const rest = [...trail];
    let id = rest.pop();
    while (id && (id === current?.id || !list.some((q) => q.id === id))) id = rest.pop();
    if (id) turn({ ...chat, trail: rest }, id);
    else if (walking) turn({ ...chat, record: "pick" }, null);
  }

  // A reply from the model arrives later, so it must land on whatever is true by then.
  const latest = useRef({ chat, editing, turn });
  latest.current = { chat, editing, turn };
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  const said = (base: Chat, entry: Omit<Extract<Entry, { kind: "said" }>, "kind">): Entry[] => [...base.thread.filter((e) => !(e.kind === "answer" && entry.filled.includes(e.id))), { kind: "said", ...entry }];

  /** The built-in reading: pattern rules, all in the page. */
  function byRules(base: Chat, words: string, asking: Question | undefined, note?: string) {
    const result = applyDescription(base.intake, words);
    const kind = acknowledge(words, result.filled.includes("reason") ? result.intake.answers.reason : undefined);
    const outcome = note && `${note} ${result.filled.length ? `I filled in ${result.filled.length} using the built-in rules.` : "The questions still work as usual."}`;
    const rest = outcome ?? (result.filled.length ? undefined : kind && "Answer in the panel below, or say more when you’re ready.");
    const reply = [kind, rest].filter(Boolean).join(" ") || undefined;
    return { ...base, started: true, intake: result.intake, thread: said(base, { text: words, filled: result.filled, asked: asking?.label, reply }) };
  }

  async function byModel(words: string, asking: Question | undefined) {
    setWaiting(words);
    request.current = new AbortController();
    const history = thread.flatMap((e) => (e.kind === "said" && e.reply ? [{ said: e.text, reply: e.reply }] : [])).slice(-4);
    try {
      const out = await askAssistant({ message: words.slice(0, MAX_MESSAGE), current: asking?.id, answers: shareable(intake.answers), history, today: todayIso() }, request.current.signal);
      const now = latest.current;
      const result = applySuggestions(now.chat.intake, out.answers);
      const next: Chat = { ...now.chat, started: true, intake: result.intake, thread: said(now.chat, { text: words, filled: result.filled, reply: out.reply }), queue: now.chat.queue.filter((id) => !result.filled.includes(id)) };
      const suggested = applicable(next.intake.answers).find((q) => q.id === out.next && !isSettled(next.intake, q));
      // Stay put if they were only asking about the question; move on, or where the model points, if it filled something.
      now.turn(next, result.filled.length ? (suggested?.id ?? null) : (now.editing ?? asking?.id ?? null));
    } catch (error) {
      if (request.current.signal.aborted) return;
      const now = latest.current;
      now.turn(byRules(now.chat, words, asking, error instanceof Error ? error.message : "The assistant didn’t answer."), now.editing);
    } finally {
      setWaiting(null);
    }
  }

  function startWalk() {
    const ticked = fromRecord.map((q) => q.id).filter((id) => queue.includes(id));
    setWalkSize(ticked.length);
    turn({ ...chat, record: "checked", queue: ticked }, null);
  }

  /** The box takes either an answer to the question on screen, or a description that may fill several. */
  function send(value: string) {
    const words = value.trim();
    if (!words || waiting) return;
    setText("");
    if (opening && (isAgreement(words) || /^(continue|start|(just )?ask me( questions)?)[.!]*$/i.test(words))) return begin();
    if ((opening || !current) && fromRecord.length && /^(check|change|confirm)( (them|my record|record answers))?[.!]*$/i.test(words)) return checkRecord();
    const asking = guided && !opening && !picking ? current : undefined;
    const help = isHelpRequest(words);
    if (asking && !help) {
      const agreed = intake.sources[asking.id] === "assumed" && isAgreement(words) && !asking.options?.some((o) => o.value === "yes");
      const offered = isAgreement(words) && !asking.options?.some((o) => o.value === "yes") ? recordSuggestion(intake, asking.id) : undefined;
      const direct = agreed ? intake.answers[asking.id] : (offered ?? readReply(asking, words, todayIso()));
      const wrong = problem(asking, direct, intake.answers);
      if (wrong) return turn({ ...chat, thread: said(chat, { text: words, filled: [], reply: wrong }) }, editing);
      if (direct !== undefined) return answer(asking, direct);
      // A name or an email needs no model, and so never leaves the page.
      const plain = Object.keys(extract(words, todayIso())).length === 0 ? readText(asking, words) : undefined;
      if (plain !== undefined) return answer(asking, plain);
    }
    if (assistant) return void byModel(words, asking);
    if (asking && help) return turn({ ...chat, thread: said(chat, { text: words, filled: [], reply: EXPLAIN[asking.id] }) }, editing);
    turn(byRules(chat, words, asking), null);
  }

  function edit(id: string) {
    acted.current = true;
    setEditing(id);
    if (!guided) onGuided();
  }

  // Before the conversation starts there is nothing to scroll, so the pane only takes the room it needs.
  const compact = opening && thread.length === 0 && typed.length === 0 && !waiting;
  const last = thread.at(-1);
  const announcement = waiting ? "Reading that…" : last?.kind === "said" ? (last.reply ?? (last.filled.length ? `Filled in ${last.filled.length} from that.` : "Nothing in that matched a question.")) : "";
  const guess = current && intake.sources[current.id] === "assumed" && !problem(current, intake.answers[current.id], intake.answers);
  const suggested = current && recordSuggestion(intake, current.id);
  const revisiting = current && isSettled(intake, current);

  return (
    <section id="questions" ref={pane} tabIndex={-1} aria-label="Guided questions" className={`bg-card scroll-m-4 flex flex-col overflow-hidden rounded-xl border shadow-md ${collapsed || compact ? "" : "h-[min(40rem,calc(100dvh-2rem))] sm:h-[min(37rem,calc(100dvh-2rem))] min-h-[32rem]"}`}>
      <header className="border-b px-4 py-3 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm">
          <p>
            <strong>{p.answered}</strong> of {p.estimate && "about "}{p.total} questions answered
            {p.toConfirm > 0 && <span className="ml-2 text-amber-800">· {p.toConfirm} to check</span>}
          </p>
          <div className="flex gap-4 text-[13px]">
            <button type="button" className="link" onClick={() => onSkipToForm(current)}>Skip to the form <span aria-hidden>↓</span></button>
            <button type="button" className="text-muted-foreground hover:text-foreground min-h-6 cursor-pointer" onClick={onStartOver}>Start over</button>
            <button type="button" aria-expanded={!collapsed} className="text-muted-foreground hover:text-foreground min-h-6 cursor-pointer" onClick={() => setCollapsed(!collapsed)}>{collapsed ? "Expand" : "Collapse"}</button>
          </div>
        </div>
        <div role="progressbar" aria-label="Questions answered" aria-valuemin={0} aria-valuemax={p.total} aria-valuenow={p.answered} aria-valuetext={`${p.answered} of ${p.estimate ? "about " : ""}${p.total} answered${p.toConfirm ? `, ${p.toConfirm} to check` : ""}`} className="bg-muted mt-2 flex h-1.5 overflow-hidden rounded-full">
          <div className="bg-primary transition-all" style={{ width: `${((p.answered - p.toConfirm) / p.total) * 100}%` }} />
          <div className="bg-amber-600 transition-all" style={{ width: `${(p.toConfirm / p.total) * 100}%` }} />
        </div>
      </header>

      <p role="status" className="sr-only">{announcement}</p>

      {!collapsed && (
        <>
          <div ref={history} data-history hidden={picking} role="region" aria-label="Conversation so far" tabIndex={0} className={`min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5 ${compact ? "sm:pb-10" : ""}`}>
            {opening && thread.length === 0 && !waiting ? (
              <div className="flex flex-col items-start gap-2">
                <h2 className="text-xl leading-snug font-semibold">What’s going on?</h2>
                <p className="text-muted-foreground mb-1 text-sm">Type it below the way you’d tell a coworker, or start with one of these.</p>
                {EXAMPLES.map((ex) => <button key={ex} type="button" className="pill !text-[13px]" onClick={() => send(ex)}>{ex}</button>)}
              </div>
            ) : (
              started && record !== "pick" && fromRecord.length > 0 && (
                <p className="text-muted-foreground text-[13px]">
                  Using {fromRecord.length} answers from your employee record. <button type="button" className="link" onClick={checkRecord}>Check them</button>
                </p>
              )
            )}
            <ol className="space-y-4">
              {thread.map((e, i) => {
                if (e.kind === "answer") {
                  const [q] = pick([e.id]);
                  return q && intake.sources[q.id] !== "record" ? <Answered key={`a-${e.id}`} q={q} intake={intake} onEdit={() => edit(q.id)} /> : null;
                }
                const qs = pick(e.filled.filter((id) => !given.includes(id)));
                return (
                  <li key={`s-${i}`} data-said className="space-y-2">
                    <p className="bg-muted ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md border px-3.5 py-2 text-sm"><span className="sr-only">You said: </span>{e.text}</p>
                    <p className="text-sm whitespace-pre-line">{e.reply ?? (e.filled.length ? `Filled in ${e.filled.length} from that.` : e.asked ? `I couldn’t read that as an answer for “${e.asked}”. Answer in the panel below, or say more about what’s going on.` : "Nothing in that matched a question. Try naming who needs care and when.")}</p>
                    {e.reply && e.filled.length > 0 && <p className="text-muted-foreground text-[13px]">Filled in {e.filled.length}:</p>}
                    {qs.length > 0 && <div className="rounded-xl border px-4"><Rows qs={qs} intake={intake} onEdit={edit} /></div>}
                  </li>
                );
              })}
              {typed.map((q) => <Answered key={`t-${q.id}`} q={q} intake={intake} onEdit={() => edit(q.id)} />)}
              {waiting && (
                <li className="space-y-2" aria-live="polite">
                  <p className="bg-muted ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md border px-3.5 py-2 text-sm"><span className="sr-only">You said: </span>{waiting}</p>
                  <p className="text-muted-foreground text-sm">Reading that…</p>
                </li>
              )}
            </ol>
          </div>

          <div ref={dock} data-dock tabIndex={-1} role="group" aria-labelledby={opening || !guided ? undefined : "dock-title"} aria-label={opening ? "Other ways to start" : !guided ? "Guided questions" : undefined} className={`bg-muted/50 overflow-y-auto border-t px-4 py-4 outline-none sm:px-5 ${picking ? "min-h-0 flex-1" : "max-h-[62%] shrink-0"}`}>
            {!guided ? (
              <p className="text-muted-foreground text-sm">
                Guided questions are off. Use the form below, or type here. <button type="button" className="link" onClick={() => { acted.current = true; onGuided(); }}>Back to guided questions</button>
              </p>
            ) : picking ? (
              <RecordPicker qs={fromRecord} intake={intake} picked={queue} onPick={(ids) => onTurn({ ...chat, queue: ids }, current)} onBack={() => turn({ ...chat, record: "unchecked", queue: [] }, null)} onDone={startWalk} />
            ) : opening ? (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <button type="button" className="btn-ghost" disabled={Boolean(waiting)} onClick={begin}>Just ask me questions</button>
                {fromRecord.length > 0 && (
                  <p className="text-muted-foreground text-[13px]">
                    I filled in {fromRecord.length} answers from your employee record. <button type="button" className="link" disabled={Boolean(waiting)} onClick={checkRecord}>Check them</button>
                  </p>
                )}
              </div>
            ) : current ? (
              <>
                <p className="eyebrow">{walking ? `Your record · change ${walkSize - queue.length + 1} of ${walkSize}` : `Question ${list.indexOf(current) + 1} of ${p.estimate ? "about " : ""}${p.total}`}</p>
                <h2 id="dock-title" className="mt-1.5 text-xl leading-snug font-semibold">{current.ask}</h2>
                {current.help && <p className="text-muted-foreground mt-1 text-sm">{current.help}</p>}
                <button type="button" className="link mt-1.5 text-[13px]" aria-expanded={explaining === current.id} aria-controls="explanation" onClick={() => setExplaining(explaining === current.id ? null : current.id)}>
                  What does this mean?
                </button>
                <p id="explanation" aria-live="polite" className={explaining === current.id ? "bg-card mt-2 rounded-lg border px-3 py-2 text-sm" : "sr-only"}>{explaining === current.id ? EXPLAIN[current.id] : ""}</p>
                {guess && (
                  <p className="mt-2.5 flex flex-wrap items-center gap-2 text-sm">
                    <SourceTag source="assumed" />
                    <span>{guessedFrom(intake, current.id) ? `Taken from ${guessedFrom(intake, current.id)}:` : "We read"} <strong>{display(current, intake.answers[current.id])}</strong>.</span>
                    <button type="button" className="btn-primary !h-8" onClick={() => answer(current, intake.answers[current.id])}>Yes, that’s right</button>
                  </p>
                )}
                {suggested && (
                  <p className="mt-2.5 flex flex-wrap items-center gap-2 text-sm">
                    <span>Your record suggests <strong>{display(current, suggested)}</strong>.</span>
                    <button type="button" className="btn-primary !h-8" onClick={() => answer(current, suggested)}>Yes, that’s right</button>
                  </p>
                )}
                <div className="mt-3" role="group" aria-labelledby="dock-title">
                  <AnswerOne key={current.id} question={current} answers={intake.answers} onAnswer={(v) => answer(current, v)} />
                </div>
                <div className="text-muted-foreground mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px]">
                  <button type="button" className="btn-ghost !h-8" disabled={!canGoBack && !walking} onClick={back}><span><span aria-hidden>← </span>Back</span></button>
                  <button type="button" className="link" onClick={() => skip(current)}>{walking ? "Keep as it is" : revisiting ? "Continue without changing" : "Skip for now"}</button>
                  <button type="button" className="link" onClick={() => onSkipToForm(current)}>I’d rather fill in the form</button>
                  {current.cite && <span className="ml-auto">Why we ask: 29 CFR {current.cite}</span>}
                </div>
              </>
            ) : (
              <>
                <h2 id="dock-title" className="text-xl font-semibold">{skipped ? `That’s the end. You skipped ${skipped}.` : "That’s every question."}</h2>
                <p className="text-muted-foreground mt-1 text-sm">Check what you told us and what happens next.</p>
                {record === "unchecked" && fromRecord.length > 0 && (
                  <p className="mt-2 text-sm">I also used {fromRecord.length} answers from your employee record. Checking them is optional.</p>
                )}
                <div className="mt-3 flex flex-wrap gap-3">
                  <button type="button" className="btn-ghost" disabled={!canGoBack} onClick={back}><span><span aria-hidden>← </span>Back</span></button>
                  <button type="button" className="btn-primary" onClick={onReview}><span>Review and send <span aria-hidden>↓</span></span></button>
                  {record === "unchecked" && fromRecord.length > 0 && <button type="button" className="btn-ghost" onClick={checkRecord}>Check record answers</button>}
                  {skipped > 0 && <button type="button" className="btn-ghost" onClick={() => turn({ ...chat, intake: { ...intake, skipped: [] } }, null)}>Go back to skipped</button>}
                </div>
              </>
            )}
          </div>

          <form hidden={picking} className="flex items-end gap-2 border-t p-3 sm:px-5 [&[hidden]]:hidden" onSubmit={(e) => { e.preventDefault(); send(text); }}>
            <textarea
              {...NOT_MINE}
              aria-label="Type your answer, or say what’s going on"
              aria-describedby={assistant && !picking ? "ai-note" : undefined}
              rows={2}
              className="input min-w-0 flex-1 resize-none"
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(text); } }}
              maxLength={MAX_MESSAGE}
              placeholder={opening ? "Describe it in your own words" : assistant ? "Answer, describe it, or ask a question" : guided && current ? "Type an answer, or describe it" : "Describe it in your own words"}
            />
            <button type="submit" className="btn-primary" disabled={!text.trim() || Boolean(waiting)}>Send</button>
          </form>
          {assistant && !picking && (
            <p id="ai-note" className="text-muted-foreground px-4 pb-3 text-xs sm:px-5">
              AI is on. Your leave answers and any message it needs to read go to {assistant.provider}. Your name and contact details stay here. Leave out diagnoses.
            </p>
          )}
        </>
      )}
    </section>
  );
}
