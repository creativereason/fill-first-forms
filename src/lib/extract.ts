import { addDays, parse, toIso } from "./dates.js";
import type { Answers } from "./types.js";

/**
 * Reads a plain-language description with ordinary rules. Nothing leaves the
 * browser. `said` means the words state it; `assumed` is an inference that the
 * person has to confirm.
 */
export type Found = Record<string, { value: string; source: "said" | "assumed" }>;

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const MONTH_RE = "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const NUMBER_WORDS: Record<string, number> = { a: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
const COUNT_RE = "(\\d{1,2}|a|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)";

const toCount = (s: string) => NUMBER_WORDS[s] ?? Number(s);

function monthIndex(word: string) {
  return MONTHS.findIndex((m) => m.startsWith(word.slice(0, 3)));
}

/** The next time that month and day comes round. */
function upcoming(month: number, day: number, today: string) {
  const year = parse(today).getUTCFullYear();
  const date = toIso(new Date(Date.UTC(year, month, day)));
  return date < today ? toIso(new Date(Date.UTC(year + 1, month, day))) : date;
}

function nextMonday(today: string) {
  return addDays(today, ((8 - parse(today).getUTCDay()) % 7) || 7);
}

function startDate(text: string, today: string): Found[string] | undefined {
  const exact = text.match(new RegExp(`\\b${MONTH_RE}\\.? (\\d{1,2})(?:st|nd|rd|th)?\\b`));
  if (exact) return { value: upcoming(monthIndex(exact[1]), Number(exact[2]), today), source: "said" };
  const numeric = text.match(/\b(\d{1,2})\/(\d{1,2})\b(?!\/)/);
  if (numeric && Number(numeric[1]) <= 12) return { value: upcoming(Number(numeric[1]) - 1, Number(numeric[2]), today), source: "said" };
  if (/\byesterday\b/.test(text)) return { value: addDays(today, -1), source: "said" };
  if (/\b(today|right away|immediately)\b/.test(text)) return { value: today, source: "said" };
  const inN = text.match(new RegExp(`\\bin ${COUNT_RE} (day|week|month)s?\\b`));
  if (inN) {
    const unit = { day: 1, week: 7, month: 30 }[inN[2] as "day" | "week" | "month"];
    return { value: addDays(today, toCount(inN[1]) * unit), source: "assumed" };
  }
  if (/\bnext week\b/.test(text)) return { value: nextMonday(today), source: "assumed" };
  if (/\bnext month\b/.test(text)) {
    const d = parse(today);
    return { value: toIso(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1))), source: "assumed" };
  }
  const month = text.match(new RegExp(`\\b(?:in|starting|from|early|late|mid) ${MONTH_RE}\\b`));
  if (month) {
    const day = text.includes(`late ${month[1]}`) ? 22 : text.includes(`mid ${month[1]}`) ? 15 : 1;
    return { value: upcoming(monthIndex(month[1]), day, today), source: "assumed" };
  }
  return undefined;
}

const RELATIVES: [RegExp, string][] = [
  [/\b(mother|father|mom|dad)[- ]in[- ]law\b/, "in-law"],
  [/\b(wife|husband|spouse)\b/, "spouse"],
  [/\b(grandma|grandpa|grandmother|grandfather|grandparent)\b/, "grandparent"],
  [/\b(mom|mum|mother|dad|father|parent)s?\b/, "parent"],
  [/\b(son|daughter|child|kid)\b/, "child"],
  [/\b(brother|sister|sibling)\b/, "sibling"],
];

const HEALTH = /\b(surgery|surgical|hospital|chemo|cancer|treatment|recover\w*|injur\w*|ill|illness|sick|care of|caring|migraine\w*|asthma|diabet\w*|stroke|operation|therapy|flare\w*|condition)\b/;

