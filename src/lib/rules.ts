import { addBusinessDays, addDays, daysBetween, monthsBetween, pretty } from "./dates";
import { shortNotice } from "./questions";
import type { Answers } from "./types";

export type Status = "likely" | "unlikely" | "review" | "incomplete";

export interface Check {
  label: string;
  detail: string;
  result: "pass" | "fail" | "unknown";
  cite: string;
}

export interface Flag {
  text: string;
  cite?: string;
}

export interface Form {
  number: string;
  title: string;
  who: string;
  url: string;
}

const PDF = "https://www.dol.gov/sites/dolgov/files/WHD/legacy/files/";

const FORMS: Record<string, Form> = {
  "WH-380-E": { number: "WH-380-E", title: "Certification: your serious health condition", who: "Your health care provider", url: `${PDF}WH-380-E.pdf` },
  "WH-380-F": { number: "WH-380-F", title: "Certification: family member’s serious health condition", who: "Their health care provider", url: `${PDF}WH-380-F.pdf` },
  "WH-384": { number: "WH-384", title: "Certification: qualifying exigency", who: "You", url: `${PDF}WH-384.pdf` },
  "WH-385": { number: "WH-385", title: "Certification: caring for a current servicemember", who: "You and an authorized provider", url: `${PDF}WH-385.pdf` },
  "WH-385-V": { number: "WH-385-V", title: "Certification: caring for a veteran", who: "You and an authorized provider", url: `${PDF}wh-385-V.pdf` },
  "WH-381": { number: "WH-381", title: "Notice of eligibility and rights and responsibilities", who: "HR", url: `${PDF}WH-381.pdf` },
  "WH-382": { number: "WH-382", title: "Designation notice", who: "HR", url: `${PDF}WH-382.pdf` },
};

export function certificationForm(a: Answers): Form | undefined {
  if (a.reason === "own-health") return FORMS["WH-380-E"];
  if (a.reason === "family-health") return FORMS["WH-380-F"];
  if (a.reason === "exigency") return FORMS["WH-384"];
  if (a.reason === "military-care") {
    if (!a.memberStatus) return undefined;
    return a.memberStatus === "veteran" ? FORMS["WH-385-V"] : FORMS["WH-385"];
  }
  return undefined;
}

export function forms(a: Answers): Form[] {
  const cert = certificationForm(a);
  return [...(cert ? [cert] : []), FORMS["WH-381"], FORMS["WH-382"]];
}

export function checks(a: Answers): Check[] {
  const months = a.hireDate && a.startDate ? monthsBetween(a.hireDate, a.startDate) : undefined;
  const hours = a.hours12 ? Number(a.hours12) : undefined;
  return [
    {
      label: "12 months with this employer",
      cite: "825.110",
      result: months === undefined ? "unknown" : months >= 12 ? "pass" : a.priorService === "yes" ? "unknown" : "fail",
      detail:
        months === undefined
          ? "Needs your hire date and start date."
          : `About ${Math.max(0, months)} months by your start date${months < 12 && a.priorService === "yes" ? ", before counting earlier service." : "."}`,
    },
    {
      label: "1,250 hours in the past 12 months",
      cite: "825.110",
      result: a.flightCrew === "yes" || hours === undefined ? "unknown" : hours >= 1250 ? "pass" : "fail",
      detail:
        a.flightCrew === "yes"
          ? "Flight crews follow a different hours rule."
          : hours === undefined
            ? "Needs your hours worked."
            : `${hours.toLocaleString("en-US")} hours reported.`,
    },
    {
      label: "50 employees within 75 miles",
      cite: "825.110",
      result: a.worksite50 === "yes" ? "pass" : a.worksite50 === "no" ? "fail" : "unknown",
      detail: a.worksite50 === "yes" ? "Reported as met." : a.worksite50 === "no" ? "Reported as not met." : "HR needs to confirm this.",
    },
  ];
}

/** Family relationships the statute does not cover for this reason. */
export function coverageProblem(a: Answers): Flag | undefined {
  if (a.reason === "family-health") {
    if (["in-law", "sibling", "grandparent"].includes(a.familyRel)) {
      return { text: "FMLA doesn’t cover this relationship for family care, unless this person stood in the role of your parent when you were a child. State law or company policy may.", cite: "825.122" };
    }
    if (a.familyRel === "child" && a.childStatus === "adult") {
      return { text: "A child 18 or older is covered only if a disability leaves them incapable of self-care.", cite: "825.122" };
    }
  }
  if (a.reason === "exigency" && a.exRel === "other") {
    return { text: "Deployment leave covers a spouse, parent, son or daughter.", cite: "825.126" };
  }
  if (a.reason === "military-care") {
    if (a.milRel === "other") return { text: "Military caregiver leave covers a spouse, parent, son, daughter or next of kin.", cite: "825.127" };
    if (a.memberStatus === "veteran" && a.dischargeDate && a.startDate && daysBetween(a.dischargeDate, a.startDate) > 5 * 365 + 1) {
      return { text: "A covered veteran must have been discharged within the five years before leave starts.", cite: "825.127" };
    }
  }
  return undefined;
}

