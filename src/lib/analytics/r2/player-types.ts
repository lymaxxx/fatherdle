import type { R2PlayerRef } from "./types";

/**
 * Payload of `/api/league?v=2&view=player&player=<id>` (`r2.player`). Lean: everything the Players page draws.
 * Every block is `null` when it did not clear its data gate (the page then leaves it out).
 */

export interface R2PlayerRailItem {
  player: R2PlayerRef;
  /** "14 games · 3 wins" (this week) or "no games yet". */
  sub: string;
  /** This week's points; null = nothing posted this week. */
  points: number | null;
  you: boolean;
}

export interface R2PlayerHero {
  player: R2PlayerRef;
  /** Up to three chips; empty when nothing clears its gate. */
  strengths: string[];
  /** Last 14 days (dates, oldest first) with the day place per day. null = no result that day. */
  days: string[];
  places: (number | null)[];
  /** The day place is shared with someone else ("=1"). */
  tied: boolean[];
  /** Posted that day but nothing counted: drawn greyed out and without a number. */
  dim: boolean[];
  /** This week's finish. place = "2ND" / "=1ST" (tied); null when nothing posted yet this week. */
  week: { place: string | null; points: number | null };
  /** Days in a row finished 1st on a Qualified day, ending today (or yesterday while today is still open). */
  streak: number;
  /** Results ever posted (new-player state). */
  results: number;
}

export interface R2PlayerFinish {
  sentence: string | null;
  columns: { label: string; place: number | null; tied: boolean; live: boolean }[];
}

export interface R2PlayerShowing {
  sentence: string;
  /** Capsules left to right: a run of played days, or a gap of missed days. */
  runs: { kind: "on" | "off"; n: number }[];
  /** The latest runs: "9" + "days, 1-9 Nov". */
  summary: { n: number; label: string; live: boolean }[];
}

export type R2PlayerVisual =
  | { kind: "curve"; mean: number; sd: number; avgLabel: string; minLabel: string; maxLabel: string }
  | { kind: "bins"; bins: { label: string; count: number }[] };

export interface R2PlayerGameCard {
  slug: string;
  name: string;
  /** Game colour (panel colour). */
  color: string;
  /** One of the player's best three games: filled in the game colour. */
  best: boolean;
  /** Qualified days won (0 hides the chip). */
  wins: number;
  /** Average as a big number ("871", "3.6", "21.1k"). */
  big: string;
  /** "avg of 1,000", "avg guesses". */
  unit: string;
  visual: R2PlayerVisual | null;
  /** Footer line ("Top 2 on 11 of 14 days", "Never failed this month"); "" when nothing clears its gate. */
  note: string;
}

export interface R2PlayerGames {
  /** "Last 30 days · best at MapTap, GeoGuessr and Wordle". */
  sentence: string;
  cards: R2PlayerGameCard[];
  /** "Not played in the last 30 days: Poople, Metrodle and Noillirk" ("" when they played everything). */
  unplayed: string;
}

export interface R2PlayerLow {
  title: string;
  text: string;
  cards: { slug: string; name: string; color: string; score: string; note: string }[];
}

export interface R2PlayerPage {
  /** The id that was asked for. */
  id: string;
  /** ok = full page; new = fewer than 5 results; unknown = no such player. */
  state: "ok" | "new" | "unknown";
  rail: R2PlayerRailItem[];
  hero: R2PlayerHero | null;
  finish: R2PlayerFinish | null;
  showing: R2PlayerShowing | null;
  games: R2PlayerGames | null;
  low: R2PlayerLow | null;
}

// Fills the (empty) `R2Player` slot of `R2Payload` without touching types.ts.
declare module "./types" {
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  interface R2Player extends R2PlayerPage {}
}
