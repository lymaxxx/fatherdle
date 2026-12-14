/**
 * Share-card data models (server side, pure).
 *
 * Every card builder takes the raw league data and returns a plain JSON model. ALL copy (sentences,
 * verdict badge lines, labels) is produced here so the renderers stay dumb. Blocks that fail their
 * period/data gate are `null` (or an empty array), never a placeholder.
 *
 * Gates (documented in one place):
 *   streak            >= 3 consecutive days in one game, running up to the end of the week
 *   signature game    >= 3 days played AND >= 1 won in that game within the week
 *   rival             >= 4 shared days (both players had a result)
 *   persona           >= 10 days played in the period
 *   PB                a personal best set inside the period (with >= 3 earlier results to beat)
 *   special slot      >= 5 results of the game in the period
 *   record burst      a new best of all earlier results by anyone (>= 5 of them), set in the period
 */
import { ACTIVE_GAME_SLUGS, gameOf } from "../constants";
import type { DailyGameStanding, GameSlug, Player, PlayerStandingRow, Submission } from "../types";
import { geoguessrBarRounds, whenographyRawYears } from "./rounds";
import { addDays, formatDateRangeLabel, formatSingleDateShort, listDatesInRange, mondayOf, resolveDatePeriod } from "./dates";
import {
  calculateAllDailyStandings,
  calculateLeagueStandings,
  calculateTimeSeries,
  compareGameSubmissions,
  gamesOnDate,
  type GameScope,
} from "./engine";

// ---------------------------------------------------------------------------------------------
// Public model types
// ---------------------------------------------------------------------------------------------

export type CardState = "empty" | "low" | "live" | "final";

export interface CardCommon {
  state: CardState;
  /** True while the period is still running (independent of `state`, which "low"/"empty" can override). */
  isLive: boolean;
  tied: boolean;
  metaLeft: "FATHERDLE";
  metaRight: string;
}

export interface CardInput {
  submissions: Submission[];
  players: Player[];
  todayDate: string;
  /** Games counted per date (a room's disabled-from list). Default: the whole catalogue. */
  scope?: GameScope;
}

export type ModuleTag = "NEW BEST" | "FAIL" | "PURPLE FIRST" | "UNSOLVED";
export type ConnectionsColour = "yellow" | "green" | "blue" | "purple";

export type ResultModuleData =
  | { kind: "wordle"; rows: string[]; solved: boolean; guesses: number | null }
  | { kind: "attempts"; guesses: number | null; solved: boolean; max: number }
  | { kind: "maptap"; rounds: number[]; total: number }
  /** Geocrumble: crumbs used per puzzle (fewer is better), out of 3,000 in total. */
  | { kind: "crumbs"; pieces: number[]; solved: boolean[]; total: number; maxTotal: number }
  /** Chainle: one chain link per round, coloured by the round's square (G/Y/O/R/W); total out of rounds x 1,000. */
  | { kind: "chain"; squares: string[]; total: number; maxTotal: number; beat: number | null }
  /** Langle: every level of the paste, hardest first. */
  | { kind: "langle"; levels: Array<{ level: number; guesses: number | null; accuracy: number; grid: string[] }> }
  | {
      kind: "rounds";
      rounds: number[];
      roundMax: number;
      total: number;
      maxTotal: number;
      /** Older shares carry no per-round points: rounds estimated from the coloured bars (cells x 500). */
      estimatedRounds?: number[];
    }
  | {
      kind: "yearsOff";
      yearsOff: number[];
      total: number;
      maxTotal: number;
      avgYearsOff: number | null;
      /** Rounds read from the share text when the result was saved without round metadata. */
      rawYearsOff?: number[];
    }
  | {
      kind: "connections";
      solveOrder: ConnectionsColour[];
      /** Every guess row of the share, solved or not (mixed colours = a mistake). */
      rows?: ConnectionsColour[][];
      mistakes: number;
      groups: number;
      purpleFirst: boolean;
    }
  | { kind: "strands"; dots: Array<"word" | "spangram" | "hint">; hints: number; spangramAt: number | null }
  | { kind: "catfishing"; correct: number; of: number; /** Per question in order: true = right. */ results?: boolean[] }
  | { kind: "flagments"; points: number; peeks: number; solved: boolean }
  | {
      kind: "flagcognito";
      points: number;
      outOf: number;
      taps: number[];
      /** Every flag of the share in order; taps null = not found. */
      flags?: Array<{ taps: number | null }>;
    }
  | { kind: "huedle"; moves: number; par: number | null; starScore?: number | null; maxScore?: number | null; time?: string | null }
  | { kind: "openEnded"; value: number; unit: string; dayBest: number; place: number; isBest: boolean }
  | {
      kind: "poople";
      guesses: number;
      par: number | null;
      place: number;
      top3: Array<{ name: string; value: string }>;
      /** The player's own grid, one string per guess: "x" empty cell, "g" filled cell. */
      grid?: string[];
    }
  | { kind: "composite"; points: number; parts: Array<{ label: string; value: number }> }
  | { kind: "plain" };

export interface ResultModule {
  slug: GameSlug;
  short: string;
  /** e.g. "WORDLE · 3/6" (max 24 chars). */
  label: string;
  /** The result as the app shows it ("3/6", "872", "No hints"). */
  display?: string;
  tag?: ModuleTag;
  place: number;
  data: ResultModuleData;
}

export interface TodayWinner {
  slug: GameSlug;
  short: string;
  playerId: string;
  name: string;
  color: string;
  initial: string;
  /** Winner's result as the app shows it ("3/6"). */
  display: string;
  /** Winner's result module, only set when 3 or fewer games count (group scope). */
  module?: ResultModule;
}

export interface TodayPlaceRow {
  place: number;
  /** "1ST", "2ND"... */
  label: string;
  games: Array<{ slug: GameSlug; short: string }>;
}

export interface TodayTableRow {
  rank: number;
  playerId: string;
  name: string;
  initial: string;
  color: string;
  points: number;
  /** Games won today (stands in for days-won dots on a single day). */
  gamesWon: number;
}

export interface TodayCard extends CardCommon {
  kind: "today";
  scope: "player" | "group";
  date: string;
  /** Hero name. Group + tie: names joined with " & ". Group + empty: "Nobody yet". */
  name: string;
  names: string[];
  playerId: string | null;
  playerColor: string;
  /** Two badge lines, or null when empty. */
  verdict: [string, string] | null;
  sentence: string;
  /** Day place of the hero (competition rank among players who played), null when none. */
  place: number | null;
  points: number;
  gamesWon: number;
  gamesCounted: number;
  byPlace: TodayPlaceRow[];
  modules: ResultModule[];
  moreCount: number;
  table: TodayTableRow[];
  /** Games nobody has submitted yet today (live/empty only). Games with submissions that have not qualified are not listed. */
  openGames: Array<{ slug: GameSlug; short: string }>;
  /** Group scope: the winner of each counted game, in game order. */
  winners: TodayWinner[];
}

export interface WeekDayPoints {
  day: string;
  date: string;
  points: number;
  isBest: boolean;
  future: boolean;
}

export interface WeekCard extends CardCommon {
  kind: "week";
  weekNumber: number;
  weekStart: string;
  weekEnd: string;
  playerId: string;
  name: string;
  playerColor: string;
  /** "1ST"... or "" when empty. */
  placeLabel: string;
  verdict: [string, string] | null;
  sentence: string;
  points: number;
  pointsByDay: WeekDayPoints[];
  /** Points represented by one dot. */
  dotStep: number;
  streak: { n: number; slug: GameSlug; label: string } | null;
  signature: { slug: GameSlug; short: string; won: number; played: number; caption: string } | null;
}

export interface CalendarDay {
  date: number;
  /** 1..n finishing place that day, "missed" = no results, "blank" = before the player's first result, null = played but nobody scored. */
  place: number | "missed" | "blank" | null;
}

export interface MonthCard extends CardCommon {
  kind: "month";
  period: "month" | "all";
  playerId: string;
  name: string;
  playerColor: string;
  persona: { lines: string[] } | null;
  sentence: string;
  pb: { text: string } | null;
  calendar: {
    monthLabel: string;
    /** 0 = Monday (calendar columns are M T W T F S S, matching the league weeks). */
    firstWeekday: number;
    days: CalendarDay[];
    counts: { first: number; second: number; third: number; fourthPlus: number };
  } | null;
  /** All-time only: one entry per completed league week; place = podium place (1-3) or null. */
  trophies: Array<{ weekLabel: string; place: number | null }> | null;
  rival: {
    playerId: string;
    name: string;
    color: string;
    initial: string;
    won: number;
    lost: number;
    shared: number;
  } | null;
  weeksWon: number;
  weeksPlayed: number;
}

export interface LeagueRow {
  rank: number;
  playerId: string;
  name: string;
  initial: string;
  color: string;
  points: number;
  daysWon: number;
  daysTotal: number;
}

export interface LeagueCard extends CardCommon {
  kind: "league";
  weekNumber: number;
  weekStart: string;
  weekEnd: string;
  /** "CHAMPION" / "JOINT CHAMPIONS" (final), "LEADER" / "JOINT LEADERS" (live), "QUIET WEEK" (empty). */
  title: string;
  name: string;
  names: string[];
  playerColor: string;
  /** ["3 PTS","CLEAR"], ["JOINT"], ["LEADING","AFTER THU"]; null when empty. */
  verdict: string[] | null;
  sentence: string;
  rows: LeagueRow[];
  daysElapsed: number;
  leadChanges: number;
  decidedDay: string | null;
  decidedGame: GameSlug | null;
}

export type GameSpecial =
  | { kind: "attempts"; bars: Array<{ label: string; count: number }>; topIndex: number }
  | { kind: "maptapRings"; rings: Array<{ label: string; pct: number }>; weakest: number }
  | { kind: "roundRings"; rings: Array<{ label: string; pct: number }>; weakest: number }
  | { kind: "yearsOff"; rounds: Array<{ label: string; avgYearsOff: number }>; weakest: number }
  | {
      kind: "connections";
      mistakes: Array<{ label: string; count: number }>;
      purpleFirst: { count: number; top: string | null };
    }
  | {
      kind: "distribution";
      title: string;
      bars: Array<{ label: string; count: number }>;
      topIndex: number;
      unsolved: number;
    }
  /** Geocrumble: per round, who needed how many pieces (fewest first). */
  | { kind: "crumbRace"; rounds: Array<{ label: string; rows: Array<{ color: string; initial: string; pieces: number; solved: boolean }> }> }
  /** Chainle: one row per player, five links and the total. */
  | { kind: "chainRows"; rounds: number; maxTotal: number; rows: Array<{ color: string; initial: string; squares: string[]; total: number }> }
  /** PaintSwirl: one row per player, a bar to the best try, its value and the total / 300. */
  | { kind: "paintRows"; rows: Array<{ color: string; initial: string; best: number; total: number }> }
  /** Langle: one row per player, level badges up to the hardest level played, then guesses and accuracy. */
  | { kind: "langleRows"; rows: Array<{ color: string; initial: string; level: number; guesses: number | null; accuracy: number }> }
  | {
      kind: "pbLadder";
      entries: Array<{ name: string; color: string; initial: string; value: string; date: string }>;
    }
  | {
      kind: "composite";
      parts: Array<{ label: string; value: number; pct: number }>;
      carried: { name: string; pct: number } | null;
    };

