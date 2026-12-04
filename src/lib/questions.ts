import { daysBetween, monthsBetween, pretty, todayIso } from "./dates.js";
import { isPhone } from "./phone.js";
import type { Answers, Option, Question } from "./types.js";

const YES_NO: Option[] = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
];

const YES_NO_UNSURE: Option[] = [...YES_NO, { value: "unsure", label: "Not sure" }];

export const REASONS: Option[] = [
  { value: "own-health", label: "My own health condition" },
  { value: "family-health", label: "Caring for a family member who is ill or injured" },
  { value: "birth", label: "Bonding after a birth" },
  { value: "placement", label: "Bonding after an adoption or foster placement" },
  { value: "exigency", label: "A family member’s military deployment" },
  { value: "military-care", label: "Caring for an injured servicemember or veteran" },
];

/** Deliberately broad. A diagnosis belongs with a health care provider, not an intake form. */
const CARE_TYPES: Option[] = [
  { value: "inpatient", label: "A hospital stay or surgery" },
  { value: "treatment", label: "Several days out, with treatment" },
  { value: "pregnancy", label: "Pregnancy or prenatal care" },
  { value: "chronic", label: "An ongoing condition that flares up" },
  { value: "unsure", label: "Not sure how to describe it" },
];

const is = (...reasons: string[]) => (a: Answers) => reasons.includes(a.reason);

/** Planned leave that starts in under 30 days needs a word about why. */
export function shortNotice(a: Answers, today = todayIso()) {
  return a.foreseeable === "planned" && Boolean(a.startDate) && daysBetween(today, a.startDate) < 30;
}

/** FMLA needs 12 months with the employer. Earlier service only matters to someone who is short of that. */
export const hasTwelveMonths = (a: Answers, today = todayIso()) => Boolean(a.hireDate) && monthsBetween(a.hireDate, a.startDate || today) >= 12;

