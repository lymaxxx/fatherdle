import type { R2PlayerRef } from "./types";

/**
 * Payload of `/api/league?v=2&view=game&game=<slug>` (`r2.game`). Lean on purpose: everything the Games page draws,
 * nothing else. Every block is `null` when it did not clear its data gate (the page then leaves it out).
 */

export interface R2GameRailItem {
  slug: string;
  name: string;
  /** Phone strip title under the icon. */
  short: string;
  /** "counts · you 2nd", "pending", "no results yet" (empty for a game that is not tracked). */
  sub: string;
  counts: boolean;
}

export interface R2GameRing {
  segments: { label: string; value: number; color: string }[];
  /** Leader's share of the wins ("41%"). */
  centre: string;
  /** "Alex's wins" / "Alex & Maya" / "Joint lead". */
  caption: string;
  /** The period the ring covers ("Last 30 days"). */
  span: string;
}

export interface R2GameHero {
  sentence: string;
  status: { tone: "counts" | "pending" | "quiet" | "off"; label: string };
  /** "5 rounds · max 1,000" or the tracking note for a game that is not tracked. */
  meta: string;
  ring: R2GameRing | null;
}

export interface R2GameTodayPanel {
  player: R2PlayerRef;
  you: boolean;
  /** Big number ("918", "3/6"). */
  score: string;
  unit: string;
  /** "1st today". */
  place: string;
}

export interface R2GameToday {
  panels: R2GameTodayPanel[];
  /** "Sam and Jo posted too · Dan still to play" ("" when there is nothing to add). */
  note: string;
}

export interface R2GameAverageRow {
  player: R2PlayerRef;
  you: boolean;
  /** Text at the end of the bar ("871", "3.9"). */
  label: string;
  /** 0-1 bar length. */
  fill: number;
}

export interface R2GameAverage {
  /** Fixed maximum of the game when it has one ("out of 1,000" on the phone title). */
  maxLabel: string | null;
  caption: string;
  rows: R2GameAverageRow[];
}

export interface R2GameOutOfMax {
  title: string;
  sentence: string;
  /** Axis ticks left to right (flipped for lower-is-better games so better is always on the right). */
  ticks: { value: number; label: string; pct: number }[];
  dots: { player: R2PlayerRef; you: boolean; label: string; pct: number }[];
  group: { label: string; pct: number };
}

export interface R2GameRounds {
  title: string;
  caption: string | null;
  rows: { label: string; display: string; fill: number }[];
}

export interface R2GameHistoryRow {
  player: R2PlayerRef;
  you: boolean;
  /** One place per day (1 = first). null = no result that day. */
  places: (number | null)[];
  /** Per day: the place is shared with another player (drawn "=1"). */
  tied: boolean[];
}

export interface R2GameHistory {
  /** The one takeaway ("" when no counted day gives one). */
  sentence: string;
  /** Dates (YYYY-MM-DD), oldest first; the last one is today (or the last result day of a game that is not tracked). */
  days: string[];
  /** Per day: the game counted (a Qualified day). Days that did not count are drawn faded. */
  counted: boolean[];
  rows: R2GameHistoryRow[];
  /** Players left out of the strip. */
  more: number;
}

export interface R2GameRecord {
  label: string;
  value: string;
  who: R2PlayerRef;
  /** "9 Aug". */
  date: string;
  /** "+3 more" when others share the mark. */
  extra: string | null;
  /** Set this week (and the game has history): the page pins a sticker on the block. */
  fresh: boolean;
}

export type R2GameSpecial =
  | {
      kind: "distribution";
      title: string;
      sentence: string;
      bins: { label: string; count: number; highlight?: boolean }[];
    }
  | {
      kind: "connections";
      title: string;
      sentence: string;
      mistakes: { label: string; count: number; highlight?: boolean }[];
      /** Colours in the order they are usually solved. */
      order: { colour: "yellow" | "green" | "blue" | "purple"; avg: string }[];
    }
  | {
      kind: "ladder";
      title: string;
      sentence: string;
      rows: { player: R2PlayerRef; you: boolean; value: string; date: string }[];
    }
  | {
      /** One row per player with a big value and a small detail line (PaintSwirl puzzles, Langle levels, Chainle beat %). */
      kind: "players";
      title: string;
      sentence: string;
      rows: { player: R2PlayerRef; you: boolean; value: string; detail: string }[];
    };

export interface R2GamePage {
  slug: string;
  name: string;
  short: string;
  /** Panel colour of the hero (the game colour). */
  color: string;
  /** ok = full page; low = played on fewer than 5 days; off = the room no longer tracks it; unknown = no such game. */
  state: "ok" | "low" | "off" | "unknown";
  rail: { active: R2GameRailItem[]; off: R2GameRailItem[] };
  hero: R2GameHero;
  /** Banner above the hero ("This room doesn't track Flagle"). */
  banner: { title: string; sub: string } | null;
  /** Low-data state: the sentence in the dashed box. */
  lowText: string | null;
  today: R2GameToday | null;
  average: R2GameAverage | null;
  outOfMax: R2GameOutOfMax | null;
  rounds: R2GameRounds | null;
  history: R2GameHistory | null;
  records: R2GameRecord[] | null;
  special: R2GameSpecial | null;
}

// Fills the (empty) `R2Game` slot of `R2Payload` without touching types.ts.
declare module "./types" {
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  interface R2Game extends R2GamePage {}
}
