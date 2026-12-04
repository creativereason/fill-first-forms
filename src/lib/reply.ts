import { parse, toIso } from "./dates";
import { formatPhone, isPhone } from "./phone";
import type { Question } from "./types";

/**
 * Reads what was typed as an answer to the question on screen. Strict on
 * purpose: the whole reply has to be an answer, otherwise it returns nothing
 * and the words are read as a description instead.
 */
export function readReply(q: Question, input: string, today: string): string | undefined {
  const text = input.trim().replace(/[’]/g, "'");
  const low = text.toLowerCase().replace(/[.!]+$/, "");
  if (!low) return undefined;
  if (q.kind === "number") return number(q, low);
  if (q.kind === "date") return date(q, low, today);
  if (q.kind === "choice") return choice(q, low);
  if (q.kind === "email") return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text) ? text : undefined;
  if (q.kind === "tel") return isPhone(text) ? formatPhone(text) : undefined;
  return undefined;
}

/** Free-text questions take any short reply that wasn't read as something else. */
export function readText(q: Question, input: string): string | undefined {
  const text = input.trim();
  if (q.kind !== "text" || !text || text.length > 80 || text.endsWith("?") || text.includes("\n")) return undefined;
  if (q.id === "workState") return /^[a-z]{2}$/i.test(text) ? text.toUpperCase() : undefined;
  return text;
}

export const isAgreement = (input: string) => /^(yes|y|yep|yeah|ok|okay|correct|right|that'?s right|looks good)[.!]*$/i.test(input.trim().replace(/[’]/g, "'"));

const WORDS: Record<string, number> = { zero: 0, none: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };

function number(q: Question, low: string) {
  if (q.id === "usedWeeks" && low === "no") return "0";
  const m = low.replace(/(\d),(?=\d{3})/g, "$1").match(/^(?:about |around |roughly )?(\d+(?:\.\d+)?|[a-z]+)(?: ?(weeks?|hours?|hrs?))?$/);
  if (!m) return undefined;
  const n = /^\d/.test(m[1]) ? Number(m[1]) : WORDS[m[1]];
  if (n === undefined) return undefined;
  // "2 hours" is not an answer to a question about weeks.
  const asked = /how many weeks/i.test(q.ask) ? "w" : "h";
  if (m[2] && m[2][0] !== asked) return undefined;
  return String(n);
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
/** These dates have already happened, so a missing year can't be assumed to be the next one. */
const PAST = ["hireDate", "dischargeDate"];

function date(q: Question, low: string, today: string) {
  if (low === "today") return today;
  let y: number | undefined, m: number, d: number;
  let hit;
  if ((hit = low.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/))) [y, m, d] = [Number(hit[1]), Number(hit[2]) - 1, Number(hit[3])];
  else if ((hit = low.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?$/))) [m, d, y] = [Number(hit[1]) - 1, Number(hit[2]), hit[3] ? Number(hit[3]) : undefined];
  else if ((hit = low.match(/^([a-z]{3,9})\.? (\d{1,2})(?:st|nd|rd|th)?(?:,? (\d{4}))?$/))) [m, d, y] = [MONTHS.indexOf(hit[1].slice(0, 3)), Number(hit[2]), hit[3] ? Number(hit[3]) : undefined];
  else return undefined;
  if (y === undefined && PAST.includes(q.id)) return undefined;
  const make = (year: number) => toIso(new Date(Date.UTC(year, m, d)));
  const thisYear = parse(today).getUTCFullYear();
  const iso = y !== undefined ? make(y) : make(thisYear) < today ? make(thisYear + 1) : make(thisYear);
  const back = parse(iso);
  return m >= 0 && back.getUTCMonth() === m && back.getUTCDate() === d ? iso : undefined;
}

const SAME: [RegExp, string][] = [
  [/^(y|yeah|yep)$/, "yes"],
  [/^(n|nope)$/, "no"],
  [/^(my )?(mom|mum|mother|dad|father)$/, "parent"],
  [/^(my )?(wife|husband)$/, "spouse"],
  [/^(my )?(son|daughter|kid)$/, "child"],
  [/^(unsure|i'm not sure|i don't know)$/, "not sure"],
];

const bare = (s: string) => s.toLowerCase().replace(/[’]/g, "'").replace(/^(my|a|an) /, "");

function choice(q: Question, low: string) {
  const said = bare(SAME.find(([re]) => re.test(low))?.[1] ?? low);
  const options = q.options!;
  const exact = options.find((o) => bare(o.label) === said || o.value === said);
  if (exact) return exact.value;
  if (said.length < 3) return undefined;
  const word = new RegExp(`(^|[^a-z])${said.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}($|[^a-z])`);
  const near = options.filter((o) => word.test(bare(o.label)));
  return near.length === 1 ? near[0].value : undefined;
}
