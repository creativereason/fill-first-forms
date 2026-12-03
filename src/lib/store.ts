import { addDays, todayIso } from "./dates";
import { applicable } from "./questions";
import type { Answers } from "./types";

export type Stage = "received" | "notice-sent" | "certified" | "designated";

export interface LeaveRequest {
  id: string;
  requestedOn: string;
  stage: Stage;
  stageDates: Partial<Record<Stage, string>>;
  answers: Answers;
  sample?: boolean;
}

function samples(today = todayIso()): LeaveRequest[] {
  const requestedOn = addDays(today, -3);
  return [
    {
      id: "LV-1001",
      requestedOn,
      stage: "received",
      stageDates: {},
      sample: true,
      answers: { fullName: "Alex Moreno", jobTitle: "Analyst", department: "Finance", reason: "family-health", familyRel: "in-law", careType: "inpatient", schedule: "continuous", startDate: addDays(today, 12), endDate: addDays(today, 32), foreseeable: "planned", lateReason: "just-learned", hireDate: addDays(today, -800), hours12: "1760", worksite50: "yes", flightCrew: "no", usedWeeks: "0", workState: "OH" },
    },
    {
      id: "LV-1002",
      requestedOn: addDays(today, -6),
      stage: "notice-sent",
      stageDates: { "notice-sent": addDays(today, -4) },
      sample: true,
      answers: { fullName: "Casey Brooks", jobTitle: "Technician", department: "Facilities", reason: "own-health", careType: "chronic", schedule: "intermittent", frequency: "monthly", startDate: addDays(today, -6), foreseeable: "unexpected", hireDate: addDays(today, -2100), hours12: "1980", worksite50: "yes", flightCrew: "no", usedWeeks: "3", workState: "WA" },
    },
  ];
}

// The queue lives in memory. Nothing is written to the browser or sent anywhere.
let queue: LeaveRequest[] | undefined;

export function load(): LeaveRequest[] {
  return (queue ??= samples());
}

export function save(list: LeaveRequest[]) {
  queue = list;
}

export function reset() {
  queue = undefined;
  return load();
}

/** Sends only the answers that apply. The free-text description never goes. */
export function submit(answers: Answers) {
  const list = load();
  const id = `LV-${1001 + list.length}`;
  const kept = Object.fromEntries(applicable(answers).filter((q) => answers[q.id]).map((q) => [q.id, answers[q.id]]));
  save([{ id, requestedOn: todayIso(), stage: "received", stageDates: {}, answers: kept }, ...list]);
  return id;
}
