import { WRAPPED } from "@/r2/tokens";

export type WrappedVisibility = "hidden" | "locked" | "open";
export type WrappedForce = "open" | "locked" | null;

function dayNumber(iso: string): number {
  return Math.floor(Date.parse(`${iso}T00:00:00Z`) / 86400000);
}

/**
 * Whether the Wrapped pill shows for `todayDate` (YYYY-MM-DD, the app's "today").
 * Teaser (locked, with a countdown) from Oct 20, open 1 Nov - 31 Dec, hidden otherwise.
 * `force` (from ?wrapped=1 / ?wrapped=locked) overrides the dates.
 */
export function wrappedVisibility(todayDate: string, force: WrappedForce = null): WrappedVisibility {
  if (force) return force;
  const t = dayNumber(todayDate);
  if (Number.isNaN(t)) return "hidden";
  if (t >= dayNumber(WRAPPED.openFrom) && t <= dayNumber(WRAPPED.openUntil)) return "open";
  if (t >= dayNumber(WRAPPED.teaserFrom) && t < dayNumber(WRAPPED.openFrom)) return "locked";
  return "hidden";
}

/** "6D 14H" until the open date (midnight local). Uses the clock when today is the real today, else whole days. */
export function wrappedCountdown(todayDate: string, now: Date = new Date()): string {
  const days = Math.max(0, dayNumber(WRAPPED.openFrom) - dayNumber(todayDate));
  const realToday = now.toISOString().slice(0, 10) === todayDate;
  if (!realToday) return `${days}D`;
  const open = new Date(`${WRAPPED.openFrom}T00:00:00`);
  const ms = Math.max(0, open.getTime() - now.getTime());
  const d = Math.floor(ms / 86400000);
  const hrs = Math.floor((ms % 86400000) / 3600000);
  return `${d}D ${hrs}H`;
}

/**
 * Phone dock countdown: "12d 04h" until the open date (midnight local); below 24h "5h 12m".
 * The time of day comes from `now`, the date from `todayDate`, so a pinned FATHERDLE_TODAY still ticks.
 */
export function wrappedOpensIn(todayDate: string, now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  const cur = new Date(`${todayDate}T${pad(now.getHours())}:${pad(now.getMinutes())}:00`);
  const open = new Date(`${WRAPPED.openFrom}T00:00:00`);
  const mins = Number.isNaN(cur.getTime()) ? 0 : Math.max(0, Math.floor((open.getTime() - cur.getTime()) / 60000));
  const d = Math.floor(mins / 1440);
  const h = Math.floor((mins % 1440) / 60);
  if (d >= 1) return `${d}d ${pad(h)}h`;
  return `${h}h ${pad(mins % 60)}m`;
}

/** Reads ?wrapped= from a query string: "1"/"open" forces open, "locked" forces the locked pill. */
export function wrappedForceFromSearch(search: string): WrappedForce {
  const v = new URLSearchParams(search).get("wrapped");
  if (v === "1" || v === "open") return "open";
  if (v === "locked") return "locked";
  return null;
}