export function extract(input: string, today: string): Found {
  const text = input.toLowerCase().replace(/[’]/g, "'");
  const found: Found = {};
  const put = (id: string, value: string, source: "said" | "assumed") => {
    found[id] = { value, source };
  };

  const relative = RELATIVES.find(([re]) => re.test(text))?.[1];
  const military = /\b(deploy\w*|active duty|called up|army|navy|marines?|air force|national guard|servicemember|service member|veteran)\b/.test(text);
  const injured = /\b(injur\w*|wounded|recover\w*|care)\b/.test(text);

  if (military && (injured || /\bveteran\b/.test(text))) {
    put("reason", "military-care", "assumed");
    put("memberStatus", /\bveteran\b/.test(text) ? "veteran" : "current", "assumed");
    if (relative === "spouse" || relative === "parent" || relative === "child") put("milRel", relative, "said");
    if (relative === "sibling") put("milRel", "next-of-kin", "assumed");
  } else if (military) {
    put("reason", "exigency", "assumed");
    if (relative) put("exRel", ["spouse", "parent", "child"].includes(relative) ? relative : "other", "said");
  } else if (/\b(adopt\w*|foster\w*)\b/.test(text)) {
    put("reason", "placement", "said");
    put("placementType", /\bfoster/.test(text) ? "foster" : "adoption", "said");
  } else if (/\b(baby|newborn|giving birth|paternity|maternity|due date|expecting)\b/.test(text)) {
    put("reason", "birth", "assumed");
  } else if (relative && HEALTH.test(text)) {
    put("reason", "family-health", "said");
    put("familyRel", relative, "said");
  } else if (HEALTH.test(text) || /\bpregnan|prenatal\b/.test(text)) {
    put("reason", "own-health", "assumed");
  }

  const healthReason = ["own-health", "family-health"].includes(found.reason?.value);
  if (healthReason) {
    if (/\b(surgery|operation|hospital\w*)\b/.test(text)) put("careType", "inpatient", "assumed");
    else if (/\b(pregnan\w*|prenatal)\b/.test(text)) put("careType", "pregnancy", "said");
    else if (/\b(migraine\w*|asthma|diabet\w*|flare\w*|chronic)\b/.test(text)) put("careType", "chronic", "assumed");
  }
  if (/\b(at work|on the job)\b/.test(text) && /\b(hurt|injur\w*|fell|accident)\b/.test(text)) put("workRelated", "yes", "said");

  if (/\b(days? (a|per) (week|month)|flare\w*|every other|occasional\w*|now and then|intermittent\w*|as needed)\b/.test(text)) {
    put("schedule", "intermittent", "assumed");
    if (/\b(a|one|1) day (a|per) week\b/.test(text)) put("frequency", "weekly-1", "said");
    else if (/\bdays (a|per) month\b/.test(text)) put("frequency", "monthly", "said");
    else if (/\b(two|three|2|3) days (a|per) week\b/.test(text)) put("frequency", "weekly-2", "said");
  } else if (/\b(part[- ]time|reduced (hours|schedule)|half[- ]days|fewer hours|shorter (days|weeks))\b/.test(text)) {
    put("schedule", "reduced", "said");
  }

  const start = startDate(text, today);
  if (start) {
    found.startDate = start;
    if (found.reason?.value === "birth" || found.reason?.value === "placement") put("eventDate", start.value, "assumed");
  }

  const length = text.match(new RegExp(`\\b${COUNT_RE}[- ](week|month)s?\\b(?! ago)`));
  const isLeadTime = length && new RegExp(`\\bin ${length[1]} ${length[2]}`).test(text);
  if (length && !isLeadTime && !found.schedule) {
    put("schedule", "continuous", "assumed");
    if (start) {
      const days = toCount(length[1]) * (length[2] === "week" ? 7 : 30);
      put("endDate", addDays(start.value, days - 1), "assumed");
    }
  }

  if (/\b(emergency|sudden\w*|unexpected\w*|yesterday|accident|last night)\b/.test(text)) put("foreseeable", "unexpected", "assumed");
  else if (/\b(scheduled|planned|booked|due in|due date|expecting)\b/.test(text)) put("foreseeable", "planned", "assumed");

  if (/\buse (up )?(all )?(of )?(my )?(pto|vacation|sick (days|time|leave)|paid (time|leave))\b/.test(text)) put("paidLeave", /\ball\b/.test(text) ? "all" : "some", "said");
  if (/\b(told|let) my (manager|boss)\b/.test(text)) put("managerTold", "yes", "said");

  return found;
}

export function foundAnswers(found: Found): Answers {
  return Object.fromEntries(Object.entries(found).map(([id, f]) => [id, f.value]));
}
