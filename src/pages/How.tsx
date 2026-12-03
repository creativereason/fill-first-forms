import { QUESTIONS, REASONS, applicable } from "../lib/questions";
import { SECTIONS } from "../lib/types";
import type { Assistant } from "../lib/useAssistant";

const PRINCIPLES = [
  ["Fill in", "What a record holds or a description says. Guesses are labelled and must be checked."],
  ["Ask", "Only what the person alone knows, in their words."],
  ["Derive", "Eligibility tests, forms and dates follow from the answers by fixed rules."],
  ["Defer", "Anything that takes judgment is raised for a person. Software never approves or denies."],
];

function path(reason: string) {
  return applicable({ reason }).length;
}

export function How({ assistant }: { assistant: Assistant | null }) {
  return (
    <div className="pt-12">
      <p className="eyebrow">Fill-First Forms: the logic</p>
      <h1 className="title mt-3">Beyond the wizard</h1>
      <p className="text-muted-foreground mt-3 max-w-2xl">Fill in what you can before asking anything. The questions that remain arrive one at a time like a conversation, but the model underneath is a form: a fixed list of {QUESTIONS.length} possible questions, each with a condition for when it applies.</p>
      <p className="text-muted-foreground mt-3 max-w-2xl">A language model can sit on top: it reads messy descriptions, explains questions and suggests answers, which are checked against the same list. It never decides eligibility. {assistant ? `Here it is on, using ${assistant.provider}.` : "Here it is off, and built-in pattern rules read what you type."}</p>

      <ol className="mt-8 grid gap-4 sm:grid-cols-2">
        {PRINCIPLES.map(([name, body]) => (
          <li key={name} className="card">
            <p className="text-foreground text-3xl font-semibold">{name}</p>
            <p className="text-muted-foreground mt-2 text-sm">{body}</p>
          </li>
        ))}
      </ol>

      <h2 className="mt-12 text-2xl font-semibold">How the reason changes the length</h2>
      <ul className="mt-4 space-y-2">
        {REASONS.map((r) => (
          <li key={r.value} className="border-border flex justify-between gap-4 border-b py-2 text-sm">
            <span>{r.label}</span>
            <span className="text-muted-foreground whitespace-nowrap">{path(r.value)} to start</span>
          </li>
        ))}
      </ul>
      <p className="text-muted-foreground mt-3 text-[13px]">Follow-ups add one when an answer calls for it, such as a child’s age or a veteran’s discharge date.</p>

      <h2 className="mt-12 text-2xl font-semibold">Every question, and why</h2>
      {SECTIONS.map((s) => (
        <section key={s.id} className="mt-6">
          <h3 className="eyebrow">{s.title}</h3>
          <ul className="mt-2">
            {QUESTIONS.filter((q) => q.section === s.id).map((q) => (
              <li key={q.id} className="border-border grid gap-1 border-b py-2.5 text-sm sm:grid-cols-[1fr_150px_90px] sm:gap-4">
                <span>{q.ask}</span>
                <span className="text-muted-foreground text-[13px]">{[q.when && "Only when relevant", q.onRecord && "Often on record"].filter(Boolean).join(" · ")}</span>
                <span className="text-muted-foreground text-xs">{q.cite ? `§${q.cite}` : ""}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
