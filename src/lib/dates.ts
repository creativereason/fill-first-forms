/** Calendar dates as `YYYY-MM-DD`, worked in UTC so no time zone shifts a day. */
export function parse(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function toIso(date: Date) {
  return date.toISOString().slice(0, 10);
}

export function todayIso(now = new Date()) {
  return toIso(new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())));
}

export function addDays(iso: string, days: number) {
  const d = parse(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return toIso(d);
}

/** Skips weekends. Holidays are not modelled. */
export function addBusinessDays(iso: string, days: number) {
  let out = iso;
  let left = days;
  while (left > 0) {
    out = addDays(out, 1);
    const day = parse(out).getUTCDay();
    if (day !== 0 && day !== 6) left -= 1;
  }
  return out;
}

export function daysBetween(from: string, to: string) {
  return Math.round((parse(to).getTime() - parse(from).getTime()) / 86_400_000);
}

export function monthsBetween(from: string, to: string) {
  const a = parse(from);
  const b = parse(to);
  const months = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + b.getUTCMonth() - a.getUTCMonth();
  return b.getUTCDate() < a.getUTCDate() ? months - 1 : months;
}

export function pretty(iso: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  return parse(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}
