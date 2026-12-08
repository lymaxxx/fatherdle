import type { R2PlayerRef } from "./types";

/**
 * Types of `r2.stats` (`view=stats`). Kept in their own file; `R2Stats` in types.ts is an empty interface
 * that this file fills through declaration merging, so the shared file needs no edit here.
 */

export type R2StatsPeriod = "today" | "week" | "month" | "all";
export type R2BlockSize = "large" | "tall" | "wide" | "small" | "band";

export interface R2StatsGame {
  slug: string;
  name: string;
  /** Panel colour of the game. */
  color: string;
}

/** Date label pieces so the client never parses dates. */
export interface R2StatsDay {
  date: string;
  /** MON ... SUN */
  dow: string;
}

export interface R2DayLeaderData {
  leaders: R2PlayerRef[];
  points: number;
  /** Points the runner-up is behind (null when level or alone). */
  gap: number | null;
  runnerUp: R2PlayerRef | null;
  gamesWon: number;
  counted: number;
  total: number;
  final: boolean;
  /** "leads the day" / "won the day" / "are joint leaders" with the tail "· Alex is 2 behind". */
  verdict: string;
}

export interface R2StillToPlayData {
  waiting: { player: R2PlayerRef; posted: number; text: string }[];
  open: { slug: string; name: string; have: number; need: number }[];
  moreOpen: number;
}

export interface R2ClosestData {
  game: R2StatsGame;
  date: string;
  dow: string;
  first: { player: R2PlayerRef; result: string };
  second: { player: R2PlayerRef; result: string };
  tied: boolean;
  gapText: string;
}

export interface R2BestResultData {
  player: R2PlayerRef;
  game: R2StatsGame;
  score: string;
  /** "/ 1,000" */
  of: string;
  record: "alltime" | "personal" | null;
}

export interface R2CleanSweepsData {
  items: { player: R2PlayerRef; game: R2StatsGame; text: string }[];
}

export interface R2RaceData {
  days: R2StatsDay[];
  /** Place per day (null = hadn't played yet). Sorted by final place. */
  rows: { player: R2PlayerRef; places: (number | null)[] }[];
  leaderIds: string[];
  /** Index of the day the leader took the lead for good (0 = from the start), null when level. */
  sinceIndex: number | null;
}

export interface R2GapData {
  leader: R2PlayerRef;
  winValue: number;
  chasers: { player: R2PlayerRef; gap: number; wins: number; text: string }[];
}

export interface R2LeadChangesData {
  count: number;
  changes: { date: string; dow: string; player: R2PlayerRef }[];
}

export interface R2BestDayData {
  winners: R2PlayerRef[];
  date: string;
  dayName: string;
  wins: number;
  counted: number;
  games: R2StatsGame[];
}

export interface R2MvpGameData {
  player: R2PlayerRef;
  game: R2StatsGame;
  points: number;
  tiedWith: string | null;
}

export interface R2RunsData {
  runs: { player: R2PlayerRef; days: number; kind: "wins" | "played"; game: R2StatsGame | null; text: string }[];
}

export interface R2MostPlayedData {
  games: (R2StatsGame & { count: number })[];
}

export interface R2GameFocusData {
  game: R2StatsGame;
  rows: { player: R2PlayerRef; wins: number }[];
  days: number;
}

export interface R2WeeksWonData {
  weeks: { id: string; number: number; label: string; champions: R2PlayerRef[]; live: boolean }[];
  wins: { player: R2PlayerRef; count: number }[];
  finished: number;
}

export interface R2FormData {
  days: R2StatsDay[];
  /** `tied` marks the days a place was shared (shown as "=1"). */
  rows: { player: R2PlayerRef; avg: number; places: (number | null)[]; tied: boolean[] }[];
}

export interface R2AvgFinishData {
  /** "week" = average of weekly finishes. */
  basis: "week";
  rows: { player: R2PlayerRef; avg: number; podiums: number; weeks: number }[];
  max: number;
}

export interface R2ImprovedData {
  /** More than one when the climb is level. */
  players: R2PlayerRef[];
  delta: number;
  from: number;
  to: number;
  sinceLabel: string;
}

export interface R2GameBestData {
  rows: { player: R2PlayerRef; game: R2StatsGame; wins: number }[];
}

export interface R2ShowsUpData {
  /** One entry per calendar day of the window. */
  days: { date: string; day: number }[];
  rows: { player: R2PlayerRef; played: boolean[]; total: number; longest: number }[];
}