export interface GameCardPlayer {
  playerId: string;
  name: string;
  color: string;
  initial: string;
  won: number;
  played: number;
}

export interface GameCard extends CardCommon {
  kind: "game";
  period: "day" | "week" | "month" | "all";
  slug: GameSlug;
  name: string;
  short: string;
  sentence: string;
  winner: { playerId: string; name: string; color: string; won: number; played: number } | null;
  /** Everyone else who played, most wins first. */
  rest: Array<{ playerId: string; name: string; color: string; initial: string; won: number }>;
  /** Days in the period on which the game counted (dot count). */
  daysTotal: number;
  results: number;
  special: GameSpecial | null;
  record: { lines: string[] } | null;
}

export type ShareCardModel = TodayCard | WeekCard | MonthCard | LeagueCard | GameCard;

// ---------------------------------------------------------------------------------------------
// Small copy helpers
// ---------------------------------------------------------------------------------------------

const DOW_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTH_LONG = [
  "JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE",
  "JULY", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER",
];
const DAY_LETTERS = ["M", "T", "W", "T", "F", "S", "S"];

const dowIndex = (date: string) => new Date(`${date}T12:00:00Z`).getUTCDay();
const weekdayLong = (date: string) => DOW_LONG[dowIndex(date)];
const weekdayShortUpper = (date: string) => weekdayLong(date).slice(0, 3).toUpperCase();
const monthName = (date: string) => MONTH_LONG[Number(date.slice(5, 7)) - 1];
const monthEndOf = (date: string) => {
  const [y, m] = date.split("-").map(Number);
  return `${y}-${String(m).padStart(2, "0")}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, "0")}`;
};

export function ordinal(n: number): string {
  const v = n % 100;
  const suffix = v >= 11 && v <= 13 ? "TH" : ({ 1: "ST", 2: "ND", 3: "RD" } as Record<number, string>)[n % 10] ?? "TH";
  return `${n}${suffix}`;
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const pts = (n: number) => (n === 1 ? "1 PT" : `${n} PTS`);
const num = (n: number) => n.toLocaleString("en-GB");
const joinNames = (names: string[]) =>
  names.length <= 1 ? names[0] ?? "" : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
const short = (slug: string) => gameOf(slug).shortName;

/** ISO week number of a date (league weeks are Monday to Sunday). */
export function isoWeek(dateStr: string): number {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() - ((dt.getUTCDay() + 6) % 7) + 3);
  const firstThu = new Date(Date.UTC(dt.getUTCFullYear(), 0, 4));
  return 1 + Math.round(((dt.getTime() - firstThu.getTime()) / 86400000 - 3 + ((firstThu.getUTCDay() + 6) % 7)) / 7);
}

const TOKEN_RE = /\d[\d,]*(?:\.\d+)?/g;
const ORDINAL_RE = /\b\d+(?:ST|ND|RD|TH)\b/gi;
/** Numeric tokens in a string, ignoring ordinals ("1ST") which are place labels, not data. */
export function numberTokens(text: string): string[] {
  return (text.replace(ORDINAL_RE, " ").match(TOKEN_RE) ?? []).map((t) => t.replace(/,$/, ""));
}

/** Sentence wins: if the badge repeats a number the sentence already says, use the number-free alternative. */
function pickVerdict<T extends string[]>(sentence: string, primary: T, alt: T): T {
  const s = new Set(numberTokens(sentence));
  return numberTokens(primary.join(" ")).some((t) => s.has(t)) ? alt : primary;
}

/**
 * Every numeric token the card shows as copy or data labels (sentence, badge, tags, labels, streak,
 * rival and calendar counts). Date numerals and place ordinals are excluded. Used to keep the same
 * number from appearing twice where it is avoidable.
 */
