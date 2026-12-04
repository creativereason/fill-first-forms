import { pretty, todayIso } from "../lib/dates";
import { STATUS_COPY, checks, deadlines, entitlementWeeks, flags, forms, status, weeksRemaining, weeksRequested, type Status } from "../lib/rules";
import type { Answers } from "../lib/types";

export const STATUS_TONE: Record<Status, string> = {
  likely: "border-emerald-200 bg-emerald-50",
  unlikely: "border-red-200 bg-red-50",
  review: "border-amber-200 bg-amber-50",
  incomplete: "border-border bg-muted",
};

const MARK = { pass: ["✓", "text-emerald-700", "Met"], fail: ["✕", "text-red-700", "Not met"], unknown: ["?", "text-amber-800", "Unclear"] } as const;

/** Everything the answers imply. Shared by the employee and HR views. */
export function Outcome({ answers, requestedOn = todayIso() }: { answers: Answers; requestedOn?: string }) {
  const s = status(answers);
  const raised = flags(answers, requestedOn);
  const requested = weeksRequested(answers);
  return (
    <div className="space-y-7">
      <div className={`rounded-2xl border p-5 ${STATUS_TONE[s]}`}>
        <p className="text-2xl font-semibold">{STATUS_COPY[s].title}</p>
        <p className="text-muted-foreground mt-1 text-sm">{STATUS_COPY[s].body}</p>
      </div>

      <section>
        <h3 className="eyebrow">Eligibility tests</h3>
        <ul className="mt-3 space-y-3">
          {checks(answers).map((c) => (
            <li key={c.label} className="flex gap-3">
              <span className={`w-4 font-bold ${MARK[c.result][1]}`} aria-hidden>{MARK[c.result][0]}</span>
              <span className="text-sm">
                <span className="font-semibold">{c.label}</span>
                <span className="sr-only">: {MARK[c.result][2]}</span>
                <span className="text-muted-foreground block">{c.detail} <span className="text-muted-foreground text-xs">§{c.cite}</span></span>
              </span>
            </li>
          ))}
        </ul>
        {answers.reason && (
          <p className="text-muted-foreground mt-3 text-sm">
            Up to {entitlementWeeks(answers)} workweeks for this reason, about {weeksRemaining(answers)} left on what you’ve reported{requested !== undefined && `, ${requested} requested`}.
          </p>
        )}
      </section>

      {raised.length > 0 && (
        <section>
          <h3 className="eyebrow">For a person to decide</h3>
          <ul className="mt-3 space-y-2">
            {raised.map((f) => (
              <li key={f.text} className="rounded-r-md border-l-4 border-amber-400 bg-amber-50 px-4 py-2.5 text-sm">
                {f.text} {f.cite && <span className="text-muted-foreground text-xs">§{f.cite}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {answers.reason && (
        <section>
          <h3 className="eyebrow">Forms involved</h3>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {forms(answers).map((f) => (
              <li key={f.number} className="border-border rounded-2xl border p-4 text-sm">
                <a className="link" href={f.url} target="_blank" rel="noreferrer">{f.number} <span aria-hidden>↗</span><span className="sr-only"> (opens in a new tab)</span></a>
                <p className="mt-1">{f.title}</p>
                <p className="text-muted-foreground mt-1 text-[13px]">Completed by: {f.who}</p>
              </li>
            ))}
          </ul>
          {(answers.reason === "birth" || answers.reason === "placement") && <p className="text-muted-foreground mt-3 text-sm">Bonding leave takes no medical certification.</p>}
        </section>
      )}

      <section>
        <h3 className="eyebrow">What happens next, if sent {pretty(requestedOn)}</h3>
        <ol className="mt-3 space-y-3">
          {deadlines(answers, requestedOn).map((d) => (
            <li key={d.what} className="flex gap-3 text-sm">
              <span className={`h-fit w-12 shrink-0 rounded-full border px-2 py-0.5 text-center text-[11px] ${d.who === "HR" ? "border-violet-200 bg-violet-50 text-violet-800" : "border-blue-200 bg-blue-50 text-blue-800"}`}>{d.who}</span>
              <span>
                <span className="font-semibold">{d.what}</span>
                <span className="text-muted-foreground block">{d.when} <span className="text-muted-foreground text-xs">§{d.cite}</span></span>
              </span>
            </li>
          ))}
        </ol>
        <p className="text-muted-foreground mt-3 text-[13px]">Business days skip weekends. Holidays aren’t counted.</p>
      </section>
    </div>
  );
}