export const QUESTIONS: Question[] = [
  // You
  { id: "fullName", section: "you", label: "Full name", ask: "What’s your full name?", kind: "text", onRecord: true },
  { id: "jobTitle", section: "you", label: "Job title", ask: "What’s your job title?", kind: "text", onRecord: true },
  { id: "department", section: "you", label: "Department", ask: "Which department are you in?", kind: "text", onRecord: true },
  { id: "manager", section: "you", label: "Manager", ask: "Who’s your manager?", kind: "text", onRecord: true },
  { id: "workEmail", section: "you", label: "Work email", ask: "What’s your work email?", kind: "email", onRecord: true },

  // Your job
  { id: "hireDate", section: "eligibility", label: "Hire date", ask: "When did you start working here?", kind: "date", cite: "825.110", onRecord: true },
  { id: "priorService", section: "eligibility", label: "Worked here before", ask: "Have you worked here before, then left and come back?", kind: "choice", options: YES_NO, cite: "825.110", help: "Time from an earlier job here can count toward the 12 months FMLA requires.", when: (a) => !hasTwelveMonths(a) },
  { id: "hours12", section: "eligibility", label: "Hours worked, last 12 months", ask: "About how many hours did you work in the last 12 months?", kind: "number", cite: "825.110", help: "Hours actually worked. Paid time off doesn’t count.", onRecord: true },
  { id: "weeklyHours", section: "eligibility", label: "Usual weekly hours", ask: "How many hours is your usual week?", kind: "number", cite: "825.200", onRecord: true },
  { id: "worksite50", section: "eligibility", label: "50 employees within 75 miles", ask: "Do 50 or more people work for your employer within 75 miles of where you work?", kind: "choice", options: YES_NO_UNSURE, cite: "825.110", onRecord: true },
  { id: "flightCrew", section: "eligibility", label: "Airline flight crew", ask: "Are you an airline flight crew member?", kind: "choice", options: YES_NO, cite: "825.801", help: "Flight crews have their own hours rule." },
  { id: "usedWeeks", section: "eligibility", label: "FMLA weeks already used", ask: "How many weeks of FMLA leave have you used in the past 12 months?", kind: "number", cite: "825.200", help: "Enter 0 if none. HR confirms this against your employer’s leave year." },

  // Reason
  { id: "reason", section: "reason", label: "Reason for leave", ask: "What do you need the time for?", kind: "choice", options: REASONS, cite: "825.112" },

  // Own health
  { id: "canWork", section: "details", label: "Able to do your job", ask: "Can you still do your job while this is going on?", kind: "choice", options: [{ value: "no", label: "No, not at all" }, { value: "partly", label: "Only parts of it, or some of the time" }, { value: "yes", label: "Yes, but I need time for treatment" }], cite: "825.112", when: is("own-health") },

  // Family member
  { id: "familyRel", section: "details", label: "Family member", ask: "Who are you caring for?", kind: "choice", options: [{ value: "spouse", label: "My spouse" }, { value: "parent", label: "My parent" }, { value: "raised-me", label: "Someone who raised me as a parent" }, { value: "child", label: "My child" }, { value: "in-law", label: "A parent-in-law" }, { value: "sibling", label: "A brother or sister" }, { value: "grandparent", label: "A grandparent" }], cite: "825.122", when: is("family-health") },
  { id: "childStatus", section: "details", label: "Child’s age", ask: "How old is your child?", kind: "choice", options: [{ value: "minor", label: "Under 18" }, { value: "adult-dependent", label: "18 or older, and can’t care for themselves due to a disability" }, { value: "adult", label: "18 or older, otherwise" }], cite: "825.122", when: (a) => a.reason === "family-health" && a.familyRel === "child" },
  { id: "careRole", section: "details", label: "How you will help", ask: "What will you be doing for them?", kind: "choice", options: [{ value: "physical", label: "Day-to-day physical care" }, { value: "comfort", label: "Comfort and emotional support" }, { value: "transport", label: "Getting them to treatment" }, { value: "arrange", label: "Arranging their care" }], cite: "825.124", when: is("family-health") },

  // Shared by own health and family health
  { id: "careType", section: "details", label: "Kind of care involved", ask: "Which of these is closest to what’s happening?", kind: "choice", options: CARE_TYPES, cite: "825.113", help: "No diagnosis needed.", when: is("own-health", "family-health") },
  { id: "providerSeen", section: "details", label: "Health care provider", ask: "Has a doctor or other health care provider been involved yet?", kind: "choice", options: [{ value: "seen", label: "Yes, there’s been a visit" }, { value: "scheduled", label: "A visit is scheduled" }, { value: "not-yet", label: "Not yet" }], cite: "825.115", when: is("own-health", "family-health") },
  { id: "workRelated", section: "details", label: "Work-related", ask: "Did this happen because of your work?", kind: "choice", options: YES_NO_UNSURE, cite: "825.207", when: is("own-health") },

  // Birth and placement
  { id: "placementType", section: "details", label: "Type of placement", ask: "Is this an adoption or a foster placement?", kind: "choice", options: [{ value: "adoption", label: "Adoption" }, { value: "foster", label: "Foster care" }], cite: "825.121", when: is("placement") },
  { id: "eventDate", section: "details", label: "Birth or placement date", ask: "When is the birth or placement? A due date is fine.", kind: "date", cite: "825.120", when: is("birth", "placement") },
  { id: "spouseSameEmployer", section: "details", label: "Spouse works here", ask: "Does your spouse also work for your employer?", kind: "choice", options: [...YES_NO, { value: "na", label: "Doesn’t apply" }], cite: "825.120", when: is("birth", "placement") },

  // Military exigency
  { id: "exRel", section: "details", label: "Military family member", ask: "Who is being deployed?", kind: "choice", options: [{ value: "spouse", label: "My spouse" }, { value: "parent", label: "My parent" }, { value: "child", label: "My son or daughter" }, { value: "other", label: "Someone else" }], cite: "825.126", when: is("exigency") },
  { id: "exType", section: "details", label: "What the time is for", ask: "What do you need to handle?", kind: "choice", options: [{ value: "short-notice", label: "A deployment on short notice" }, { value: "events", label: "Military events and briefings" }, { value: "childcare", label: "Child care or school arrangements" }, { value: "legal", label: "Financial or legal matters" }, { value: "leave", label: "Time together during their rest leave" }, { value: "other", label: "Something else" }], cite: "825.126", when: is("exigency") },
  { id: "dutyDate", section: "details", label: "Duty start date", ask: "When does their active duty start?", kind: "date", cite: "825.126", when: is("exigency") },

  // Military caregiver
  { id: "milRel", section: "details", label: "Your relationship", ask: "What is your relationship to the servicemember?", kind: "choice", options: [{ value: "spouse", label: "Spouse" }, { value: "parent", label: "Parent" }, { value: "child", label: "Son or daughter" }, { value: "next-of-kin", label: "Next of kin" }, { value: "other", label: "Something else" }], cite: "825.127", when: is("military-care") },
  { id: "memberStatus", section: "details", label: "Service status", ask: "Are they currently serving, or a veteran?", kind: "choice", options: [{ value: "current", label: "Currently serving" }, { value: "veteran", label: "Veteran" }], cite: "825.127", when: is("military-care") },
  { id: "dischargeDate", section: "details", label: "Discharge date", ask: "When were they discharged?", kind: "date", cite: "825.127", when: (a) => a.reason === "military-care" && a.memberStatus === "veteran" },

  // Timing
  { id: "schedule", section: "timing", label: "Leave pattern", ask: "How do you need the time?", kind: "choice", options: [{ value: "continuous", label: "All in one block" }, { value: "intermittent", label: "Now and then, as needed" }, { value: "reduced", label: "Shorter days or weeks" }], cite: "825.202" },
  { id: "startDate", section: "timing", label: "Start date", ask: "When should the leave start?", kind: "date", cite: "825.302", help: "Your best estimate is fine." },
  { id: "endDate", section: "timing", label: "Expected return-by date", ask: "What’s the last day you expect to be out?", kind: "date", cite: "825.300", when: (a) => a.schedule !== "intermittent" && a.schedule !== "reduced" },
  { id: "frequency", section: "timing", label: "How often", ask: "About how often will you need time off?", kind: "choice", options: [{ value: "weekly-1", label: "About a day a week" }, { value: "weekly-2", label: "Two or more days a week" }, { value: "monthly", label: "A few days a month" }, { value: "unpredictable", label: "It’s unpredictable" }], cite: "825.202", when: (a) => a.schedule === "intermittent" },
  { id: "reducedHours", section: "timing", label: "Hours a week you can work", ask: "How many hours a week will you be able to work?", kind: "number", cite: "825.202", when: (a) => a.schedule === "reduced" },
  { id: "foreseeable", section: "timing", label: "Planned or unexpected", ask: "Did you know about this in advance?", kind: "choice", options: [{ value: "planned", label: "Yes, it’s planned" }, { value: "unexpected", label: "No, it came up suddenly" }], cite: "825.302" },
  { id: "lateReason", section: "timing", label: "Why notice is under 30 days", ask: "Your leave starts in less than 30 days. Why couldn’t you give more notice?", kind: "choice", options: [{ value: "just-learned", label: "I only just found out" }, { value: "date-moved", label: "The date was moved up" }, { value: "other", label: "Another reason" }], cite: "825.302", when: (a) => shortNotice(a) },
  { id: "datesFirm", section: "timing", label: "How firm the dates are", ask: "Are these dates confirmed, or your best guess?", kind: "choice", options: [{ value: "firm", label: "Confirmed" }, { value: "estimate", label: "Best estimate" }], cite: "825.302" },
  { id: "managerTold", section: "timing", label: "Manager informed", ask: "Have you told your manager you’ll need time away?", kind: "choice", options: YES_NO, cite: "825.303", help: "You don’t have to share medical details with your manager." },

  // Pay and benefits
  { id: "paidLeave", section: "pay", label: "Use paid leave", ask: "Do you want to use paid time off during this leave?", kind: "choice", options: [{ value: "all", label: "Yes, as much as I have" }, { value: "some", label: "Some of it" }, { value: "none", label: "No" }, { value: "unsure", label: "Not sure yet" }], cite: "825.207", help: "FMLA leave is unpaid. Your employer may require you to use paid leave." },
  { id: "otherPay", section: "pay", label: "Other income", ask: "Will you get money from anywhere else while you’re out?", kind: "choice", options: [{ value: "disability", label: "Disability insurance" }, { value: "state", label: "A state leave program" }, { value: "none", label: "No" }, { value: "unsure", label: "Not sure" }], cite: "825.207" },
  { id: "workState", section: "pay", label: "State you work in", ask: "Which state do you work in?", kind: "text", help: "Two-letter code. Some states add their own leave rights.", onRecord: true },
  { id: "premiums", section: "pay", label: "Health premiums", ask: "If part of the leave is unpaid, how would you like to pay your share of health insurance?", kind: "choice", options: [{ value: "monthly", label: "Monthly while I’m out" }, { value: "prepay", label: "In advance" }, { value: "payroll", label: "Catch up through payroll when I’m back" }, { value: "na", label: "I don’t use the employer’s plan" }], cite: "825.210" },
  { id: "returnSupport", section: "pay", label: "Help when you return", ask: "Do you expect to need any changes at work when you come back?", kind: "choice", options: YES_NO_UNSURE },

  // Contact
  { id: "personalEmail", section: "contact", label: "Personal email", ask: "What personal email should we use while you’re away?", kind: "email" },
  { id: "phone", section: "contact", label: "Phone", ask: "What’s the best phone number?", kind: "tel", help: "A 10-digit US number." },
  { id: "contactPref", section: "contact", label: "Preferred contact", ask: "How should HR contact you?", kind: "choice", options: [{ value: "email", label: "Email" }, { value: "phone", label: "Phone" }, { value: "text", label: "Text message" }] },
  { id: "noticeDelivery", section: "contact", label: "How to receive notices", ask: "How should HR send you the official leave letters?", kind: "choice", options: [{ value: "email", label: "By email" }, { value: "mail", label: "By mail to my address on file" }], cite: "825.300" },
];

export const question = (id: string) => QUESTIONS.find((q) => q.id === id);

export function applicable(a: Answers) {
  return QUESTIONS.filter((q) => !q.when || q.when(a));
}

/** The earliest date a question will take, given what's already been answered. */
export const earliest = (q: Question, a: Answers) => (q.id === "endDate" ? a.startDate || undefined : undefined);

/** Why a value doesn't fit with the other answers, if it doesn't. */
export function problem(q: Question, value: string | undefined, a: Answers) {
  if (q.kind === "tel" && value && !isPhone(value)) return "Enter a 10-digit US number, like (555) 555-0100.";
  const min = earliest(q, a);
  return min && value && value < min ? `Choose ${pretty(min)} or later. That’s when your leave starts.` : undefined;
}

export function display(q: Question, value: string) {
  if (!value) return "";
  if (q.kind === "date") return pretty(value);
  return q.options?.find((o) => o.value === value)?.label ?? value;
}