export function visibleNumbers(model: ShareCardModel): string[] {
  const out: string[] = [];
  const add = (s: string | null | undefined) => {
    if (s) out.push(...numberTokens(s));
  };
  add(model.sentence);
  switch (model.kind) {
    case "today":
      model.verdict?.forEach(add);
      model.modules.forEach((m) => {
        add(m.label);
        add(m.tag);
      });
      break;
    case "week":
      model.verdict?.forEach(add);
      if (model.streak) add(String(model.streak.n));
      add(model.signature?.caption);
      break;
    case "month":
      model.persona?.lines.forEach(add);
      add(model.pb?.text);
      if (model.rival) [model.rival.won, model.rival.lost, model.rival.shared].forEach((n) => add(String(n)));
      if (model.calendar) Object.values(model.calendar.counts).forEach((n) => add(String(n)));
      break;
    case "league":
      model.verdict?.forEach(add);
      break;
    case "game":
      model.record?.lines.forEach(add);
      break;
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// Context: indexes over the raw data
// ---------------------------------------------------------------------------------------------

interface DayRank {
  playerId: string;
  points: number;
  wins: number;
  rank: number;
}

interface DayInfo {
  date: string;
  subs: Submission[];
  /** Standings that have results (any status). */
  games: DailyGameStanding[];
  /** Standings that count: results exist and the game was not excluded. */
  counted: DailyGameStanding[];
  /** Games that score: enough results to qualify. */
  qualified: DailyGameStanding[];
  active: string[];
  points: Map<string, number>;
  wins: Map<string, number>;
  ranks: DayRank[];
  done: boolean;
  live: boolean;
}

interface Ctx {
  today: string;
  scope?: GameScope;
  /** Games the room tracks today (open games, streaks, special slots). */
  games: GameSlug[];
  players: Player[];
  playerById: Map<string, Player>;
  subs: Submission[];
  firstDate: string;
  subsByDate: Map<string, Submission[]>;
  byPlayerGame: Map<string, Submission[]>;
  stByDate: Map<string, DailyGameStanding[]>;
  dayCache: Map<string, DayInfo>;
  weekCache: Map<string, WeekInfo>;
}

function makeCtx(input: CardInput): Ctx {
  const playerById = new Map(input.players.map((p) => [p.id, p]));
  const subs = input.submissions
    .filter((s) => playerById.has(s.playerId) && s.leagueDate <= input.todayDate)
    .sort((a, b) => a.leagueDate.localeCompare(b.leagueDate) || a.submittedAt.localeCompare(b.submittedAt));
  const firstDate = subs.length ? subs[0].leagueDate : input.todayDate;
  const subsByDate = new Map<string, Submission[]>();
  const byPlayerGame = new Map<string, Submission[]>();
  for (const s of subs) {
    (subsByDate.get(s.leagueDate) ?? subsByDate.set(s.leagueDate, []).get(s.leagueDate)!).push(s);
    const k = `${s.playerId}|${s.gameSlug}`;
    (byPlayerGame.get(k) ?? byPlayerGame.set(k, []).get(k)!).push(s);
  }
  const stByDate = new Map<string, DailyGameStanding[]>();
  for (const st of calculateAllDailyStandings(firstDate, input.todayDate, subs, input.players, input.todayDate, input.scope)) {
    (stByDate.get(st.leagueDate) ?? stByDate.set(st.leagueDate, []).get(st.leagueDate)!).push(st);
  }
  return {
    today: input.todayDate,
    scope: input.scope,
    games: gamesOnDate(input.scope, input.todayDate),
    players: input.players,
    playerById,
    subs,
    firstDate,
    subsByDate,
    byPlayerGame,
    stByDate,
    dayCache: new Map(),
    weekCache: new Map(),
  };
}

function dayInfo(ctx: Ctx, date: string): DayInfo {
  const cached = ctx.dayCache.get(date);
  if (cached) return cached;
  const subs = ctx.subsByDate.get(date) ?? [];
  const all = ctx.stByDate.get(date) ?? [];
  const games = all.filter((g) => g.submissionCount > 0);
  const counted = games.filter((g) => g.status !== "Excluded");
  const qualified = games.filter((g) => g.status === "Qualified");
  const active = [...new Set(subs.map((s) => s.playerId))];
  // Day standings come from the engine's own league-standings function (the same one behind the
  // League tab's "Today" table), so place, points and wins can never disagree with the app. Only
  // Qualified games score and count as wins; a game with too few results yet is still pending.
  const period = resolveDatePeriod("custom", ctx.today, date, date);
  const engineRows = calculateLeagueStandings(period, subs, ctx.players, ctx.today, ctx.scope).filter((r) => r.gamesPlayed > 0);
  const points = new Map<string, number>();
  const wins = new Map<string, number>();
  const ranks: DayRank[] = engineRows.map((r, i) => {
    points.set(r.player.id, r.totalPoints);
    wins.set(r.player.id, r.firstPlaces);
    const prev = engineRows[i - 1];
    // Same tie rule as the engine: equal points and first places share a rank
    const rank = i > 0 && prev.totalPoints === r.totalPoints && prev.firstPlaces === r.firstPlaces && r.qualifiedGamesPlayed > 0 ? 0 : i + 1;
    return { playerId: r.player.id, points: r.totalPoints, wins: r.firstPlaces, rank };
  });
  for (let i = 0; i < ranks.length; i++) if (ranks[i].rank === 0) ranks[i].rank = ranks[i - 1].rank;
  const done =
    active.length > 0 &&
    qualified.length > 0 &&
    qualified.every((g) => g.submissionCount >= active.length);
  const info: DayInfo = {
    date,
    subs,
    games,
    counted,
    qualified,
    active,
    points,
    wins,
    ranks,
    done,
    live: date >= ctx.today && !done,
  };
  ctx.dayCache.set(date, info);
  return info;
}

function resolvePlayer(ctx: Ctx, id: string | undefined): Player {
  const found = id ? ctx.players.find((p) => p.id === id || p.slug === id) : undefined;
  return (
    found ??
    ctx.players[0] ?? {
      id: "none",
      slug: "none",
      name: "Player",
      color: "#948F84",
      avatarInitials: "?",
      joinedAt: ctx.today,
    }
  );
}

function clampDate(ctx: Ctx, date: string | undefined): string {
  return date && date <= ctx.today ? date : ctx.today;
}

interface WeekInfo {
  monday: string;
  sunday: string;
  end: string;
  final: boolean;
  dates: string[];
  rows: PlayerStandingRow[];
  series: ReturnType<typeof calculateTimeSeries>["series"];
  leadChanges: number;
}

function weekInfo(ctx: Ctx, monday: string): WeekInfo {
  const hit = ctx.weekCache.get(monday);
  if (hit) return hit;
  const sunday = addDays(monday, 6);
  const final = sunday < ctx.today;
  const end = final ? sunday : ctx.today < monday ? monday : ctx.today;
  const period = resolveDatePeriod("custom", ctx.today, monday, end);
  const raw = calculateLeagueStandings(period, ctx.subs, ctx.players, ctx.today, ctx.scope).filter((r) => r.gamesPlayed > 0);
  // Re-rank among players who actually played (ties on points + first places share a rank)
  const rows = raw.map((r, i) => {
    const prev = raw[i - 1];
    const rank = i > 0 && prev.totalPoints === r.totalPoints && prev.firstPlaces === r.firstPlaces ? -1 : i + 1;
    return { ...r, rank };
  });
  for (let i = 0; i < rows.length; i++) if (rows[i].rank === -1) rows[i].rank = rows[i - 1].rank;
  const ts = calculateTimeSeries(period, ctx.subs, ctx.players, ctx.today, ctx.scope);
  const info: WeekInfo = {
    monday,
    sunday,
    end,
    final,
    dates: listDatesInRange(monday, end),
    rows,
    series: ts.series,
    leadChanges: ts.leadChangesCount,
  };
  ctx.weekCache.set(monday, info);
  return info;
}

/** Completed league weeks (Sunday passed) that have results and overlap [start, end]. */
function completedWeeks(ctx: Ctx, start: string, end: string): WeekInfo[] {
  const out: WeekInfo[] = [];
  for (let m = mondayOf(start); m <= end; m = addDays(m, 7)) {
    if (addDays(m, 6) >= ctx.today) break;
    const w = weekInfo(ctx, m);
    if (w.rows.length > 0) out.push(w);
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// Result modules (Today card)
// ---------------------------------------------------------------------------------------------

const safeMeta = (s: Submission): Record<string, unknown> => {
  try {
    const m = JSON.parse(s.metadataJson || "{}");
    return m && typeof m === "object" ? (m as Record<string, unknown>) : {};
  } catch {
    return {};
  }
};
const asNum = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const lines = (raw: string) => raw.split("\n").map((l) => l.trim()).filter(Boolean);

function isPersonalBest(ctx: Pick<Ctx, "byPlayerGame">, s: Submission): boolean {
  const history = ctx.byPlayerGame.get(`${s.playerId}|${s.gameSlug}`) ?? [];
  const prior = history.filter((h) => h.leagueDate < s.leagueDate);
  return prior.length >= 3 && prior.every((p) => compareGameSubmissions(s, p) < 0);
}

function connectionsRows(raw: string): ConnectionsColour[][] {
  const map: Record<string, ConnectionsColour> = { "🟨": "yellow", "🟩": "green", "🟦": "blue", "🟪": "purple" };
  return lines(raw)
    .filter((l) => /^[🟪🟦🟩🟨]{4}$/u.test(l))
    .map((l) => Array.from(l).map((c) => map[c]));
}

/** Flagcognito flags in order from the share text: "Oman: 3 taps" or "Algeria: not found, 779 km off". */
function flagcognitoRawFlags(raw: string): Array<{ taps: number | null }> {
  const out: Array<{ taps: number | null }> = [];
  for (const l of lines(raw)) {
    const m = /:\s*(?:(\d+)\s*taps?|not found)/i.exec(l);
    if (m) out.push({ taps: m[1] ? Number(m[1]) : null });
  }
  return out;
}

/** Poople grid rows (4 cells per guess): "g" = brown (filled), "x" = white. */
function poopleRawGrid(raw: string): string[] {
  return lines(raw)
    .filter((l) => /^[⬜🟫⬛🟨🟩]{3,6}$/u.test(l))
    .map((l) => Array.from(l).map((c) => (c === "⬜" || c === "⬛" ? "x" : "g")).join(""));
}

/**
 * The module (graphic data + label + tag) for one result. Pure: needs only the player's earlier results per game
 * (`byPlayerGame`, keyed `playerId|gameSlug`, for the "NEW BEST" tag) and the day's standing for open-ended games.
 */
export function resultModuleFor(
  ctx: Pick<Ctx, "byPlayerGame">,
  standing: DailyGameStanding,
  sub: Submission & { placement: number }
): ResultModule {
  return moduleFor(ctx, standing, sub);
}

function moduleFor(ctx: Pick<Ctx, "byPlayerGame">, standing: DailyGameStanding, sub: Submission & { placement: number }): ResultModule {
  const slug = sub.gameSlug;
  const g = gameOf(slug);
  const meta = safeMeta(sub);
  const place = sub.placement;
  let data: ResultModuleData = { kind: "plain" };
  let key = sub.displayResult.replace(/\*$/, "");
  let tag: ModuleTag | undefined;

  try {
    switch (slug) {
      case "wordle": {
        const map: Record<string, string> = { "🟩": "g", "🟨": "y", "⬜": "x", "⬛": "x", "🟦": "g", "🟧": "y" };
        const rows = lines(sub.rawText)
          .filter((l) => /^[⬜⬛🟨🟩🟦🟧]+$/u.test(l))
          .map((l) => Array.from(l).map((c) => map[c] ?? "x").join(""));
        data = { kind: "wordle", rows, solved: !sub.failed, guesses: sub.failed ? null : sub.primaryValue };
        break;
      }
      case "langle": {
        const raw = Array.isArray(meta.levels) ? (meta.levels as Array<{ level?: unknown; guesses?: unknown; accuracy?: unknown; grid?: unknown }>) : [];
        const gmap: Record<string, string> = { "🟩": "g", "🟨": "y" };
        const levels = raw
          .map((l) => ({
            level: asNum(l.level) ?? 0,
            guesses: asNum(l.guesses),
            accuracy: asNum(l.accuracy) ?? 0,
            grid: Array.isArray(l.grid) ? (l.grid as string[]).map((r) => Array.from(r).map((c) => gmap[c] ?? "x").join("")) : [],
          }))
          .sort((x, y) => y.level - x.level);
        data = { kind: "langle", levels };
        const top = levels[0];
        if (top) key = `L${top.level} · ${top.guesses === null ? "X" : top.guesses}/6`;
        break;
      }
      case "paintswirl": {
        // Three puzzles a day, each out of 100; the total is out of 300.
        const tries = Array.isArray(meta.tries) ? (meta.tries as unknown[]).map((t) => asNum(t) ?? 0) : [];
        const maxTotal = asNum(meta.outOf) ?? 300;
        data = { kind: "rounds", rounds: tries, roundMax: 100, total: Math.round(sub.primaryValue), maxTotal };
        key = `${num(Math.round(sub.primaryValue))} / ${maxTotal}`;
        break;
      }
      case "geocrumble": {
        // Three puzzles a day; the total is out of 3,000. The share only shows crumbs used per puzzle.
        const pieces = Array.isArray(meta.pieces) ? (meta.pieces as unknown[]).map((t) => asNum(t) ?? 0) : [];
        const maxTotal = asNum(meta.outOf) ?? 3000;
        const rs = Array.isArray(meta.rounds) ? (meta.rounds as Array<{ solved?: unknown }>) : [];
        const solved = pieces.map((_, i) => rs[i]?.solved !== false);
        data = { kind: "crumbs", pieces, solved, total: Math.round(sub.primaryValue), maxTotal };
        key = `${num(Math.round(sub.primaryValue))} / ${num(maxTotal)}`;
        break;
      }
      case "chainle": {
        const squares = Array.isArray(meta.squares) ? (meta.squares as unknown[]).map(String) : [];
        const rounds = asNum(meta.rounds) ?? squares.length;
        const max = asNum(meta.max) ?? rounds * 1000;
        const beat = asNum(meta.beatPercent);
        data = { kind: "chain", squares, total: sub.primaryValue, maxTotal: max, beat };
        key = beat !== null ? `${num(sub.primaryValue)} · ${beat}%` : num(sub.primaryValue);
        break;
      }
      case "flagle":
      case "metrodle":
        data = { kind: "attempts", guesses: sub.failed ? null : sub.primaryValue, solved: !sub.failed, max: 6 };
        break;
      case "maptap": {
        const rounds = Array.isArray(meta.rounds)
          ? (meta.rounds as Array<{ score?: unknown }>).map((r) => asNum(r.score) ?? 0)
          : [];
        data = { kind: "maptap", rounds, total: sub.primaryValue };
        key = `${num(sub.primaryValue)} / 1000`;
        break;
      }
      case "geoguessr": {
        const rounds = Array.isArray(meta.rounds)
          ? (meta.rounds as Array<{ points?: unknown }>).map((r) => asNum(r.points) ?? 0)
          : [];
        const estimated = rounds.length ? [] : geoguessrBarRounds(sub.rawText);
        data = {
          kind: "rounds",
          rounds,
          roundMax: 5000,
          total: sub.primaryValue,
          maxTotal: 25000,
          ...(estimated.length ? { estimatedRounds: estimated } : {}),
        };
        key = `${num(sub.primaryValue)} / 25K`;
        break;
      }
      case "whenography": {
        const rounds = Array.isArray(meta.rounds)
          ? (meta.rounds as Array<{ yearsOff?: unknown }>).map((r) => asNum(r.yearsOff) ?? 0)
          : [];
        const rawYears = rounds.length ? [] : whenographyRawYears(sub.rawText);
        const maxTotal = asNum(meta.outOf) ?? 5000;
        data = {
          kind: "yearsOff",
          yearsOff: rounds,
          total: sub.primaryValue,
          maxTotal,
          avgYearsOff: rounds.length ? Math.round(rounds.reduce((a, b) => a + b, 0) / rounds.length) : null,
          ...(rawYears.length ? { rawYearsOff: rawYears } : {}),
        };
        key = `${num(sub.primaryValue)} / ${Math.round(maxTotal / 1000)}K`;
        break;
      }
      case "connections": {
        const rows = connectionsRows(sub.rawText);
        const solveOrder = rows.filter((r) => new Set(r).size === 1).map((r) => r[0]);
        const mistakes = asNum(meta.mistakes) ?? rows.length - solveOrder.length;
        const purpleFirst = solveOrder[0] === "purple";
        data = { kind: "connections", solveOrder, rows, mistakes, groups: solveOrder.length, purpleFirst };
        key = sub.failed ? "FAILED" : plural(mistakes, "MISTAKE");
        if (!sub.failed && purpleFirst) tag = "PURPLE FIRST";
        break;
      }
      case "strands": {
        const dots = Array.from(lines(sub.rawText).filter((l) => /^[🔵🟡💡]+$/u.test(l)).join("")).map((c) =>
          c === "🟡" ? ("spangram" as const) : c === "💡" ? ("hint" as const) : ("word" as const)
        );
        const hints = asNum(meta.hints) ?? dots.filter((d) => d === "hint").length;
        const at = asNum(meta.spangramAt);
        data = { kind: "strands", dots, hints, spangramAt: at !== null && at >= 0 ? at : null };
        key = plural(hints, "HINT");
        break;
      }
      case "catfishing":
        const of = asNum(meta.maxScore) ?? 10;
        const qr = Array.isArray(meta.questionResults) ? (meta.questionResults as unknown[]) : [];
        // questionResults: 0 = right (cat), 1 = wrong (fish)
        const results = qr.length === of ? qr.map((v) => v === 0) : undefined;
        data = { kind: "catfishing", correct: sub.primaryValue, of, ...(results ? { results } : {}) };
        key = `${sub.primaryValue}/${asNum(meta.maxScore) ?? 10}`;
        break;
      case "flagments": {
        const peeks = asNum(meta.peeks) ?? sub.secondaryValue ?? 0;
        data = { kind: "flagments", points: sub.primaryValue, peeks, solved: !sub.failed };
        key = plural(peeks, "PEEK");
        if (sub.failed) tag = "UNSOLVED";
        break;
      }
      case "flagcognito": {
        const taps = Array.isArray(meta.flags)
          ? (meta.flags as Array<{ taps?: unknown }>).map((f) => asNum(f.taps) ?? 0)
          : [];
        const flags = flagcognitoRawFlags(sub.rawText);
        data = {
          kind: "flagcognito",
          points: sub.primaryValue,
          outOf: asNum(meta.outOf) ?? 3000,
          taps,
          ...(flags.length ? { flags } : {}),
        };
        key = num(sub.primaryValue);
        break;
      }
      case "huedle":
        data = {
          kind: "huedle",
          moves: sub.primaryValue,
          par: null,
          starScore: asNum(meta.starScore),
          maxScore: asNum(meta.maxScore),
          time: typeof meta.timeFormatted === "string" ? meta.timeFormatted : null,
        };
        key = `${sub.primaryValue} MOVES`;
        break;
      case "krillion":
      case "noillirk": {
        const best = standing.rankings[0];
        data = {
          kind: "openEnded",
          value: sub.primaryValue,
          unit: g.unit,
          dayBest: best ? best.primaryValue : sub.primaryValue,
          place,
          isBest: place === 1,
        };
        key = ordinal(place);
        break;
      }
      case "poople": {
        data = {
          kind: "poople",
          guesses: sub.primaryValue,
          par: asNum(meta.par),
          place,
          top3: standing.rankings.slice(0, 3).map((r) => ({ name: r.playerName, value: r.displayResult })),
          grid: poopleRawGrid(sub.rawText),
        };
        key = `#${place}`;
        break;
      }
      case "wordishingrilliontapdle": {
        const mult = asNum(meta.multiplier) ?? 1;
        const base = Math.round(sub.primaryValue / (mult || 1));
        data = {
          kind: "composite",
          points: sub.primaryValue,
          parts: [
            { label: "BASE", value: base },
            { label: "RARITY", value: sub.primaryValue - base },
          ],
        };
        key = `${num(sub.primaryValue)} PTS`;
        break;
      }
      default:
        break;
    }
  } catch {
    data = { kind: "plain" };
  }

  if (sub.failed && (slug === "wordle" || slug === "flagle" || slug === "metrodle" || slug === "connections")) tag = "FAIL";
  else if (!tag || tag === "PURPLE FIRST") {
    if (isPersonalBest(ctx, sub)) tag = "NEW BEST";
  }

  const shortUp = g.shortName.toUpperCase();
  let label = `${shortUp} · ${key}`;
  if (label.length > 24) {
    const room = 24 - (key.length + 3);
    label = `${shortUp.slice(0, Math.max(3, room - 1))}… · ${key}`;
  }
  return { slug, short: g.shortName, label, display: sub.displayResult.replace(/\*$/, ""), ...(tag ? { tag } : {}), place, data };
}

// ---------------------------------------------------------------------------------------------
// Today card
// ---------------------------------------------------------------------------------------------

export interface TodayOpts {
  scope?: "player" | "group";
  playerId?: string;
  date?: string;
}

export function buildTodayCard(input: CardInput, opts: TodayOpts = {}): TodayCard {
  return todayFrom(makeCtx(input), opts);
}

function todayFrom(ctx: Ctx, opts: TodayOpts): TodayCard {
  const scope = opts.scope ?? "player";
  const date = clampDate(ctx, opts.date);
  const day = dayInfo(ctx, date);
  const N = day.qualified.length;
  const player = scope === "player" ? resolvePlayer(ctx, opts.playerId) : null;
  const nameOf = (id: string) => ctx.playerById.get(id)?.name ?? "";
  const openGames = ctx.games.filter((s) => !day.qualified.some((g) => g.gameSlug === s)).map((slug) => ({
    slug,
    short: short(slug),
  }));
  // Games nobody has submitted yet; games with submissions that have not qualified are "to qualify"
  const unplayed = openGames.filter((g) => !day.subs.some((x) => x.gameSlug === g.slug));
  const open = unplayed.length;
  const toQualify = openGames.length - unplayed.length;
  const emptyLine =
    day.subs.length === 0
      ? `${plural(open, "game")} open. First result takes the lead.`
      : null;

  const table: TodayTableRow[] = day.ranks.map((r) => {
    const p = ctx.playerById.get(r.playerId)!;
    return {
      rank: r.rank,
      playerId: p.id,
      name: p.name,
      initial: p.avatarInitials,
      color: p.color,
      points: r.points,
      gamesWon: r.wins,
    };
  });

  const base = {
    kind: "today" as const,
    scope,
    date,
    metaLeft: "FATHERDLE" as const,
    metaRight: formatSingleDateShort(date).toUpperCase(),
    table: scope === "group" ? table : [],
    openGames: day.live || day.subs.length === 0 ? unplayed : [],
    gamesCounted: N,
  };
  const noWinners: TodayWinner[] = [];

  const maxPts = day.ranks.length ? day.ranks[0].points : 0;
  const pending = day.ranks.length > 0 && maxPts === 0;

  // --- Hero resolution -------------------------------------------------------------------
  let heroIds: string[];
  let me: DayRank | undefined;
  if (scope === "player") {
    me = day.ranks.find((r) => r.playerId === player!.id);
    heroIds = me ? [me.playerId] : [];
  } else {
    heroIds = day.ranks.filter((r) => r.rank === 1).map((r) => r.playerId);
  }

  // Empty
  if (heroIds.length === 0) {
    const sentence =
      emptyLine ??
      (scope === "player"
        ? date >= ctx.today
          ? "Not on the board yet today."
          : "Sat this one out."
        : "Nothing on the board.");
    return {
      ...base,
      state: "empty",
      isLive: day.live || day.subs.length === 0,
      tied: false,
      name: player ? player.name : "Nobody yet",
      names: player ? [player.name] : [],
      playerId: player?.id ?? null,
      playerColor: player?.color ?? "#948F84",
      verdict: null,
      sentence,
      place: null,
      points: 0,
      gamesWon: 0,
      byPlace: [],
      modules: [],
      moreCount: 0,
      winners: noWinners,
    };
  }

  const heroName = heroIds.map(nameOf);
  const hero = day.ranks.find((r) => r.playerId === heroIds[0])!;
  const place = hero.rank;
  const tied = place === 1 && day.ranks.filter((r) => r.rank === 1).length > 1 && !pending;
  const live = day.live;

  // Hero's counted results
  const mine = day.qualified
    .map((g) => ({ g, r: g.rankings.find((x) => x.playerId === heroIds[0]) }))
    .filter((x): x is { g: DailyGameStanding; r: NonNullable<typeof x.r> } => !!x.r);
  const played = mine.length;
  const won = hero.wins;
  const resultCount = scope === "player" ? day.subs.filter((x) => x.playerId === heroIds[0]).length : day.subs.length;
  const state: CardState = resultCount <= 2 ? "low" : live ? "live" : "final";

  // --- Verdict + sentence ----------------------------------------------------------------
  const second = day.ranks.find((r) => r.rank > 1);
  const leaderIds = day.ranks.filter((r) => r.rank === 1).map((r) => r.playerId);
  const margin = place === 1 ? (second ? hero.points - second.points : 0) : maxPts - hero.points;
  const others = day.ranks.filter((r) => r.rank === place && r.playerId !== hero.playerId).map((r) => nameOf(r.playerId));
  const leaderNames = leaderIds.map(nameOf);

  const gap = (n: number) => plural(n, "point");
  const openTail = !live
    ? ""
    : open > 0
    ? ` with ${plural(open, "game")} still open`
    : toQualify > 0
    ? ` with ${toQualify} still to qualify`
    : "";

  let verdict: [string, string];
  let verdictAlt: [string, string];
  let sentence: string;

  if (pending) {
    verdict = verdictAlt = ["ON THE", "BOARD"];
    sentence = "Results count once more players join in.";
  } else if (tied) {
    verdict = verdictAlt = ["JOINT", "1ST"];
    sentence =
      scope === "group"
        ? "Level at the top."
        : `Level with ${joinNames(others)}.`;
  } else if (place === 1) {
    verdict = live ? ["WINNING", "SO FAR"] : ["WON", "THE DAY"];
    verdictAlt = verdict;
    if (!second) {
      sentence = live ? "Only one on the board." : "Played solo today.";
    } else if (live) {
      sentence = `Leads ${nameOf(second.playerId)} by ${gap(margin)}${openTail}.`;
    } else {
      sentence =
        won > 0
          ? `Finished ${gap(margin)} clear of ${nameOf(second.playerId)}.`
          : `Won the day without taking a game, ${gap(margin)} clear of ${nameOf(second.playerId)}.`;
    }
  } else {
    verdict = verdictAlt = [ordinal(place), live ? "SO FAR" : "TODAY"];
    const lead = joinNames(leaderNames);
    sentence = live ? `${gap(margin)} behind ${lead}.` : `Finished ${gap(margin)} behind ${lead}.`;
  }

  // Low: first on the board / played N so far
  if (state === "low" && !pending) {
    const firstSub = day.subs[0];
    if (scope === "player" && live && firstSub && firstSub.playerId === heroIds[0]) sentence = "First on the board today.";
    else if (scope === "player") sentence = `Played ${played} of ${N} games.`;
    else if (live) sentence = "First on the board today.";
  }

  verdict = pickVerdict(sentence, verdict, verdictAlt);

  // --- Per-place rows + modules (player scope only) --------------------------------------
  let byPlace: TodayPlaceRow[] = [];
  let modules: ResultModule[] = [];
  let moreCount = 0;
  const winners: TodayWinner[] = [];
  if (scope === "group") {
    for (const g of day.qualified) {
      const w = g.rankings[0];
      if (!w) continue;
      const p = ctx.playerById.get(w.playerId);
      if (!p) continue;
      const mod = moduleFor(ctx, g, w as Submission & { placement: number });
      winners.push({
        slug: g.gameSlug,
        short: short(g.gameSlug),
        playerId: p.id,
        name: p.name,
        color: p.color,
        initial: p.avatarInitials,
        display: mod.display ?? w.displayResult,
        ...(N <= 3 ? { module: mod } : {}),
      });
    }
    const order = (slug: GameSlug) => ACTIVE_GAME_SLUGS.indexOf(slug);
    winners.sort((a, b) => order(a.slug) - order(b.slug));
  }
  if (scope === "player") {
    const grouped = new Map<number, Array<{ slug: GameSlug; short: string }>>();
    for (const { g, r } of mine) {
      const list = grouped.get(r.placement) ?? [];
      list.push({ slug: g.gameSlug, short: short(g.gameSlug) });
      grouped.set(r.placement, list);
    }
    if (state !== "low") {
      byPlace = [...grouped.entries()]
        .sort((a, b) => a[0] - b[0])
        .map(([p, games]) => ({ place: p, label: ordinal(p), games }));
    }
    const all = mine.map(({ g, r }) => moduleFor(ctx, g, r as Submission & { placement: number }));
    // An open-ended module (distance, altitude) where the player is simply the day's best says
    // little, so it ranks last and is only shown when nothing else is available.
    const priority = (m: ResultModule) =>
      m.data.kind === "openEnded" && m.place === 1 ? 3 : m.place === 1 ? 0 : m.tag === "NEW BEST" ? 1 : 2;
    all.sort((a, b) => priority(a) - priority(b) || a.place - b.place);
    const maxModules = state === "low" ? 1 : 3;
    modules = all.slice(0, maxModules);
    moreCount = Math.max(0, all.length - modules.length);
  }

  return {
    ...base,
    state,
    isLive: live,
    tied,
    name: heroName.join(" & "),
    names: heroName,
    playerId: scope === "player" ? player!.id : heroIds[0],
    playerColor: ctx.playerById.get(heroIds[0])?.color ?? "#948F84",
    verdict,
    sentence,
    place,
    points: hero.points,
    gamesWon: won,
    byPlace,
    modules,
    moreCount,
    winners,
  };
}

// ---------------------------------------------------------------------------------------------
// Week card
// ---------------------------------------------------------------------------------------------

export interface WeekOpts {
  playerId?: string;
  date?: string;
}

export function buildWeekCard(input: CardInput, opts: WeekOpts = {}): WeekCard {
  return weekFrom(makeCtx(input), opts);
}

function runLength(ctx: Ctx, playerId: string, slug: GameSlug, end: string): number {
  const dates = new Set((ctx.byPlayerGame.get(`${playerId}|${slug}`) ?? []).map((s) => s.leagueDate));
  let d = dates.has(end) ? end : end >= ctx.today ? addDays(end, -1) : end;
  let n = 0;
  while (dates.has(d)) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}

function weekFrom(ctx: Ctx, opts: WeekOpts): WeekCard {
  const date = clampDate(ctx, opts.date);
  const monday = mondayOf(date);
  const w = weekInfo(ctx, monday);
  const player = resolvePlayer(ctx, opts.playerId);
  const weekNumber = isoWeek(monday);
  const live = !w.final;
  const row = w.rows.find((r) => r.player.id === player.id);
  const metaRight = `WEEK ${weekNumber} · ${formatDateRangeLabel(monday, w.sunday).toUpperCase()}`;

  const perDay = w.dates.map((d) => dayInfo(ctx, d).points.get(player.id) ?? 0);
  const maxDay = Math.max(0, ...perDay);
  const pointsByDay: WeekDayPoints[] = listDatesInRange(monday, w.sunday).map((d, i) => {
    const future = d > w.end;
    const p = future ? 0 : perDay[i] ?? 0;
    return { day: DAY_LETTERS[i], date: d, points: p, isBest: !future && maxDay > 0 && p === maxDay, future };
  });
  const dotStep = Math.max(1, Math.ceil(maxDay / 7));

  const base = {
    kind: "week" as const,
    metaLeft: "FATHERDLE" as const,
    metaRight,
    weekNumber,
    weekStart: monday,
    weekEnd: w.sunday,
    playerId: player.id,
    name: player.name,
    playerColor: player.color,
    pointsByDay,
    dotStep,
  };

  if (!row) {
    const startsNow = date === monday && date >= ctx.today;
    return {
      ...base,
      state: "empty",
      isLive: live,
      tied: false,
      placeLabel: "",
      verdict: null,
      sentence: startsNow ? `Week ${weekNumber} starts now.` : "No results this week.",
      points: 0,
      streak: null,
      signature: null,
    };
  }

  const rank = row.rank;
  const topRows = w.rows.filter((r) => r.rank === 1);
  const tied = rank === 1 && topRows.length > 1;
  const leader = w.rows[0];
  const next = w.rows.find((r) => r.rank > 1);
  const margin = rank === 1 ? (next ? row.totalPoints - next.totalPoints : 0) : leader.totalPoints - row.totalPoints;
  const leaderName = topRows.map((r) => r.player.name)[0] ?? leader.player.name;
  const otherTop = topRows.filter((r) => r.player.id !== player.id).map((r) => r.player.name);
  const weekdayAfter = weekdayShortUpper(w.end);
  const daysLeft = addDays(w.sunday, 0) > w.end ? listDatesInRange(addDays(w.end, 1), w.sunday).length : 0;
  const left = daysLeft === 0 ? "" : ` · ${plural(daysLeft, "day")} left`;

  // Lead timeline
  const ranksByDay = w.series.map((s) => s.rankByPlayer[player.id]);
  const firstRankedIdx = ranksByDay.findIndex((r) => r !== null && r !== undefined);
  let holdFrom = -1;
  for (let i = ranksByDay.length - 1; i >= 0 && ranksByDay[i] === 1; i--) holdFrom = i;
  const everLed = ranksByDay.some((r) => r === 1);
  const lostLead = holdFrom > 0 && ranksByDay.slice(0, holdFrom).some((r) => r === 1);
  const lastLedIdx = ranksByDay.lastIndexOf(1);
  const dayName = (i: number) => weekdayLong(w.series[i].date);

  let verdict: [string, string];
  let alt: [string, string];
  let sentence: string;
  if (tied) {
    verdict = alt = ["JOINT", live ? "LEADERS" : "WINNERS"];
    sentence = `Level with ${joinNames(otherTop)}${live ? `${left}.` : " at the top."}`;
  } else if (rank === 1) {
    if (!next) {
      verdict = alt = live ? ["LEADING", `AFTER ${weekdayAfter}`] : ["WON", "THE WEEK"];
    } else if (live) {
      verdict = alt = ["LEADING", `AFTER ${weekdayAfter}`];
    } else {
      verdict = [pts(margin), "CLEAR"];
      alt = ["CLEAR", "WINNER"];
    }
    if (live) {
      sentence =
        holdFrom <= firstRankedIdx
          ? `In front from the start${left}.`
          : `In front since ${dayName(holdFrom)}${left}.`;
    } else if (holdFrom === firstRankedIdx || holdFrom < 0) {
      sentence = "Led from the first day to the last.";
    } else if (lostLead) {
      sentence = `Took the lead back on ${dayName(holdFrom)} to win it.`;
    } else {
      sentence = `Took the lead on ${dayName(holdFrom)} and never gave it back.`;
    }
  } else {
    verdict = [pts(margin), "BEHIND"];
    alt = ["BEHIND", "THE LEADER"];
    if (live) {
      sentence = daysLeft === 0 ? `Chasing ${leaderName} on the final day.` : `Chasing ${leaderName}${left}.`;
    } else if (everLed) {
      sentence = `Led until ${dayName(lastLedIdx)}, then ${leaderName} pulled ahead.`;
    } else {
      sentence = `Never quite caught ${leaderName}.`;
    }
  }

  const myResults = row.gamesPlayed;
  const state: CardState = myResults <= 2 ? "low" : live ? "live" : "final";
  if (state === "low") sentence = `${plural(myResults, "result")} on the board${live ? " so far" : ""}.`;
  verdict = pickVerdict(sentence, verdict, alt);

  // Streak / signature (gated)
  let streak: WeekCard["streak"] = null;
  let signature: WeekCard["signature"] = null;
  if (state !== "low") {
    let best: { slug: GameSlug; n: number } | null = null;
    for (const slug of ctx.games) {
      const n = runLength(ctx, player.id, slug, w.end);
      if (n >= 3 && (!best || n > best.n)) best = { slug, n };
    }
    if (best) streak = { n: best.n, slug: best.slug, label: `DAY ${short(best.slug).toUpperCase()} STREAK` };

    let sig: { slug: GameSlug; won: number; played: number } | null = null;
    for (const slug of ctx.games) {
      let playedDays = 0;
      let wonDays = 0;
      for (const d of w.dates) {
        const st = dayInfo(ctx, d).counted.find((g) => g.gameSlug === slug);
        const r = st?.rankings.find((x) => x.playerId === player.id);
        if (!r) continue;
        playedDays++;
        if (r.placement === 1) wonDays++;
      }
      if (playedDays >= 3 && wonDays >= 1 && (!sig || wonDays > sig.won || (wonDays === sig.won && playedDays > sig.played)))
        sig = { slug, won: wonDays, played: playedDays };
    }
    if (sig) {
      signature = {
        ...sig,
        short: short(sig.slug),
        caption: `Won ${short(sig.slug)} on ${sig.won} of ${sig.played} days.`,
      };
    }
  }

  return {
    ...base,
    state,
    isLive: live,
    tied,
    placeLabel: ordinal(rank),
    verdict,
    sentence,
    points: row.totalPoints,
    streak,
    signature,
  };
}

// ---------------------------------------------------------------------------------------------
// Personal bests
// ---------------------------------------------------------------------------------------------

const PB_PRIORITY: GameSlug[] = [
  "maptap", "geoguessr", "flagcognito", "whenography", "flagments", "wordishingrilliontapdle", "krillion", "noillirk",
  "huedle", "poople", "catfishing", "strands", "connections", "wordle", "flagle", "metrodle",
];

function findPb(ctx: Ctx, playerId: string, start: string, end: string): { slug: GameSlug; sub: Submission } | null {
  let best: { slug: GameSlug; sub: Submission } | null = null;
  for (const slug of PB_PRIORITY) {
    const hist = ctx.byPlayerGame.get(`${playerId}|${slug}`) ?? [];
    const inPeriod = hist.filter((s) => s.leagueDate >= start && s.leagueDate <= end);
    let cand: Submission | null = null;
    for (const s of inPeriod) if (isPersonalBest(ctx, s) && (!cand || compareGameSubmissions(s, cand) < 0)) cand = s;
    if (cand) {
      best = { slug, sub: cand };
      break; // priority order: first game with a PB wins
    }
  }
  return best;
}

// ---------------------------------------------------------------------------------------------
// Month / All-time card
// ---------------------------------------------------------------------------------------------

export interface MonthOpts {
  playerId?: string;
  mode?: "month" | "all";
  /** Any date inside the month (default: today). */
  date?: string;
  /** Custom window; the calendar shows the month of `end`. */
  start?: string;
  end?: string;
}

export function buildMonthCard(input: CardInput, opts: MonthOpts = {}): MonthCard {
  return monthFrom(makeCtx(input), opts);
}

function monthFrom(ctx: Ctx, opts: MonthOpts): MonthCard {
  const mode = opts.mode ?? "month";
  const player = resolvePlayer(ctx, opts.playerId);
  let start: string;
  let end: string;
  let metaRight: string;
  if (mode === "all") {
    start = ctx.firstDate;
    end = ctx.today;
    metaRight = "ALL TIME";
  } else {
    const ref = clampDate(ctx, opts.end ?? opts.date);
    const monthStart = `${ref.slice(0, 7)}-01`;
    const monthEnd = monthEndOf(ref);
    start = opts.start ?? monthStart;
    end = opts.end ? clampDate(ctx, opts.end) : monthEnd < ctx.today ? monthEnd : ctx.today;
    const custom = Boolean(opts.start || opts.end) && !(start === monthStart && (end === monthEnd || end === ctx.today));
    metaRight = custom
      ? formatDateRangeLabel(start, end).toUpperCase()
      : end < ctx.today && end === monthEnd
      ? monthName(ref)
      : `${monthName(ref)} SO FAR`;
  }
  const isLive = mode === "all" || end >= ctx.today;
  const dates = listDatesInRange(start, end);

  const myDates = dates.filter((d) => dayInfo(ctx, d).active.includes(player.id));
  const daysPlayed = myDates.length;
  const weeks = completedWeeks(ctx, start, end);
  const myWeeks = weeks.filter((w) => w.rows.some((r) => r.player.id === player.id));
  const weeksPlayed = myWeeks.length;
  const rankIn = (w: WeekInfo) => w.rows.find((r) => r.player.id === player.id)?.rank ?? 99;
  const weeksWon = myWeeks.filter((w) => rankIn(w) === 1).length;
  const podium = myWeeks.filter((w) => rankIn(w) <= 3).length;
  const otherPodium = podium - weeksWon;

  const base = {
    kind: "month" as const,
    metaLeft: "FATHERDLE" as const,
    metaRight,
    period: mode,
    playerId: player.id,
    name: player.name,
    playerColor: player.color,
    weeksWon,
    weeksPlayed,
  };

  const empty = {
    persona: null,
    pb: null,
    calendar: null,
    trophies: null,
    rival: null,
  };

  if (daysPlayed === 0) {
    return {
      ...base,
      ...empty,
      state: "empty",
      isLive,
      tied: false,
      sentence: mode === "all" ? "No results yet." : `No results in ${titleCase(monthName(end))} yet.`,
    };
  }

  // Sentence
  let sentence: string;
  if (weeksPlayed === 0) {
    sentence = `${plural(daysPlayed, "day")} played so far.`;
  } else if (weeksWon === 0 && otherPodium === 0) {
    sentence = mode === "all" ? "Still chasing a first week win." : `Played ${plural(weeksPlayed, "week")} without a podium yet.`;
  } else if (weeksWon === weeksPlayed) {
    sentence = weeksPlayed === 1 ? "Won the only week so far." : `Won all ${weeksPlayed} weeks.`;
  } else if (otherPodium === 0) {
    sentence = `Won ${weeksWon} of ${weeksPlayed} weeks.`;
  } else if (weeksWon === 0) {
    sentence = weeksPlayed === 1 ? "Made the podium in the only week so far." : `Made the podium in ${otherPodium} of ${weeksPlayed} weeks.`;
  } else {
    sentence = `Won ${weeksWon} of ${weeksPlayed} weeks and made the podium in the other ${otherPodium}.`;
  }

  const state: CardState = daysPlayed <= 2 ? "low" : isLive ? "live" : "final";
  if (state === "low") {
    return { ...base, ...empty, state, isLive, tied: false, sentence: `${plural(daysPlayed, "day")} played so far.` };
  }

  // Persona (>= 10 days)
  let persona: MonthCard["persona"] = null;
  if (daysPlayed >= 10) {
    const friSun = new Map<string, number>();
    const allWins = new Map<string, number>();
    const daysByPlayer = new Map<string, number>();
    for (const d of dates) {
      const di = dayInfo(ctx, d);
      for (const id of di.active) daysByPlayer.set(id, (daysByPlayer.get(id) ?? 0) + 1);
      for (const r of di.ranks) {
        if (r.rank === 1 && r.points > 0) {
          allWins.set(r.playerId, (allWins.get(r.playerId) ?? 0) + 1);
          const dow = dowIndex(d);
          if (dow === 5 || dow === 6 || dow === 0) friSun.set(r.playerId, (friSun.get(r.playerId) ?? 0) + 1);
        }
      }
    }
    const myFriSun = friSun.get(player.id) ?? 0;
    const myWins = allWins.get(player.id) ?? 0;
    const maxFriSun = Math.max(0, ...[...friSun.values()]);
    const maxDays = Math.max(0, ...[...daysByPlayer.values()]);
    const mySubs = ctx.subs.filter((s) => s.playerId === player.id && s.leagueDate >= start && s.leagueDate <= end);
    const perGame = new Map<string, number>();
    for (const s of mySubs) perGame.set(s.gameSlug, (perGame.get(s.gameSlug) ?? 0) + 1);
    const topShare = mySubs.length ? Math.max(...perGame.values()) / mySubs.length : 0;
    if (myFriSun >= 3 && myFriSun === maxFriSun && myFriSun * 2 >= myWins) persona = { lines: ["THE", "CLOSER"] };
    else if (topShare >= 0.4) persona = { lines: ["THE", "SPECIALIST"] };
    else if (daysPlayed === maxDays) persona = { lines: ["THE", "GRINDER"] };
    else persona = { lines: ["THE", "ALL-ROUNDER"] };
  }

  // PB (set inside the period; all-time only counts the last 14 days)
  const pbStart = mode === "all" ? addDays(ctx.today, -14) : start;
  const pbHit = findPb(ctx, player.id, pbStart, end);
  const pb = pbHit
    ? { text: `NEW BEST · ${short(pbHit.slug).toUpperCase()} ${pbHit.sub.displayResult.replace(/\*$/, "")}` }
    : null;

  // Calendar (month) / trophies (all)
  let calendar: MonthCard["calendar"] = null;
  let trophies: MonthCard["trophies"] = null;
  if (mode === "month") {
    const refMonth = end.slice(0, 7);
    const monthStart = `${refMonth}-01`;
    const days: CalendarDay[] = [];
    const counts = { first: 0, second: 0, third: 0, fourthPlus: 0 };
    const firstEver = ctx.subs.filter((x) => x.playerId === player.id).reduce((m, x) => (x.leagueDate < m ? x.leagueDate : m), "9999-12-31");
    for (const d of listDatesInRange(start > monthStart ? start : monthStart, end)) {
      const di = dayInfo(ctx, d);
      const r = di.ranks.find((x) => x.playerId === player.id);
      let place: CalendarDay["place"];
      if (!r) place = d < firstEver ? "blank" : "missed";
      else if (di.ranks[0].points === 0) place = null;
      else {
        place = r.rank;
        if (r.rank === 1) counts.first++;
        else if (r.rank === 2) counts.second++;
        else if (r.rank === 3) counts.third++;
        else counts.fourthPlus++;
      }
      days.push({ date: Number(d.slice(8, 10)), place });
    }
    calendar = {
      monthLabel: monthName(end),
      firstWeekday: (dowIndex(monthStart) + 6) % 7,
      days,
      counts,
    };
  } else {
    trophies = weeks.map((w) => {
      const r = rankIn(w);
      return { weekLabel: `W${isoWeek(w.monday)}`, place: r <= 3 ? r : null };
    });
  }

  // Rival (>= 4 shared days)
  let rival: MonthCard["rival"] = null;
  {
    let best: { p: Player; won: number; lost: number; shared: number } | null = null;
    for (const p of ctx.players) {
      if (p.id === player.id) continue;
      let won = 0;
      let lost = 0;
      let shared = 0;
      for (const d of myDates) {
        const di = dayInfo(ctx, d);
        if (!di.active.includes(p.id)) continue;
        shared++;
        const a = di.points.get(player.id) ?? 0;
        const b = di.points.get(p.id) ?? 0;
        if (a > b) won++;
        else if (b > a) lost++;
      }
      if (
        shared >= 4 &&
        (!best ||
          shared > best.shared ||
          (shared === best.shared && Math.abs(won - lost) < Math.abs(best.won - best.lost)) ||
          (shared === best.shared && Math.abs(won - lost) === Math.abs(best.won - best.lost) && p.name < best.p.name))
      )
        best = { p, won, lost, shared };
    }
    if (best)
      rival = {
        playerId: best.p.id,
        name: best.p.name,
        color: best.p.color,
        initial: best.p.avatarInitials,
        won: best.won,
        lost: best.lost,
        shared: best.shared,
      };
  }

  return { ...base, state, isLive, tied: false, sentence, persona, pb, calendar, trophies, rival };
}

const titleCase = (s: string) => s.charAt(0) + s.slice(1).toLowerCase();

// ---------------------------------------------------------------------------------------------
// League card
// ---------------------------------------------------------------------------------------------

export interface LeagueOpts {
  /** Any date inside the league week (default: today). */
  date?: string;
}

export function buildLeagueCard(input: CardInput, opts: LeagueOpts = {}): LeagueCard {
  return leagueFrom(makeCtx(input), opts);
}

function leagueFrom(ctx: Ctx, opts: LeagueOpts): LeagueCard {
  const date = clampDate(ctx, opts.date);
  const monday = mondayOf(date);
  const w = weekInfo(ctx, monday);
  const weekNumber = isoWeek(monday);
  const live = !w.final;
  const daysTotal = w.dates.length;
  const metaRight = `WEEK ${weekNumber} · ${live ? (w.end === w.sunday ? "FINAL DAY" : `${weekdayShortUpper(w.end)} SO FAR`) : "FINAL"}`;

  const rows: LeagueRow[] = w.rows.map((r) => {
    let daysWon = 0;
    for (const d of w.dates) {
      const dr = dayInfo(ctx, d).ranks.find((x) => x.playerId === r.player.id);
      if (dr && dr.rank === 1 && dr.points > 0) daysWon++;
    }
    return {
      rank: r.rank,
      playerId: r.player.id,
      name: r.player.name,
      initial: r.player.avatarInitials,
      color: r.player.color,
      points: r.totalPoints,
      daysWon,
      daysTotal,
    };
  });

  const base = {
    kind: "league" as const,
    metaLeft: "FATHERDLE" as const,
    metaRight,
    weekNumber,
    weekStart: monday,
    weekEnd: w.sunday,
    rows,
    daysElapsed: daysTotal,
    leadChanges: w.leadChanges,
  };

  if (rows.length === 0) {
    return {
      ...base,
      state: "empty",
      isLive: live,
      tied: false,
      title: "QUIET WEEK",
      name: "Nobody yet",
      names: [],
      playerColor: "#948F84",
      verdict: null,
      sentence: date === monday ? `Week ${weekNumber} starts now.` : "No results this week.",
      decidedDay: null,
      decidedGame: null,
    };
  }

  const top = rows.filter((r) => r.rank === 1);
  const tied = top.length > 1;
  const second = rows.find((r) => r.rank > 1);
  const margin = second ? top[0].points - second.points : 0;
  const names = top.map((r) => r.name);
  const title = tied ? (live ? "LEADERS" : "CHAMPIONS") : live ? "LEADER" : "CHAMPION";
  const championId = top[0].playerId;
  const totalResults = w.rows.reduce((a, r) => a + r.gamesPlayed, 0);
  const left = listDatesInRange(addDays(w.end, 1), w.sunday).length;

  // Lead timeline of the leader
  const series = w.series;
  const ranks = series.map((s) => s.rankByPlayer[championId]);
  let holdFrom = -1;
  for (let i = ranks.length - 1; i >= 0 && ranks[i] === 1; i--) holdFrom = i;
  const firstRanked = ranks.findIndex((r) => r !== null && r !== undefined);

  const NUM_WORD = ["no", "one", "two", "three", "four", "five", "six", "seven"];
  const word = (n: number) => NUM_WORD[n] ?? String(n);
  const lcText = (n: number) => (n === 0 ? "no lead changes" : n === 1 ? "one lead change" : `${word(n)} lead changes`);
  let verdict: string[];
  let sentence = "";
  if (tied) {
    verdict = ["JOINT"];
    sentence = live
      ? `Level after ${weekdayLong(w.end)}, with ${lcText(w.leadChanges)}.`
      : `Couldn't be split after ${word(daysTotal)} days, with ${lcText(w.leadChanges)}.`;
  } else if (live) {
    verdict = second ? [pts(margin), "CLEAR"] : ["SOLE", "ENTRY"];
    const toPlay = left === 0 ? "the last day still in play" : left === 1 ? "one day to play" : `${word(left)} days to play`;
    sentence =
      holdFrom <= firstRanked
        ? `Ahead from the start, with ${toPlay}.`
        : `Ahead since ${weekdayLong(series[holdFrom].date)}, with ${toPlay}.`;
  } else {
    verdict = second ? [pts(margin), "CLEAR"] : ["SOLE", "ENTRY"];
  }

  let decidedDay: string | null = null;
  let decidedGame: GameSlug | null = null;
  if (!tied && !live) {
    if (w.leadChanges === 0 || holdFrom <= firstRanked) {
      sentence = "Led from the first day to the last.";
    } else {
      decidedDay = series[holdFrom].date;
      const di = dayInfo(ctx, decidedDay);
      let bestGain = -Infinity;
      for (const g of di.counted.filter((x) => x.status === "Qualified")) {
        const mineR = g.rankings.find((r) => r.playerId === championId);
        if (!mineR) continue;
        const rival = g.rankings.filter((r) => r.playerId !== championId).reduce((m, r) => Math.max(m, r.leaguePoints), 0);
        if (mineR.leaguePoints - rival > bestGain) {
          bestGain = mineR.leaguePoints - rival;
          decidedGame = g.gameSlug;
        }
      }
      const lc = w.leadChanges;
      const tail = lc === 1 ? "with one lead change along the way" : `with ${lc} lead changes along the way`;
      sentence = decidedGame
        ? `Decided ${weekdayLong(decidedDay)} on ${gameOf(decidedGame).name}, ${tail}.`
        : `Decided ${weekdayLong(decidedDay)}, ${tail}.`;
    }
  }
  verdict = second && !tied && !live ? pickVerdict(sentence, verdict, ["CLEAR", "WINNER"]) : verdict;

  const state: CardState = totalResults <= 2 ? "low" : live ? "live" : "final";
  return {
    ...base,
    state,
    isLive: live,
    tied,
    title,
    name: names.join(" & "),
    names,
    playerColor: top[0].color,
    verdict,
    sentence,
    decidedDay,
    decidedGame,
  };
}

// ---------------------------------------------------------------------------------------------
// Game card
// ---------------------------------------------------------------------------------------------

export interface GameOpts {
  slug: GameSlug;
  period?: "day" | "week" | "month" | "all";
  date?: string;
}

export function buildGameCard(input: CardInput, opts: GameOpts): GameCard {
  return gameFrom(makeCtx(input), opts);
}

const bestOf = (xs: Submission[]): Submission | null =>
  xs.length ? xs.reduce((b, s) => (compareGameSubmissions(s, b) < 0 ? s : b)) : null;

function distribution(values: number[], labels: string[], min: number, capLast = true): Array<{ label: string; count: number }> {
  return labels.map((label, i) => ({
    label,
    count: values.filter((v) => (capLast && i === labels.length - 1 ? v >= min + i : v === min + i)).length,
  }));
}

const topIdx = (bars: Array<{ count: number }>) =>
  bars.reduce((bi, b, i, arr) => (b.count > arr[bi].count ? i : bi), 0);

function buildSpecial(ctx: Ctx, slug: GameSlug, subs: Submission[], upTo: string): GameSpecial | null {
  if (subs.length < 5) return null;
  switch (slug) {
    case "wordle":
    case "flagle":
    case "metrodle": {
      const bars = [1, 2, 3, 4, 5, 6].map((n) => ({
        label: String(n),
        count: subs.filter((s) => !s.failed && s.primaryValue === n).length,
      }));
      bars.push({ label: "X", count: subs.filter((s) => s.failed).length });
      return { kind: "attempts", bars, topIndex: topIdx(bars) };
    }
    case "maptap": {
      const rounds = subs.map((s) => {
        const r = safeMeta(s).rounds;
        return Array.isArray(r) ? (r as Array<{ score?: unknown }>).map((x) => asNum(x.score) ?? 0) : [];
      }).filter((r) => r.length >= 5);
      if (rounds.length < 5) return null;
      const avgOf = (idx: number[]) => {
        const vals = rounds.flatMap((r) => idx.map((i) => r[i]));
        return Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
      };
      const rings = [
        { label: "EASY r1-2", pct: avgOf([0, 1]) },
        { label: "MEDIUM r3-4", pct: avgOf([2, 3]) },
        { label: "HARD r5", pct: avgOf([4]) },
      ];
      return { kind: "maptapRings", rings, weakest: rings.reduce((w, r, i, a) => (r.pct < a[w].pct ? i : w), 0) };
    }
    case "geoguessr": {
      const rounds = subs.map((s) => {
        const r = safeMeta(s).rounds;
        return Array.isArray(r) ? (r as Array<{ points?: unknown }>).map((x) => asNum(x.points) ?? 0) : [];
      }).filter((r) => r.length >= 5);
      if (rounds.length < 5) return null;
      const rings = [0, 1, 2, 3, 4].map((i) => ({
        label: `R${i + 1}`,
        pct: Math.round((rounds.reduce((a, r) => a + r[i], 0) / rounds.length / 5000) * 100),
      }));
      return { kind: "roundRings", rings, weakest: rings.reduce((w, r, i, a) => (r.pct < a[w].pct ? i : w), 0) };
    }
    case "whenography": {
      const rounds = subs.map((s) => {
        const r = safeMeta(s).rounds;
        return Array.isArray(r) ? (r as Array<{ yearsOff?: unknown }>).map((x) => asNum(x.yearsOff) ?? 0) : [];
      }).filter((r) => r.length >= 5);
      if (rounds.length < 5) return null;
      const out = [0, 1, 2, 3, 4].map((i) => ({
        label: `R${i + 1}`,
        avgYearsOff: Math.round(rounds.reduce((a, r) => a + r[i], 0) / rounds.length),
      }));
      return { kind: "yearsOff", rounds: out, weakest: out.reduce((w, r, i, a) => (r.avgYearsOff > a[w].avgYearsOff ? i : w), 0) };
    }
    case "connections": {
      const mistakes = [0, 1, 2, 3, 4].map((n) => ({
        label: String(n),
        count: subs.filter((s) => (asNum(safeMeta(s).mistakes) ?? s.primaryValue) === n).length,
      }));
      const pf = new Map<string, number>();
      let purple = 0;
      for (const s of subs) {
        const order = connectionsRows(s.rawText).filter((r) => new Set(r).size === 1).map((r) => r[0]);
        if (order[0] === "purple") {
          purple++;
          pf.set(s.playerId, (pf.get(s.playerId) ?? 0) + 1);
        }
      }
      const topPlayer = [...pf.entries()].sort((a, b) => b[1] - a[1])[0];
      return {
        kind: "connections",
        mistakes,
        purpleFirst: { count: purple, top: topPlayer ? ctx.playerById.get(topPlayer[0])?.name ?? null : null },
      };
    }
    case "strands": {
      const bars = distribution(subs.map((s) => s.primaryValue), ["0", "1", "2", "3+"], 0);
      return { kind: "distribution", title: "HINTS", bars, topIndex: topIdx(bars), unsolved: 0 };
    }
    case "catfishing": {
      const bars = [
        { label: "≤5", count: subs.filter((s) => s.primaryValue <= 5).length },
        ...[6, 7, 8, 9, 10].map((n) => ({ label: String(n), count: subs.filter((s) => s.primaryValue === n).length })),
      ];
      return { kind: "distribution", title: "CORRECT", bars, topIndex: topIdx(bars), unsolved: 0 };
    }
    case "flagments": {
      const solved = subs.filter((s) => !s.failed);
      const bars = distribution(solved.map((s) => asNum(safeMeta(s).peeks) ?? s.secondaryValue ?? 0), ["0", "1", "2", "3+"], 0);
      return { kind: "distribution", title: "PEEKS", bars, topIndex: topIdx(bars), unsolved: subs.length - solved.length };
    }
    case "flagcognito": {
      const taps = subs.map((s) => s.secondaryValue ?? 0);
      const lo = Math.min(...taps);
      const hi = Math.max(...taps);
      const step = Math.max(1, Math.ceil((hi - lo + 1) / 5));
      const bars = [0, 1, 2, 3, 4].map((i) => {
        const a = lo + i * step;
        const b = a + step - 1;
        return {
          label: step === 1 ? String(a) : `${a}-${b}`,
          count: taps.filter((t) => t >= a && t <= b).length,
        };
      });
      return { kind: "distribution", title: "TAPS", bars, topIndex: topIdx(bars), unsolved: 0 };
    }
    case "paintswirl":
    case "geocrumble":
    case "langle":
    case "chainle": {
      // One row per player: their best result in the period, best first
      const best = new Map<string, Submission>();
      for (const s of subs) {
        const cur = best.get(s.playerId);
        if (!cur || compareGameSubmissions(s, cur) < 0) best.set(s.playerId, s);
      }
      const ranked = [...best.values()].sort(compareGameSubmissions).filter((s) => ctx.playerById.has(s.playerId));
      if (!ranked.length) return null;
      const who = (s: Submission) => {
        const p = ctx.playerById.get(s.playerId)!;
        return { color: p.color, initial: p.avatarInitials };
      };
      if (slug === "geocrumble") {
        const info = ranked.map((s) => {
          const m = safeMeta(s);
          const pieces = Array.isArray(m.pieces) ? (m.pieces as unknown[]).map((x) => asNum(x) ?? 0) : [];
          const rs = Array.isArray(m.rounds) ? (m.rounds as Array<{ solved?: unknown }>) : [];
          return { who: who(s), pieces, solved: pieces.map((_, i) => rs[i]?.solved !== false) };
        });
        const n = Math.max(3, ...info.map((i) => i.pieces.length));
        const rounds = Array.from({ length: Math.min(n, 3) }, (_, r) => ({
          label: `R${r + 1}`,
          rows: info
            .filter((i) => i.pieces[r] !== undefined)
            .map((i) => ({ ...i.who, pieces: i.pieces[r], solved: i.solved[r] }))
            // Fewest pieces on top; an unsolved round sits below the solved ones
            .sort((a, b) => Number(b.solved) - Number(a.solved) || a.pieces - b.pieces),
        }));
        return { kind: "crumbRace", rounds };
      }
      if (slug === "paintswirl") {
        return {
          kind: "paintRows",
          rows: ranked.map((s) => {
            const tries = Array.isArray(safeMeta(s).tries) ? (safeMeta(s).tries as unknown[]).map((x) => asNum(x) ?? 0) : [];
            return { ...who(s), best: tries.length ? Math.max(...tries) : 0, total: Math.round(s.primaryValue) };
          }),
        };
      }
      if (slug === "langle") {
        return {
          kind: "langleRows",
          rows: ranked.map((s) => {
            const h = safeMeta(s).hardest as { level?: unknown; guesses?: unknown; accuracy?: unknown } | undefined;
            return { ...who(s), level: asNum(h?.level) ?? asNum(s.secondaryValue) ?? 1, guesses: asNum(h?.guesses), accuracy: asNum(h?.accuracy) ?? 0 };
          }),
        };
      }
      const rounds = Math.max(1, ...ranked.map((s) => asNum(safeMeta(s).rounds) ?? 5));
      return {
        kind: "chainRows",
        rounds,
        maxTotal: rounds * 1000,
        rows: ranked.map((s) => ({ ...who(s), squares: Array.isArray(safeMeta(s).squares) ? (safeMeta(s).squares as unknown[]).map(String) : [], total: s.primaryValue })),
      };
    }
    case "wordishingrilliontapdle": {
      let base = 0;
      let bonus = 0;
      for (const s of subs) {
        const mult = asNum(safeMeta(s).multiplier) ?? 1;
        const b = Math.round(s.primaryValue / (mult || 1));
        base += b;
        bonus += s.primaryValue - b;
      }
      const total = base + bonus || 1;
      const mk = (label: string, value: number) => ({ label, value, pct: Math.round((value / total) * 100) });
      return { kind: "composite", parts: [mk("BASE", base), mk("RARITY", bonus)], carried: null };
    }
    case "krillion":
    case "noillirk":
    case "huedle":
    case "poople": {
      const all = ctx.subs.filter((s) => s.gameSlug === slug && s.leagueDate <= upTo);
      const perPlayer = new Map<string, Submission>();
      for (const s of all) {
        const cur = perPlayer.get(s.playerId);
        if (!cur || compareGameSubmissions(s, cur) < 0) perPlayer.set(s.playerId, s);
      }
      const entries = [...perPlayer.values()]
        .sort(compareGameSubmissions)
        .slice(0, 3)
        .map((s) => {
          const p = ctx.playerById.get(s.playerId)!;
          return { name: p.name, color: p.color, initial: p.avatarInitials, value: s.displayResult, date: s.leagueDate };
        });
      return entries.length ? { kind: "pbLadder", entries } : null;
    }
    default:
      return null;
  }
}

function gameFrom(ctx: Ctx, opts: GameOpts): GameCard {
  const slug = opts.slug;
  const g = gameOf(slug);
  const date = clampDate(ctx, opts.date);
  const period = opts.period ?? "week";
  let start: string;
  let end: string;
  let live: boolean;
  let phrase: string;
  let metaTail: string;
  switch (period) {
    case "day": {
      start = end = date;
      live = dayInfo(ctx, date).live;
      phrase = "today";
      metaTail = formatSingleDateShort(date).toUpperCase();
      break;
    }
    case "month": {
      start = `${date.slice(0, 7)}-01`;
      const me = monthEndOf(date);
      end = me < ctx.today ? me : ctx.today;
      live = me >= ctx.today;
      phrase = "this month";
      metaTail = monthName(date);
      break;
    }
    case "all": {
      start = ctx.firstDate;
      end = ctx.today;
      live = true;
      phrase = "so far";
      metaTail = "ALL TIME";
      break;
    }
    default: {
      start = mondayOf(date);
      const sunday = addDays(start, 6);
      end = sunday < ctx.today ? sunday : ctx.today;
      live = sunday >= ctx.today;
      phrase = "this week";
      metaTail = `WEEK ${isoWeek(start)}`;
    }
  }
  const dates = listDatesInRange(start, end);
  const gameSubs = ctx.subs.filter((s) => s.gameSlug === slug && s.leagueDate >= start && s.leagueDate <= end);

  // Per-player wins/played over days on which the game counted
  const per = new Map<string, { won: number; played: number }>();
  let daysTotal = 0;
  let dayWinner: { name: string; display: string }[] = [];
  for (const d of dates) {
    const st = dayInfo(ctx, d).counted.find((x) => x.gameSlug === slug);
    if (!st) continue;
    daysTotal++;
    for (const r of st.rankings) {
      const e = per.get(r.playerId) ?? { won: 0, played: 0 };
      e.played++;
      if (r.placement === 1) e.won++;
      per.set(r.playerId, e);
    }
    if (period === "day") dayWinner = st.rankings.filter((r) => r.placement === 1).map((r) => ({ name: r.playerName, display: r.displayResult }));
  }
  const standingsList: GameCardPlayer[] = [...per.entries()]
    .map(([id, v]) => {
      const p = ctx.playerById.get(id)!;
      return { playerId: id, name: p.name, color: p.color, initial: p.avatarInitials, won: v.won, played: v.played };
    })
    .sort((a, b) => b.won - a.won || b.played - a.played || a.name.localeCompare(b.name));

  const meta = `${g.shortName.toUpperCase()} · ${metaTail}`;
  const common = {
    kind: "game" as const,
    metaLeft: "FATHERDLE" as const,
    metaRight: meta,
    period,
    slug,
    name: g.name,
    short: g.shortName,
  };

  if (gameSubs.length === 0 || standingsList.length === 0) {
    return {
      ...common,
      state: "empty",
      isLive: live,
      tied: false,
      sentence: `No ${g.name} results ${period === "day" ? "today" : phrase}.`,
      winner: null,
      rest: [],
      daysTotal: 0,
      results: 0,
      special: null,
      record: null,
    };
  }

  const win = standingsList[0];
  const rest = standingsList.slice(1);
  const tied = rest.length > 0 && rest[0].won === win.won && win.won > 0;
  const topRest = rest[0];
  let sentence: string;
  if (period === "day") {
    sentence =
      dayWinner.length > 1
        ? `${joinNames(dayWinner.map((x) => x.name))} shared the top spot.`
        : `${win.name} took it with ${dayWinner[0]?.display ?? "the best result"}.`;
  } else if (tied) {
    sentence = `${joinNames(standingsList.filter((p) => p.won === win.won).map((p) => p.name))} shared the wins ${phrase}.`;
  } else if (rest.length === 0) {
    sentence = `Only ${win.name} played it ${phrase}.`;
  } else if (win.won === daysTotal && daysTotal > 1) {
    sentence = `Nobody else got a look in ${phrase}.`;
  } else if (topRest.won === 0) {
    sentence = `Nobody else won it ${phrase}.`;
  } else if (topRest.won <= 1 && win.won >= 2) {
    sentence = `Nobody else won it more than once ${phrase}.`;
  } else {
    sentence = `${topRest.name} pushed ${win.name} hard, winning ${plural(topRest.won, "day")}.`;
  }

  const state: CardState = gameSubs.length <= 2 ? "low" : live ? "live" : "final";
  if (state === "low" && period !== "day")
    sentence = `${plural(gameSubs.length, "result")} so far ${phrase === "so far" ? "" : phrase}`.trim() + ".";

  // Special slot + record
  const special = buildSpecial(ctx, slug, gameSubs, end);
  let record: GameCard["record"] = null;
  const prior = ctx.subs.filter((s) => s.gameSlug === slug && s.leagueDate < start);
  const bestPrior = bestOf(prior);
  const bestNow = bestOf(gameSubs);
  if (prior.length >= 5 && bestPrior && bestNow && compareGameSubmissions(bestNow, bestPrior) < 0) {
    record =
      g.rankingDirection === "higher"
        ? { lines: ["BEST", "SCORE", num(bestNow.primaryValue)] }
        : { lines: ["BEST", "EVER", bestNow.displayResult.replace(/\*$/, "")] };
  }

  return {
    ...common,
    state,
    isLive: live,
    tied,
    sentence,
    winner: { playerId: win.playerId, name: win.name, color: win.color, won: win.won, played: win.played },
    rest: rest.map((r) => ({ playerId: r.playerId, name: r.name, color: r.color, initial: r.initial, won: r.won })),
    daysTotal,
    results: gameSubs.length,
    special: state === "low" ? null : special,
    record,
  };
}

// ---------------------------------------------------------------------------------------------
// Entry point used by the API route
// ---------------------------------------------------------------------------------------------

export type ShareCardKind = "today" | "todayGroup" | "week" | "month" | "all" | "league" | "game";

export interface ShareCardRequest {
  kind: ShareCardKind;
  playerId?: string;
  date?: string;
  game?: GameSlug;
  /** Preset (today|week|month|all) or "start..end". */
  period?: string;
}

/** Custom ranges map by length: 1 day -> today, up to 7 -> week, longer -> month. */
export function kindForRange(start: string, end: string): "today" | "week" | "month" {
  const n = listDatesInRange(start, end).length;
  return n <= 1 ? "today" : n <= 7 ? "week" : "month";
}

export function buildShareCard(input: CardInput, req: ShareCardRequest): ShareCardModel {
  const ctx = makeCtx(input);
  const range = req.period?.match(/^(\d{4}-\d{2}-\d{2})\.\.(\d{4}-\d{2}-\d{2})$/);
  const start = range ? range[1] : undefined;
  const end = range ? range[2] : undefined;
  const date = req.date ?? end;

  if (req.kind === "game") {
    let period: "day" | "week" | "month" | "all" = "week";
    if (start && end) period = { today: "day", week: "week", month: "month" }[kindForRange(start, end)] as "day" | "week" | "month";
    else if (req.period === "today") period = "day";
    else if (req.period === "month" || req.period === "all" || req.period === "week") period = req.period;
    return gameFrom(ctx, { slug: req.game ?? "maptap", period, date });
  }

  if (req.kind === "league") return leagueFrom(ctx, { date });
  if (req.kind === "todayGroup") return todayFrom(ctx, { scope: "group", date });

  // Player kinds: an explicit range overrides the requested kind by its length
  let kind: "today" | "week" | "month" | "all" = req.kind as "today" | "week" | "month" | "all";
  if (start && end) kind = kindForRange(start, end);
  switch (kind) {
    case "today":
      return todayFrom(ctx, { scope: "player", playerId: req.playerId, date });
    case "week":
      return weekFrom(ctx, { playerId: req.playerId, date });
    case "all":
      return monthFrom(ctx, { playerId: req.playerId, mode: "all" });
    default:
      return monthFrom(ctx, { playerId: req.playerId, mode: "month", date, start, end });
  }
}
