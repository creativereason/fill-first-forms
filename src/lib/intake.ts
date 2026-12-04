import { addDays, todayIso } from "./dates.js";
import { extract } from "./extract.js";
import { applicable, problem, question } from "./questions.js";
import type { Answers, Question, Source, Sources } from "./types.js";

export interface Intake {
  answers: Answers;
  sources: Sources;
  /** Questions passed over for now in the one-at-a-time view. */
  skipped: string[];
}

export const EMPTY: Intake = { answers: {}, sources: {}, skipped: [] };

/** What a signed-in employee's HR system would already hold. Invented. */
export function sampleRecord(today = todayIso()): Answers {
  return {
    fullName: "Jordan Lee",
    jobTitle: "Program Coordinator",
    department: "Operations",
    manager: "Sam Rivera",
    workEmail: "jordan.lee@example.com",
    hireDate: addDays(today, -1190),
    hours12: "1890",
    weeklyHours: "40",
    worksite50: "yes",
    workState: "IL",
  };
}

export function withRecord(intake: Intake, today = todayIso()): Intake {
  const next = clone(intake);
  for (const [id, value] of Object.entries(sampleRecord(today))) {
    if (next.sources[id] && next.sources[id] !== "record") continue;
    next.answers[id] = value;
    next.sources[id] = "record";
  }
  return next;
}

export function withoutRecord(intake: Intake): Intake {
  const next = clone(intake);
  for (const [id, source] of Object.entries(next.sources)) {
    if (source !== "record") continue;
    delete next.answers[id];
    delete next.sources[id];
  }
  return next;
}

function clone(i: Intake): Intake {
  return { answers: { ...i.answers }, sources: { ...i.sources }, skipped: [...i.skipped] };
}

export function setAnswer(intake: Intake, id: string, value: string, source: Source = "you"): Intake {
  const next = clone(intake);
  next.skipped = next.skipped.filter((s) => s !== id);
  if (value === "") {
    delete next.answers[id];
    delete next.sources[id];
  } else {
    next.answers[id] = value;
    next.sources[id] = source;
  }
  follow(id, intake, next);
  return next;
}

const bonding = (a: Answers) => a.reason === "birth" || a.reason === "placement";

/** Answers that usually follow from another one. Each is offered as a guess for the person to check. */
const FOLLOWS: { id: string; on: string[]; from: string; value: (a: Answers) => string | undefined }[] = [
  { id: "startDate", on: ["reason", "eventDate"], from: "your birth or placement date", value: (a) => (bonding(a) ? a.eventDate : undefined) },
  { id: "startDate", on: ["reason", "dutyDate"], from: "the duty start date", value: (a) => (a.reason === "exigency" ? a.dutyDate : undefined) },
  { id: "foreseeable", on: ["reason"], from: "your reason for leave", value: (a) => (bonding(a) ? "planned" : undefined) },
  { id: "noticeDelivery", on: ["contactPref"], from: "your contact preference", value: (a) => (a.contactPref === "email" ? "email" : undefined) },
];

/** The rule an answer is still just a guess from, until the person has had a say. */
const guessRule = (i: Intake, id: string) => (i.sources[id] === "assumed" ? FOLLOWS.find((f) => f.id === id && f.value(i.answers) === i.answers[id]) : undefined);

export const guessedFrom = (i: Intake, id: string) => guessRule(i, id)?.from;

/** Makes the guesses that follow from a changed answer, and keeps them in step with it. */
function follow(changed: string, before: Intake, next: Intake) {
  for (const id of new Set(FOLLOWS.filter((f) => f.on.includes(changed)).map((f) => f.id))) {
    const guessed = Boolean(guessRule(before, id));
    if (next.answers[id] && !guessed) continue;
    const value = FOLLOWS.filter((f) => f.id === id).map((f) => f.value(next.answers)).find(Boolean);
    if (value) {
      next.answers[id] = value;
      next.sources[id] = "assumed";
    } else if (guessed) {
      delete next.answers[id];
      delete next.sources[id];
    }
  }
}

/** What an HR system could suggest but only the person can confirm. Nothing is filled in until they accept it. */
const SUGGESTED: Answers = { usedWeeks: "0", flightCrew: "no" };

export const recordSuggestion = (i: Intake, id: string) => (!i.answers[id] && Object.values(i.sources).includes("record") ? SUGGESTED[id] : undefined);

/** Adds what a description says. Anything the person set themselves stays. */
export function applyDescription(intake: Intake, text: string, today = todayIso()) {
  let next = intake;
  const filled: string[] = [];
  for (const [id, f] of Object.entries(extract(text, today))) {
    if (!question(id) || next.sources[id] === "you") continue;
    next = setAnswer(next, id, f.value, f.source);
    filled.push(id);
  }
  return { intake: next, filled };
}

export function confirmAll(intake: Intake): Intake {
  const next = clone(intake);
  for (const q of applicable(next.answers)) if (next.sources[q.id] === "assumed") next.sources[q.id] = "you";
  return next;
}

/** Answered, nothing left to check, and still consistent with the rest. */
export const isSettled = (i: Intake, q: Question) => Boolean(i.answers[q.id]) && i.sources[q.id] !== "assumed" && !problem(q, i.answers[q.id], i.answers);

export function progress(i: Intake) {
  const list = applicable(i.answers);
  const answered = list.filter((q) => i.answers[q.id]).length;
  const toConfirm = list.filter((q) => i.sources[q.id] === "assumed").length;
  // Until a reason is picked, the reason-specific questions aren't known yet.
  const estimate = !i.answers.reason;
  const total = list.length + (estimate ? 4 : 0);
  return { answered, toConfirm, total, estimate };
}

/** The next question to put to the person: unanswered or guessed, in order. */
export function nextQuestion(i: Intake): Question | undefined {
  const open = applicable(i.answers).filter((q) => !isSettled(i, q));
  // The reason shapes everything after it, so settle it as soon as it's guessed.
  const reason = open.find((q) => q.id === "reason" && i.answers.reason);
  return reason ?? open.find((q) => !i.skipped.includes(q.id));
}
