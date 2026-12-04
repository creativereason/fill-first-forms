/**
 * What the browser and the assistant function agree on: which answers may be
 * shared, and which of the model's suggestions are allowed to land. The model
 * proposes; these checks and the fixed rules decide.
 */
import { applicable, problem, question } from "./questions.js";
import { setAnswer, type Intake } from "./intake.js";
import { formatPhone } from "./phone.js";
import type { Answers, Question, SectionId } from "./types.js";

export const MAX_MESSAGE = 600;

/** Who the person is and how to reach them stays in the page. */
const PRIVATE: SectionId[] = ["you", "contact"];

export function shareable(answers: Answers): Answers {
  return Object.fromEntries(applicable(answers).filter((q) => answers[q.id] && !PRIVATE.includes(q.section)).map((q) => [q.id, answers[q.id]]));
}

export interface Suggestion {
  id: string;
  value: string;
  source: "said" | "assumed";
}

export interface AssistReply {
  reply: string;
  answers: Suggestion[];
  /** A question worth putting next, if the model has one in mind. */
  next?: string;
}

export interface AssistRequest {
  message: string;
  current?: string;
  answers: Answers;
  history: { said: string; reply: string }[];
  today: string;
}

export function validValue(q: Question, value: string) {
  if (!value || value.length > 80) return false;
  if (q.kind === "choice") return q.options!.some((o) => o.value === value);
  if (q.kind === "number") return /^\d+(\.\d+)?$/.test(value) && Number(value) <= 9000;
  if (q.kind === "date") {
    const d = new Date(`${value}T00:00:00Z`);
    return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(d.getTime()) && d.toISOString().startsWith(value);
  }
  if (q.kind === "email") return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  if (q.id === "workState") return /^[A-Z]{2}$/.test(value);
  return true;
}

/** Applies suggestions that fit a question on this person's path. An inference never replaces something known. */
export function applySuggestions(intake: Intake, suggestions: Suggestion[]) {
  let next = intake;
  const filled: string[] = [];
  // The reason decides which questions apply, and the start date which end dates fit.
  const rank = (s: Suggestion) => (s.id === "reason" ? 0 : s.id === "startDate" ? 1 : 2);
  let waiting = [...suggestions].sort((a, b) => rank(a) - rank(b));
  // A second pass picks up follow-ups that only apply once an earlier suggestion lands.
  for (let pass = 0; pass < 3; pass++) {
    waiting = waiting.filter((s) => {
      const q = question(s.id);
      if (!q || !validValue(q, s.value)) return false;
      if (!applicable(next.answers).includes(q)) return true;
      if (problem(q, s.value, next.answers)) return false;
      const known = next.sources[s.id];
      const value = q.kind === "tel" ? formatPhone(s.value) : s.value;
      const protectedAnswer = s.source === "assumed" && (known === "you" || known === "record" || known === "said");
      if (!protectedAnswer && next.answers[s.id] !== value) {
        next = setAnswer(next, s.id, value, s.source);
        filled.push(s.id);
      }
      return false;
    });
  }
  return { intake: next, filled };
}