export interface R2PairData {
  a: R2PlayerRef;
  b: R2PlayerRef;
  aWins: number;
  bWins: number;
  level: number;
  shared: number;
}

export interface R2RivalriesData {
  pairs: R2PairData[];
}

export interface R2ConsistentData {
  rows: { player: R2PlayerRef; places: number[]; tied: boolean[]; within: number; median: number }[];
}

export interface R2PersonalBestsData {
  total: number;
  items: { player: R2PlayerRef; game: R2StatsGame; result: string; dow: string; date: string }[];
}

export interface R2StrongestData {
  /** More than one when the top mark is shared. */
  players: R2PlayerRef[];
  game: R2StatsGame;
  wins: number;
  days: number;
  /** The best of everyone else, for the runner-up line. */
  next: { player: R2PlayerRef; game: R2StatsGame; wins: number } | null;
}

export interface R2TrophyData {
  rows: { player: R2PlayerRef; wins: number; holder: boolean }[];
  weeks: number;
  holder: R2PlayerRef[];
  lead: number;
}

export interface R2ReignData {
  kind: "weeks" | "days";
  player: R2PlayerRef;
  n: number;
  /** "Jun-Jul" */
  span: string;
  current: { player: R2PlayerRef; n: number; of: number } | null;
}

export interface R2RecordsData {
  items: {
    game: R2StatsGame;
    value: string;
    holder: R2PlayerRef;
    /** Everyone who reached the mark (holder first), at most three. */
    holders: R2PlayerRef[];
    date: string;
    dateLabel: string;
  }[];
}

export interface R2PersonasData {
  items: { player: R2PlayerRef; persona: string; why: string }[];
}

export interface R2AttendanceData {
  rows: { player: R2PlayerRef; days: number; longest: number }[];
  totalDays: number;
}

export interface R2StatsBlockMap {
  "day-leader": R2DayLeaderData;
  "still-to-play": R2StillToPlayData;
  "photo-finish": R2ClosestData;
  "best-result": R2BestResultData;
  "clean-sweeps": R2CleanSweepsData;
  race: R2RaceData;
  "gap-to-top": R2GapData;
  "lead-changes": R2LeadChangesData;
  "best-day": R2BestDayData;
  "mvp-game": R2MvpGameData;
  "on-a-run": R2RunsData;
  "closest-game": R2ClosestData;
  "most-played": R2MostPlayedData;
  "game-focus": R2GameFocusData;
  "weeks-won": R2WeeksWonData;
  form: R2FormData;
  "avg-finish": R2AvgFinishData;
  "most-improved": R2ImprovedData;
  "game-of-month": R2GameBestData;
  "shows-up": R2ShowsUpData;
  rivalry: R2RivalriesData;
  "most-consistent": R2ConsistentData;
  "personal-bests": R2PersonalBestsData;
  strongest: R2StrongestData;
  "trophy-cabinet": R2TrophyData;
  "longest-reign": R2ReignData;
  "records-wall": R2RecordsData;
  "signature-games": R2GameBestData;
  "rivalries-table": R2RivalriesData;
  personas: R2PersonasData;
  attendance: R2AttendanceData;
}

export type R2StatsBlockId = keyof R2StatsBlockMap;

export type R2StatsBlock = {
  [K in R2StatsBlockId]: {
    id: K;
    title: string;
    /** The one plain sentence with the takeaway. */
    sentence: string;
    size: R2BlockSize;
    /** Fill colour hint (a data colour); null = surface. */
    color: string | null;
    data: R2StatsBlockMap[K];
  };
}[R2StatsBlockId];

export interface R2StatsLowData {
  /** The big numeral ("3"). */
  numeral: string;
  title: string;
  sentence: string;
}

export interface R2StatsBody {
  /** The rules the blocks follow (a custom range maps to the nearest preset). */
  period: R2StatsPeriod;
  requested: string;
  start: string;
  end: string;
  /** The period still running (live wording). */
  live: boolean;
  subline: string;
  /** Subline for the phone (no count of games). */
  sublineShort: string;
  /** Hero colour of the period. */
  color: string;
  days: number;
  counted: number;
  blocks: R2StatsBlock[];
  lowData: R2StatsLowData | null;
}

declare module "./types" {
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  interface R2Stats extends R2StatsBody {}
}
