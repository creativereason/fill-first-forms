/**
 * The human first line of a reply. These sentences are written ahead of time,
 * so they work without a model. When in doubt about whether news is good, say
 * nothing: a wrong "Congratulations!" is far worse than none.
 */
const LOSS = /\b(miscarr\w*|still ?born|still ?birth|passed away|died|death|funeral|(lost|losing) (the|our|my|a) (baby|pregnancy|child|son|daughter|wife|husband|spouse|mom|mum|mother|dad|father|parent))\b/i;
const WORRY = /\b(nicu|intensive care|premature\w*|preemie|complications?|emergency|surgery|hospital\w*|sick|ill|illness|injur\w*|fell through|disrupt\w*|lost|loss)\b/i;

export function acknowledge(words: string, reason: string | undefined) {
  if (LOSS.test(words)) return "I’m so sorry.";
  if (reason === "birth" || reason === "placement") return WORRY.test(words) ? undefined : "Congratulations!";
  if (reason === "own-health") return "I’m sorry you’re dealing with that.";
  if (reason === "family-health" || reason === "military-care") return "I’m sorry to hear that.";
  return undefined;
}