export function status(a: Answers): Status {
  if (!a.reason || !a.startDate) return "incomplete";
  const results = checks(a).map((c) => c.result);
  if (results.includes("fail") || coverageProblem(a)) return "unlikely";
  if (results.includes("unknown")) return "review";
  return "likely";
}

export const STATUS_COPY: Record<Status, { title: string; body: string }> = {
  likely: { title: "You look eligible", body: "HR confirms eligibility and decides whether the leave counts as FMLA leave." },
  unlikely: { title: "FMLA may not apply", body: "You can still send the request. HR decides, and other leave may cover you." },
  review: { title: "HR needs to check something", body: "At least one test can’t be settled from these answers." },
  incomplete: { title: "Not enough answers yet", body: "A reason and a start date are needed first." },
};

export function entitlementWeeks(a: Answers) {
  return a.reason === "military-care" ? 26 : 12;
}

export function weeksRemaining(a: Answers) {
  return Math.max(0, entitlementWeeks(a) - Number(a.usedWeeks || 0));
}

/** Only a single block of leave has a length we can state. */
export function weeksRequested(a: Answers) {
  if (a.schedule !== "continuous" || !a.startDate || !a.endDate || a.endDate < a.startDate) return undefined;
  return Math.round(((daysBetween(a.startDate, a.endDate) + 1) / 7) * 10) / 10;
}

const PAID_LEAVE_STATES = ["CA", "CO", "CT", "DC", "MA", "NJ", "NY", "OR", "RI", "WA"];

/** Judgment calls the wizard raises and leaves to a person. */
export function flags(a: Answers, today: string): Flag[] {
  const out: Flag[] = [];
  const problem = coverageProblem(a);
  if (problem) out.push(problem);
  const requested = weeksRequested(a);
  if (requested !== undefined && requested > weeksRemaining(a)) {
    out.push({ text: `About ${requested} weeks requested, with about ${weeksRemaining(a)} of FMLA leave left.`, cite: "825.200" });
  }
  if (Number(a.usedWeeks) > 0) {
    out.push({ text: "Leave already used depends on how your employer defines its 12-month period.", cite: "825.200" });
  }
  if ((a.reason === "birth" || a.reason === "placement") && a.schedule && a.schedule !== "continuous") {
    out.push({ text: "Bonding leave taken in pieces needs the employer’s agreement.", cite: "825.202" });
  }
  if ((a.reason === "birth" || a.reason === "placement") && a.spouseSameEmployer === "yes") {
    out.push({ text: "Spouses with the same employer may share a combined limit.", cite: "825.120" });
  }
  if (a.eventDate && a.endDate && (a.reason === "birth" || a.reason === "placement") && daysBetween(a.eventDate, a.endDate) > 365) {
    out.push({ text: "Bonding leave has to finish within 12 months of the birth or placement.", cite: "825.120" });
  }
  if (shortNotice(a, today)) {
    out.push({ text: "Less than 30 days’ notice for planned leave. Notice is due as soon as practicable.", cite: "825.302" });
  }
  if (a.workRelated === "yes") out.push({ text: "May also be a workers’ compensation absence, which can run at the same time.", cite: "825.207" });
  if (a.otherPay === "disability") out.push({ text: "Disability pay changes the rules on using paid leave alongside FMLA.", cite: "825.207" });
  if (PAID_LEAVE_STATES.includes((a.workState ?? "").trim().toUpperCase())) {
    out.push({ text: `${a.workState.trim().toUpperCase()} has its own paid leave program to check alongside FMLA.` });
  }
  return out;
}

export interface Deadline {
  who: "You" | "HR";
  what: string;
  when: string;
  cite: string;
}

export function deadlines(a: Answers, requestedOn: string): Deadline[] {
  const notice = addBusinessDays(requestedOn, 5);
  const out: Deadline[] = [
    { who: "HR", what: "Send the eligibility and rights notice (WH-381)", when: `By ${pretty(notice)}`, cite: "825.300" },
  ];
  const cert = certificationForm(a);
  if (cert) {
    out.push(
      { who: "You", what: `Return the certification (${cert.number})`, when: `At least 15 days after HR asks. If asked ${pretty(notice)}, ${pretty(addDays(notice, 15))}`, cite: "825.305" },
      { who: "You", what: "Fix anything HR says is incomplete", when: "7 days after HR tells you in writing", cite: "825.305" },
    );
  }
  out.push({ who: "HR", what: "Send the designation notice (WH-382)", when: "5 business days after HR has enough information", cite: "825.300" });
  return out;
}
