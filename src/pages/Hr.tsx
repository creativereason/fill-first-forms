import { useState } from "react";
import { Outcome, STATUS_TONE } from "../components/Outcome";
import { addDays, pretty, todayIso } from "../lib/dates";
import { REASONS, applicable, display } from "../lib/questions";
import { STATUS_COPY, certificationForm, status } from "../lib/rules";
import { load, reset, save, type LeaveRequest, type Stage } from "../lib/store";

const STAGE_LABEL: Record<Stage, string> = { received: "Received", "notice-sent": "Eligibility notice sent", certified: "Certification complete", designated: "Designation sent" };

/** The one next step a reviewer can take. Bonding leave skips certification. */
function nextStep(r: LeaveRequest): { to: Stage; label: string } | undefined {
  if (r.stage === "received") return { to: "notice-sent", label: "Record eligibility notice (WH-381) sent" };
  if (r.stage === "notice-sent" && certificationForm(r.answers)) return { to: "certified", label: "Record complete certification received" };
  if (r.stage !== "designated") return { to: "designated", label: "Record designation notice (WH-382) sent" };
  return undefined;
}

export function Hr() {
  const [list, setList] = useState(load);
  const [selected, setSelected] = useState(list[0]?.id);
  const r = list.find((x) => x.id === selected) ?? list[0];
  const step = r && nextStep(r);
  const noticeOn = r?.stageDates["notice-sent"];

  function advance(to: Stage) {
    const next = list.map((x) => (x.id === r.id ? { ...x, stage: to, stageDates: { ...x.stageDates, [to]: todayIso() } } : x));
    setList(next);
    save(next);
  }

  return (
    <div className="pt-12">
      <p className="eyebrow">The other side of the request</p>
      <h1 className="title mt-3">HR review</h1>
      <p className="text-muted-foreground mt-3 max-w-2xl">The rules sort and calculate. A reviewer confirms eligibility, sends the notices and designates the leave. Sample people are invented.</p>

      <ul className="mt-8 grid gap-3 sm:grid-cols-3">
        {list.map((x) => (
          <li key={x.id}>
            <button type="button" aria-pressed={x.id === r.id} onClick={() => setSelected(x.id)} className={`h-full w-full cursor-pointer rounded-2xl border p-4 text-left text-sm ${x.id === r.id ? "border-primary bg-muted" : "bg-card hover:bg-muted"}`}>
              <span className="text-muted-foreground text-xs">{x.id}{x.sample ? " · sample" : ""}</span>
              <span className="mt-1 block font-semibold">{x.answers.fullName ?? "Unnamed"}</span>
              <span className="text-muted-foreground block text-[13px]">{REASONS.find((o) => o.value === x.answers.reason)?.label}</span>
              <span className={`mt-2 inline-block rounded-full border px-2 py-0.5 text-[11px] ${STATUS_TONE[status(x.answers)]}`}>{STATUS_COPY[status(x.answers)].title.replace("You look eligible", "Looks eligible")}</span>
              <span className="text-muted-foreground mt-1.5 block text-xs">{STAGE_LABEL[x.stage]}</span>
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className="link mt-3 text-[13px]" onClick={() => { const s = reset(); setList(s); setSelected(s[0].id); }}>Reset sample queue</button>

      {r && (
        <article className="card mt-8">
          <h2 className="text-2xl font-semibold">{r.answers.fullName ?? "Unnamed"} <span className="text-muted-foreground text-sm font-normal">{r.id}</span></h2>
          <p role="status" className="text-muted-foreground mt-1 text-sm">Received {pretty(r.requestedOn)} · {STAGE_LABEL[r.stage]}</p>
          <div className="border-border mt-5 flex flex-wrap items-center gap-3 border-y py-4">
            {step ? <button type="button" className="btn-primary" onClick={() => advance(step.to)}>{step.label}</button> : <p className="text-sm font-semibold text-emerald-700">All notices recorded.</p>}
            {noticeOn && certificationForm(r.answers) && r.stage === "notice-sent" && <p className="text-muted-foreground text-sm">Certification due no earlier than {pretty(addDays(noticeOn, 15))}.</p>}
          </div>
          <div className="mt-6"><Outcome answers={r.answers} requestedOn={r.requestedOn} /></div>
          <details className="border-border mt-7 border-t pt-5">
            <summary className="cursor-pointer text-sm font-semibold">Answers received</summary>
            <dl className="mt-4 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
              {applicable(r.answers).filter((q) => r.answers[q.id]).map((q) => (
                <div key={q.id}><dt className="text-muted-foreground text-[13px]">{q.label}</dt><dd>{display(q, r.answers[q.id])}</dd></div>
              ))}
            </dl>
          </details>
        </article>
      )}
    </div>
  );
}
