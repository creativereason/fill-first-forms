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
  if (id === "reason" || id === "eventDate") followEvent(intake, next);
  return next;
}

/** The date a bonding leave would most likely start, when it's the reason for the leave. */
const eventStart = (a: Answers) => (a.reason === "birth" || a.reason === "placement" ? a.eventDate : undefined);

/** True while the start date is still just the guess taken from the birth or placement date. */
export const startFollowsEvent = (i: Intake) => i.sources.startDate === "assumed" && Boolean(eventStart(i.answers)) && i.answers.startDate === eventStart(i.answers);

/** Offers the birth or placement date as the start date, and keeps that guess in step until the person has had a say. */
function followEvent(before: Intake, next: Intake) {
  const guessed = startFollowsEvent(before);
  if (next.answers.startDate && !guessed) return;
  const date = eventStart(next.answers);
  if (date) {
    next.answers.startDate = date;
    next.sources.startDate = "assumed";
  } else if (guessed) {
    delete next.answers.startDate;
    delete next.sources.startDate;
  }
}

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
