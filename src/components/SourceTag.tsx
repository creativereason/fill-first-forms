import type { Source } from "../lib/types";

const TAGS: Record<Source, { label: string; tone: string }> = {
  record: { label: "From your record", tone: "border-violet-200 bg-violet-50 text-violet-800" },
  said: { label: "From your words", tone: "border-blue-200 bg-blue-50 text-blue-800" },
  assumed: { label: "Guessed — check this", tone: "border-amber-300 bg-amber-50 text-amber-900" },
  you: { label: "Your answer", tone: "text-muted-foreground" },
};

export function SourceTag({ source }: { source?: Source }) {
  if (!source) return null;
  const t = TAGS[source];
  return <span className={`inline-block rounded-full border px-2 py-0.5 text-[11px] whitespace-nowrap ${t.tone}`}>{t.label}</span>;
}
