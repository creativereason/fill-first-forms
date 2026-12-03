export type Answers = Record<string, string>;

/** Where an answer came from. `assumed` is a guess the person has to confirm. */
export type Source = "record" | "said" | "assumed" | "you";

export type Sources = Record<string, Source>;

export type Kind = "choice" | "text" | "email" | "tel" | "number" | "date";

export interface Option {
  value: string;
  label: string;
}

export type SectionId = "you" | "eligibility" | "reason" | "details" | "timing" | "pay" | "contact";

export interface Question {
  id: string;
  section: SectionId;
  /** Short name, used in the form and on review. */
  label: string;
  /** The same question in plain words, used one at a time. */
  ask: string;
  kind: Kind;
  options?: Option[];
  help?: string;
  /** Section of 29 CFR 825 that makes this question matter. */
  cite?: string;
  /** An employer's HR system would normally already know this. */
  onRecord?: boolean;
  /** Only asked when this returns true. */
  when?: (a: Answers) => boolean;
}

export const SECTIONS: { id: SectionId; title: string; blurb: string }[] = [
  { id: "you", title: "You", blurb: "Who is asking." },
  { id: "eligibility", title: "Your job", blurb: "What decides whether FMLA applies." },
  { id: "reason", title: "Reason", blurb: "This choice decides what comes next." },
  { id: "details", title: "Details", blurb: "Only the questions your reason needs." },
  { id: "timing", title: "Timing", blurb: "When, and how you need the time." },
  { id: "pay", title: "Pay and benefits", blurb: "Money and coverage while you are out." },
  { id: "contact", title: "Contact", blurb: "How HR reaches you." },
];
