// Pure helpers for the room admin (shared by the v1 and r2 admin panels).
import type { GameSlug } from "@/lib/types";
import { addDays } from "@/lib/analytics/dates";

export interface AdminPlayer {
  id: string;
  slug: string;
  name: string;
  color: string;
  avatarInitials: string;
  joinedAt: string;
  submissions: number;
}

export interface DisabledGame {
  slug: GameSlug;
  from: string;
}

export interface AdminRoom {
  code: string;
  name: string;
  disabledGames: DisabledGame[];
}

export const ADMIN_COLORS = ["#E6EB5E", "#FF8A3D", "#E3CDBE", "#6FA8DC", "#8A8C45", "#F2A7C3", "#5CC8B0", "#B79CF5", "#B8794F"];

export interface GameTracking {
  /** Switched off already (counts nothing today). */
  off: boolean;
  /** Switched off from tomorrow. */
  stopsSoon: boolean;
  /** What the switch shows: off now or about to be. */
  shownOff: boolean;
  /** Since when it has been off (when `off`). */
  since?: string;
}

export function gameTracking(disabled: DisabledGame[], slug: string, todayDate: string): GameTracking {
  const entry = disabled.find((d) => d.slug === slug);
  const off = Boolean(entry && entry.from <= todayDate);
  const stopsSoon = Boolean(entry && entry.from > todayDate);
  return { off, stopsSoon, shownOff: off || stopsSoon, since: off ? entry!.from : undefined };
}

/** "Off from the start" / "Off since 2026-11-18" for a game that is already off. */
export function offSinceLabel(since: string): string {
  return since <= "2000-01-01" ? "Off from the start" : `Off since ${since}`;
}

/** The disabledGames list after switching `slug` on (drop its entry) or off (counts until today, off from tomorrow). */
export function nextDisabledGames(disabled: DisabledGame[], slug: GameSlug, todayDate: string, turnOn: boolean): DisabledGame[] {
  const rest = disabled.filter((d) => d.slug !== slug);
  return turnOn ? rest : [...rest, { slug, from: addDays(todayDate, 1) }];
}
