import { useEffect, useRef, useState } from "react";
import { Conversation, type Chat } from "../components/Conversation";
import { FullForm, REVIEW } from "../components/FullForm";
import { EMPTY, progress, withRecord, withoutRecord, type Intake } from "../lib/intake";
import type { Assistant } from "../lib/useAssistant";
import { submit } from "../lib/store";
import { SECTIONS, type Question } from "../lib/types";


interface Draft extends Chat {
  useRecord: boolean;
  guided: boolean;
  step: number;
}

const fresh = (): Draft => ({ intake: withRecord(EMPTY), thread: [], trail: [], started: false, record: "unchecked", queue: [], useRecord: true, guided: true, step: 0 });

const sectionOf = (q: Question | undefined) => (q ? SECTIONS.findIndex((s) => s.id === q.section) : REVIEW);

/** Held in memory only, so it survives a visit to the other pages and nothing else. A reload is a first visit. */
let held: Draft | undefined;

const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

export function Request({ assistant }: { assistant: Assistant | null }) {
  const [draft, setDraft] = useState(() => held ?? fresh());
  const [sent, setSent] = useState<string | null>(null);
  const [filled, setFilled] = useState<string[]>([]);
  const [run, setRun] = useState(0);
  const { intake, useRecord, guided, step } = draft;
  const p = progress(intake);
  const timer = useRef(0);
  const sentTitle = useRef<HTMLHeadingElement>(null);

  // The page is replaced when a request is sent, and the pane rebuilt on Start over: don't leave focus nowhere.
  useEffect(() => {
    if (sent) sentTitle.current?.focus();
  }, [sent]);
  useEffect(() => {
    if (run && !sent) document.getElementById("questions")?.focus({ preventScroll: true });
  }, [run, sent]);

  useEffect(() => {
    held = draft;
  }, [draft]);

  const setIntake = (next: Intake) => setDraft((d) => ({ ...d, intake: next }));
  const setStep = (n: number) => setDraft((d) => ({ ...d, step: n }));

  /** An answer given in the pane: fill the form below and turn it to match, without moving the page. */
  function turn(chat: Chat, showing: Question | undefined) {
    const changed = Object.keys(chat.intake.answers).filter((id) => chat.intake.answers[id] !== intake.answers[id] || chat.intake.sources[id] !== intake.sources[id]);
    setFilled(changed);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setFilled([]), 2500);
    setDraft((d) => ({ ...d, ...chat, step: d.guided ? sectionOf(showing) : d.step }));
  }

  function toForm(n: number) {
    setStep(n);
    window.setTimeout(() => {
      go("form");
      document.querySelector<HTMLElement>("#form [data-card] :is(input, select, button)")?.focus({ preventScroll: true });
    }, 30);
  }

  function skipToForm(showing: Question | undefined) {
    setDraft((d) => ({ ...d, guided: false }));
    toForm(showing ? sectionOf(showing) : REVIEW);
  }

  function backToQuestions() {
    setDraft((d) => ({ ...d, guided: true }));
    go("questions");
  }

  /** Back to a first visit: every answer, skip, message and half-typed value goes. */
  function startOver() {
    window.clearTimeout(timer.current);
    setFilled([]);
    // Whether to prefill is a setting, not an answer, so it stays as chosen.
    setDraft((d) => (d.useRecord ? fresh() : { ...fresh(), intake: EMPTY, useRecord: false }));
    setSent(null);
    setRun((n) => n + 1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  if (sent) {
    return (
      <div className="card mt-16">
        <p className="eyebrow">Sent (demo)</p>
        <h1 ref={sentTitle} tabIndex={-1} className="title mt-3">Request {sent} is with HR</h1>
        <p className="text-muted-foreground mt-3 max-w-xl">Nothing left this page. Open the HR view to see what a reviewer gets, and what is still theirs to decide.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <a href="#/hr" className="btn-primary">Open HR review</a>
          <button type="button" className="btn-ghost" onClick={startOver}>Start another</button>
        </div>
      </div>
    );
  }

  return (
    <>
      <section className="pt-5 pb-4">
        <p className="border-border mb-4 border-b pb-3 text-[13px] leading-relaxed">
          I built this to try an idea I call Fill-First Forms. A form shouldn’t ask you for anything it already knows.{" "}
          <a href="#/why" className="link whitespace-nowrap">Why does this exist? <span aria-hidden>→</span></a>
        </p>
        <p className="eyebrow">Concept demo · Family and Medical Leave Act</p>
        <h1 className="mt-2 text-[clamp(28px,4vw,38px)] leading-[1.15] font-semibold tracking-tight">Ask for leave without learning the law first.</h1>
        <p className="text-muted-foreground mt-3 max-w-2xl leading-relaxed">Tell it what’s going on. It fills in what it can, then asks you about the rest one question at a time.</p>
      </section>

      <Conversation
        key={run}
        assistant={assistant}
        chat={draft}
        guided={guided}
        onTurn={turn}
        onGuided={() => setDraft((d) => ({ ...d, guided: true }))}
        onSkipToForm={skipToForm}
        onReview={() => toForm(REVIEW)}
        onStartOver={startOver}
      />
      <label className="text-muted-foreground mt-3 flex min-h-6 items-center gap-2.5 text-[13px]">
        <input type="checkbox" className="accent-primary size-4" checked={useRecord} onChange={(e) => setDraft((d) => ({ ...d, useRecord: e.target.checked, intake: e.target.checked ? withRecord(d.intake) : withoutRecord(d.intake), record: "unchecked", queue: [] }))} />
        Pretend I’m signed in, and prefill from a made-up employee record
      </label>

      <section id="form" className="border-border mt-12 scroll-mt-6 border-t pt-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="title">Or use the form</h2>
            <p className="text-muted-foreground mt-2">Same answers, all in view. {p.answered} of {p.estimate && "about "}{p.total} filled in.</p>
          </div>
          <button type="button" className="link text-sm" onClick={backToQuestions}><span aria-hidden>↑ </span>Back to the questions</button>
        </div>
        <FullForm key={run} intake={intake} filled={filled} onChange={setIntake} step={step} onStep={setStep} onSend={() => { const id = submit(intake.answers); setDraft(fresh()); setRun((n) => n + 1); setSent(id); window.scrollTo({ top: 0 }); }} />
      </section>
    </>
  );
}
