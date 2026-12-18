import type { WrappedModel } from "../wrapped";
import type { DailyGameStanding, DatePeriod, GameSlug, Player, PlayerStandingRow, Submission } from "@/lib/types";
import type { LeaguesPayload } from "../feed";
import type { ResultModule } from "../cards";

/** Everything the r2 builders can see. Built once per /api/league?v=2 request from data the route already loaded. */
export interface R2Context {
  todayDate: string;
  players: Player[];
  /** All submissions, already filtered by each game's disabled-from date. */
  submissions: Submission[];
  period: DatePeriod;
  /** Games active on `date` for this room. */
  scope: (date: string) => GameSlug[];
  /** Games active today. */
  activeGames: GameSlug[];
  /** The player the page is about (query `playerId`; falls back to the first player). */
  playerId?: string;
  /** The player this device is signed in as (query `me`), for "you" strings. */
  meId?: string;
  /** Week the overview is about (query `week`): a Monday date or an id like 2026-W47. */
  week?: string;
  /** Room name and code, for the empty-room state. */
  room?: { name: string; code: string };
  gameSlug?: GameSlug;
  /** Feed request (`view=feed`): the day to show (default today) and an optional cap on items. */
  feed?: { date?: string; limit?: number };
  /** The view being asked for (`league` or none = the League page, `feed`). Gates which blocks are built. */
  view?: string;
  /** Today's standings / per-game standings when the route already computed them (saves a recompute). */
  todayStandings?: PlayerStandingRow[];
  todayGames?: DailyGameStanding[];
  /** Weekly leagues as the route already built them (previous = finished weeks, newest first). */
  leagues?: LeaguesPayload;
}

export interface R2PlayerRef {
  id: string;
  name: string;
  initials: string;
  color: string;
}

/** One row of a standings list (week, today or a finished week). */
export interface R2StandingRow {
  player: R2PlayerRef;
  /** Competition rank (ties share it). */
  rank: number;
  tied: boolean;
  /** null = nothing submitted yet (pending row). */
  points: number | null;
  /** Counted games the player took part in. */
  counted: number;
  /** Game wins (1st place in a counted game). */
  wins: number;
  /** Days won, Monday to Sunday (finished days only). Empty for the today view. */
  days: boolean[];
  daysWon: number;
  you: boolean;
}

export interface R2TimelineDay {
  date: string;
  /** MON ... SUN */
  dow: string;
  state: "past" | "today" | "future";
  /** Winner(s) of the day: one, several when tied, none when nobody scored. */
  winners: R2PlayerRef[];
  tied: boolean;
  points: number | null;
}

export interface R2Timeline {
  days: R2TimelineDay[];
  /** "5 of 9 counted · you're 2nd today" (the label before it is the weekday). */
  todayText: string;
  /** Phone version: "5/9 · you 2nd". */
  todayShort: string;
}

export interface R2GameLogger {
  player: R2PlayerRef;
  first: boolean;
  you: boolean;
  /** Finishing place (ties share it) and the shared result text ("942", "3/6"). */
  place: number;
  result: string;
}

export interface R2GameTile {
  slug: string;
  name: string;
  counts: boolean;
  submissionCount: number;
  totalPlayers: number;
  loggers: R2GameLogger[];
  nonPlayers: number;
}

export interface R2GamesToday {
  counted: number;
  total: number;
  /** "a game counts once half the active players post" */
  rule: string;
  tiles: R2GameTile[];
  quiet: { slug: string; name: string }[];
}

export interface R2PreviousLeague {
  id: string;
  number: number;
  startDate: string;
  endDate: string;
  label: string;
  /** Champion(s): more than one when the week ended level. */
  winners: R2PlayerRef[];
  points: number;
  /** Next two finishers (rank + player). */
  runnersUp: { rank: number; player: R2PlayerRef }[];
  /** My finish (null when I didn't play). */
  myPlace: number | null;
}

export interface R2MyRecord {
  wins: number;
  podiums: number;
  avgFinish: number;
  finishes: { id: string; number: number; place: number; live: boolean }[];
}

export interface R2Recap {
  weekId: string;
  number: number;
  champions: R2PlayerRef[];
  points: number;
  /** Lead over 2nd (0 when level). */
  margin: number;
  daysWon: number;
  runnersUp: { rank: number; player: R2PlayerRef }[];
}

export interface R2League {
  weekId: string;
  weekNumber: number;
  startDate: string;
  endDate: string;
  dayName: string;
  /** Days left after today. */
  daysToPlay: number;
  subline: string;
  /** No results have ever been posted in this room. */
  empty: boolean;
  room: { name: string; code: string; playerCount: number; gameCount: number };
  players: R2PlayerRef[];
  timeline: R2Timeline;
  week: { standings: R2StandingRow[]; leaderLine: string };
  today: { standings: R2StandingRow[]; leaderLine: string; subline: string };
  games: R2GamesToday;
  previous: R2PreviousLeague[];
  previousSentence: string;
  record: R2MyRecord | null;
  recap: R2Recap | null;
}

