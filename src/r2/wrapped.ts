import { WRAPPED } from "@/r2/tokens";

export type WrappedVisibility = "hidden" | "locked" | "open";
export type WrappedForce = "open" | "locked" | null;

function dayNumber(iso: string): number {
  return Math.floor(Date.parse(`${iso}T00:00:00Z`) / 86400000);
}

/**
 * Whether the Wrapped pill shows for `todayDate` (YYYY-MM-DD, the app's "today").
 * Teaser (locked, with a countdown) from Dec 24, open Dec 31 - Jan 31, hidden otherwise.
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

/** Reads ?wrapped= from a query string: "1"/"open" forces open, "locked" forces the locked pill. */
export function wrappedForceFromSearch(search: string): WrappedForce {
  const v = new URLSearchParams(search).get("wrapped");
  if (v === "1" || v === "open") return "open";
  if (v === "locked") return "locked";
  return null;
}