export interface R2WeekGrid {
  days: { date: string; dow: string }[];
  rows: { player: R2PlayerRef; places: (number | null)[] }[];
  sentence: string;
}

export interface R2WeekGameWinner {
  slug: string;
  name: string;
  winner: R2PlayerRef | null;
  daysWon: number;
}

export interface R2WeekRecord {
  slug: string;
  name: string;
  result: string;
  who: R2PlayerRef;
  day: string;
}

export interface R2Week {
  id: string;
  number: number;
  startDate: string;
  endDate: string;
  label: string;
  final: boolean;
  prevId: string | null;
  /** Next finished week; null when this is the last one (then `nextIsCurrent` may point at the live week). */
  nextId: string | null;
  nextIsCurrent: boolean;
  standings: R2StandingRow[];
  champions: R2PlayerRef[];
  championPoints: number;
  tie: boolean;
  headline: string;
  grid: R2WeekGrid;
  gameWinners: { sentence: string; items: R2WeekGameWinner[] };
  turningPoint: string;
  records: R2WeekRecord[];
  mine: { place: number; ordinal: string; text: string } | null;
}

export interface R2FeedDay {
  date: string;
  /** "Today" or MON ... SUN */
  dow: string;
  day: number;
  /** "NOVEMBER" (rail month headings). */
  month: string;
  /** Results posted that day. */
  count: number;
  /** Who scored most that day (null when nobody scored). */
  leader: R2PlayerRef | null;
  /** All players level on top, when two or more are (the rail draws a split dot). */
  tied?: R2PlayerRef[];
  today: boolean;
}

export interface R2FeedGameRef {
  slug: string;
  name: string;
  /** Panel colour of the result card. */
  color: string;
}

/** Bar under the graphic against a fixed maximum ("of 1,000"). `fill` is 0-1. */
export interface R2FeedBar {
  fill: number;
  label: string;
}

export interface R2FeedResult {
  kind: "result";
  id: string;
  /** Identifies the same pasted result across rooms (for "also remove from other rooms"). Only on your own results. */
  syncId?: string;
  at: string;
  player: R2PlayerRef;
  /** True when the result belongs to the signed-in player (`me`). */
  mine: boolean;
  game: R2FeedGameRef;
  /** Big number on the panel ("4/6", "918", "21,300", "1"). */
  score: string;
  /** Small text under the score before the place ("mistake", "hints"); "" mostly. */
  unit: string;
  placement: number | null;
  outOf: number;
  /** "2nd of 6 so far" (the "so far" suffix only on the day still running). */
  place: string;
  bar: R2FeedBar | null;
  module: ResultModule;
}

export interface R2FeedLead {
  kind: "lead";
  id: string;
  at: string;
  player: R2PlayerRef;
  text: string;
}

export type R2FeedItem = R2FeedResult | R2FeedLead;

export interface R2FeedDayLeader {
  player: R2PlayerRef;
  points: number;
  /** "Chris leads the day" / "Chris and Alex are level" / "Chris won the day". */
  title: string;
  /** "5 of 9 games counted · Alex 2 behind". */
  sub: string;
}

export interface R2FeedStandingRow {
  player: R2PlayerRef;
  rank: number;
  /** null = nothing posted that day. */
  points: number | null;
}

export interface R2Feed {
  date: string;
  today: boolean;
  /** "TODAY" or "TUE 24 NOV". */
  heading: string;
  /** "Thursday 26 Nov · 23 results so far". */
  subline: string;
  /** Results posted that day (before filters). */
  total: number;
  /** Day rail, newest first: days with results, plus today and the selected day. */
  days: R2FeedDay[];
  /** Items of the selected day, newest first; lead changes sit just above the result that caused them. */
  items: R2FeedItem[];
  leader: R2FeedDayLeader | null;
  standingsTitle: string;
  standings: R2FeedStandingRow[];
  /** Filters: games and players present that day with their result counts (most first). */
  games: (R2FeedGameRef & { count: number })[];
  players: (R2PlayerRef & { count: number })[];
  /** Pagination: items shown first and per "Show more". */
  pageSize: number;
}

export interface R2Stats {}
export interface R2Game {}
export interface R2Player {}

/** The `r2` object added to /api/league when `?v=2`. Keys are optional until their step lands. */
export interface R2Payload {
  league?: R2League;
  week?: R2Week;
  feed?: R2Feed;
  stats?: R2Stats;
  game?: R2Game;
  player?: R2Player;
  wrapped?: WrappedModel;
}
