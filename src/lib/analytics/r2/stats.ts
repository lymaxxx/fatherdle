import { gameOf } from "@/lib/constants";
import type { DailyGameStanding, GameSlug, Player, RankedSubmission, Submission } from "@/lib/types";
import { calculateAllDailyStandings, compareGameSubmissions } from "../engine";
import { addDays, listDatesInRange, mondayOf } from "../dates";
import { isoWeek } from "../cards";
import { panelColorOf } from "./colors";
import { DAY_NAMES, DOW, nameList, peopleList, numWord, ordinalLower, plural, refOf, tieNames } from "./common";
import { longDate } from "./feed";
import { weekIdOf } from "./weekid";
import { playerColorOf } from "@/r2/tokens";
import type { R2Context, R2PlayerRef } from "./types";
import type {
  R2BestResultData,
  R2BlockSize,
  R2ClosestData,
  R2PairData,
  R2StatsBlock,
  R2StatsBlockId,
  R2StatsBlockMap,
  R2StatsBody,
  R2StatsGame,
  R2StatsLowData,
  R2StatsPeriod,
} from "./stats-types";
import "./stats-types";

export type { R2StatsBody } from "./stats-types";

// ---------------------------------------------------------------------------------------------------------------
// Constants and small helpers
// ---------------------------------------------------------------------------------------------------------------

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MONTHS_SHORT = MONTHS.map((m) => m.slice(0, 3));
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Period hero colours (design: today lime, week orange, month violet, all time pink). */
export const PERIOD_COLORS: Record<R2StatsPeriod, string> = { today: "#E6EB5E", week: "#FF8A3D", month: "#B79CF5", all: "#F2A7C3" };
const LIME = "#E6EB5E";
const PINK = "#F2A7C3";
const ORANGE = "#FF8A3D";
const VIOLET = "#B79CF5";

const fmt = (n: number) => Math.round(n).toLocaleString("en-US");
const word = numWord;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const round1 = (n: number) => Math.round(n * 10) / 10;
const dowOf = (date: string) => (new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7;
const dow3 = (date: string) => DOW[dowOf(date)][0] + DOW[dowOf(date)].slice(1).toLowerCase();
const dayName = (date: string) => DAY_NAMES[dowOf(date)];
const dayLabel = (date: string) => {
  const [, m, d] = date.split("-").map(Number);
  return `${d} ${MONTHS_SHORT[m - 1]}`;
};
const longDay = (date: string) => {
  const [, m, d] = date.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]}`;
};

function safeMeta(s: Submission): Record<string, unknown> {
  try {
    const m = JSON.parse(s.metadataJson || "{}");
    return m && typeof m === "object" ? (m as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : null);
const clean = (s: string) => s.replace(/\*$/, "");

function gameRef(slug: string): R2StatsGame {
  return { slug, name: gameOf(slug).name, color: panelColorOf(slug) };
}

/** Fixed maximum of a game's score (null = open-ended or guess-based). MapTap is out of 1,000. */
export function fixedMax(slug: string, meta: Record<string, unknown> = {}): number | null {
  switch (slug) {
    case "maptap":
    case "flagments":
      return 1000;
    case "geoguessr":
      return 25000;
    case "whenography":
      return num(meta.outOf) ?? 5000;
    case "flagcognito":
      return num(meta.outOf) ?? 3000;
    case "chainle":
      return num(meta.max) ?? (num(meta.rounds) ? num(meta.rounds)! * 1000 : null);
    case "geocrumble":
      return num(meta.max) ?? 3000;
    case "paintswirl":
      return num(meta.max) ?? 300;
    case "catfishing":
      return num(meta.maxScore) ?? 10;
    default:
      return null;
  }
}

const GUESS_GAMES = new Set<string>(["wordle", "flagle", "metrodle"]);

// ---------------------------------------------------------------------------------------------------------------
// Model: day cells and aggregation over the daily standings the engine already computes
// ---------------------------------------------------------------------------------------------------------------

interface Day {
  date: string;
  /** 0 = Monday */
  dow: number;
  points: Record<string, number>;
  /** Day place among players who posted that day (ties share). */
  places: Record<string, number>;
  /** Players who share their day place with someone else (only when they scored). */
  tied: Record<string, boolean>;
  played: string[];
  winners: string[];
  /** Games each player won outright (1st in a counted game with at least two players). */
  wins: Record<string, GameSlug[]>;
  /** Counted games that day / of those, contested (two or more results). */
  counted: number;
  contested: number;
  /** Counted games each player took part in. */
  took: Record<string, number>;
}

interface Agg {
  id: string;
  points: number;
  firsts: number;
  q: number;
  placeSum: number;
  posted: number;
  byGame: Record<string, number>;
}
type Ranked = Agg & { rank: number; avg: number | null };

interface Model {
  today: string;
  /** What was asked for: today, week, month, all or custom. */
  preset: string;
  start: string;
  end: string;
  /** The window ends today or later: live wording. */
  live: boolean;
  players: Player[];
  byId: Map<string, Player>;
  subs: Submission[];
  /** Standings of every game from `from` (the Monday of `start` for long periods) to `end`. */
  daily: DailyGameStanding[];
  days: Day[];
  dayOf: Map<string, Day>;
  scope: (date: string) => GameSlug[];
  activeGames: GameSlug[];
  ref: (id: string) => R2PlayerRef;
}

function aggregate(daily: DailyGameStanding[], a: string, b: string): Agg[] {
  const map = new Map<string, Agg>();
  for (const dg of daily) {
    if (dg.leagueDate < a || dg.leagueDate > b) continue;
    const counted = dg.status === "Qualified";
    for (const r of dg.rankings) {
      let e = map.get(r.playerId);
      if (!e) map.set(r.playerId, (e = { id: r.playerId, points: 0, firsts: 0, q: 0, placeSum: 0, posted: 0, byGame: {} }));
      e.posted++;
      if (!counted) continue;
      e.q++;
      e.points += r.leaguePoints;
      e.placeSum += r.placement;
      if (r.placement === 1) e.firsts++;
      e.byGame[dg.gameSlug] = (e.byGame[dg.gameSlug] ?? 0) + r.leaguePoints;
    }
  }
  return [...map.values()];
}

/** Same ordering and tie rule as the league table (points, first places, average placement, name). */
function rankAggs(rows: Agg[], byId: Map<string, Player>): Ranked[] {
  const withAvg = rows.map((r) => ({ ...r, rank: 0, avg: r.q > 0 ? Math.round((r.placeSum / r.q) * 100) / 100 : null }));
  const nm = (id: string) => byId.get(id)?.name ?? "";
  withAvg.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.firsts !== a.firsts) return b.firsts - a.firsts;
    if (a.avg !== null && b.avg !== null && a.avg !== b.avg) return a.avg - b.avg;
    return nm(a.id).localeCompare(nm(b.id));
  });
  withAvg.forEach((r, i) => {
    const p = withAvg[i - 1];
    r.rank = i > 0 && p.points === r.points && p.firsts === r.firsts && r.q > 0 ? p.rank : i + 1;
  });
  return withAvg;
}

function buildDays(daily: DailyGameStanding[], subs: Submission[], from: string, end: string): Day[] {
  const playedBy = new Map<string, Set<string>>();
  for (const s of subs) {
    if (s.leagueDate < from || s.leagueDate > end) continue;
    (playedBy.get(s.leagueDate) ?? playedBy.set(s.leagueDate, new Set()).get(s.leagueDate)!).add(s.playerId);
  }
  const byDate = new Map<string, DailyGameStanding[]>();
  for (const dg of daily) (byDate.get(dg.leagueDate) ?? byDate.set(dg.leagueDate, []).get(dg.leagueDate)!).push(dg);
  return listDatesInRange(from, end).map((date) => {
    const points: Record<string, number> = {};
    const took: Record<string, number> = {};
    const wins: Record<string, GameSlug[]> = {};
    let counted = 0;
    let contested = 0;
    for (const dg of byDate.get(date) ?? []) {
      if (dg.status !== "Qualified") continue;
      counted++;
      const fight = dg.submissionCount >= 2;
      if (fight) contested++;
      for (const r of dg.rankings) {
        points[r.playerId] = (points[r.playerId] ?? 0) + r.leaguePoints;
        took[r.playerId] = (took[r.playerId] ?? 0) + 1;
        if (fight && r.placement === 1) (wins[r.playerId] ??= []).push(dg.gameSlug);
      }
    }
    const played = [...(playedBy.get(date) ?? [])];
    const sorted = [...played].sort((a, b) => (points[b] ?? 0) - (points[a] ?? 0));
    const places: Record<string, number> = {};
    sorted.forEach((id, i) => {
      places[id] = i > 0 && (points[id] ?? 0) === (points[sorted[i - 1]] ?? 0) ? places[sorted[i - 1]] : i + 1;
    });
    const tied: Record<string, boolean> = {};
    for (const id of sorted) tied[id] = (points[id] ?? 0) > 0 && sorted.some((o) => o !== id && places[o] === places[id]);
    const top = sorted.length ? points[sorted[0]] ?? 0 : 0;
    const winners = top > 0 ? sorted.filter((id) => (points[id] ?? 0) === top) : [];
    return { date, dow: dowOf(date), points, places, tied, played, winners, wins, counted, contested, took };
  });
}

type Block<K extends R2StatsBlockId = R2StatsBlockId> = Extract<R2StatsBlock, { id: K }>;

function blk<K extends R2StatsBlockId>(
  id: K,
  title: string,
  sentence: string,
  size: R2BlockSize,
  color: string | null,
  data: R2StatsBlockMap[K]
): Block<K> {
  return { id, title, sentence, size, color, data } as Block<K>;
}

// ---------------------------------------------------------------------------------------------------------------
// Result helpers shared by several blocks
// ---------------------------------------------------------------------------------------------------------------

function resultText(r: RankedSubmission): string {
  return clean(r.displayResult);
}

function gapInfo(dg: DailyGameStanding): { norm: number; tied: boolean; text: string } | null {
  const [a, b] = dg.rankings;
  if (!a || !b || a.failed || b.failed) return null;
  const tied = compareGameSubmissions(a, b) === 0;
  const diff = Math.abs(a.primaryValue - b.primaryValue);
  const slug = dg.gameSlug;
  if (tied) return { norm: 0, tied: true, text: "Joint 1st" };
  if (GUESS_GAMES.has(slug)) return { norm: diff / 6, tied, text: diff === 1 ? "One guess" : `${diff} guesses` };
  if (slug === "connections") return { norm: diff / 4, tied, text: diff === 1 ? "One mistake" : `${diff} mistakes` };
  if (slug === "strands") return { norm: diff / 4, tied, text: diff === 1 ? "One hint" : `${diff} hints` };
  const max = fixedMax(slug, safeMeta(a));
  if (max) return { norm: diff / max, tied, text: diff === 1 ? "One point" : `${fmt(diff)} points` };
  return { norm: diff / Math.max(Math.abs(a.primaryValue), Math.abs(b.primaryValue), 1), tied, text: "A narrow margin" };
}

/** Games whose scores are small counts: a tie there is the usual outcome, not a near miss. */
const COUNT_GAMES = new Set<string>([...GUESS_GAMES, "connections", "strands", "huedle"]);

function closestIn(m: Model, dgs: DailyGameStanding[], countedOnly: boolean): R2ClosestData | null {
  let best: { dg: DailyGameStanding; info: NonNullable<ReturnType<typeof gapInfo>> } | null = null;
  const trivial = (dg: DailyGameStanding, info: { tied: boolean }) => (info.tied && COUNT_GAMES.has(dg.gameSlug) ? 1 : 0);
  for (const dg of dgs) {
    if (dg.rankings.length < 2 || (countedOnly && dg.status !== "Qualified")) continue;
    const info = gapInfo(dg);
    if (!info) continue;
    if (!best) {
      best = { dg, info };
      continue;
    }
    const a = trivial(dg, info);
    const b = trivial(best.dg, best.info);
    if (
      a < b ||
      (a === b &&
        (info.norm < best.info.norm ||
          (info.norm === best.info.norm && (dg.submissionCount > best.dg.submissionCount || (dg.submissionCount === best.dg.submissionCount && gameOf(dg.gameSlug).name < gameOf(best.dg.gameSlug).name)))))
    )
      best = { dg, info };
  }
  if (!best) return null;
  const [a, b] = best.dg.rankings;
  return {
    game: gameRef(best.dg.gameSlug),
    date: best.dg.leagueDate,
    dow: dayName(best.dg.leagueDate),
    first: { player: m.ref(a.playerId), result: resultText(a) },
    second: { player: m.ref(b.playerId), result: resultText(b) },
    tied: best.info.tied,
    gapText: best.info.text,
  };
}

function closestSentence(c: R2ClosestData, when: string): string {
  const at = when ? ` ${when}` : "";
  if (c.tied) return `${c.game.name}${at} ended in a tie for first.`;
  const g = c.gapText.toLowerCase();
  if (g === "one guess") return `${c.game.name}${at} came down to the last guess.`;
  if (g.startsWith("one ")) return `${c.game.name}${at} was decided by ${g.slice(4) === "point" ? "a single point" : `a single ${g.slice(4)}`}.`;
  if (g.endsWith("guesses")) return `${c.game.name}${at} was decided by ${g}.`;
  if (g === "a narrow margin") return `${c.game.name}${at} was a narrow call.`;
  return `${c.game.name}${at} was decided by ${g}.`;
}

/** Wins in contested counted games, per player and game. */
function winTally(daily: DailyGameStanding[], a: string, b: string): Map<string, Map<string, number>> {
  const out = new Map<string, Map<string, number>>();
  for (const dg of daily) {
    if (dg.leagueDate < a || dg.leagueDate > b || dg.status !== "Qualified" || dg.submissionCount < 2) continue;
    for (const r of dg.rankings) {
      if (r.placement !== 1) continue;
      const mm = out.get(r.playerId) ?? out.set(r.playerId, new Map()).get(r.playerId)!;
      mm.set(dg.gameSlug, (mm.get(dg.gameSlug) ?? 0) + 1);
    }
  }
  return out;
}

/** Each player's most-won game with at least `minWins` wins. */
function bestGames(m: Model, a: string, b: string, minWins: number) {
  const tally = winTally(m.daily, a, b);
  const gameTotals = new Map<string, number>();
  for (const per of tally.values()) for (const [g, n] of per) gameTotals.set(g, (gameTotals.get(g) ?? 0) + n);
  const rows: { player: R2PlayerRef; game: R2StatsGame; wins: number }[] = [];
  for (const [id, per] of tally) {
    const best = [...per.entries()].sort(
      (x, y) => y[1] - x[1] || y[1] / (gameTotals.get(y[0]) ?? 1) - x[1] / (gameTotals.get(x[0]) ?? 1) || x[0].localeCompare(y[0])
    )[0];
    if (best && best[1] >= minWins && m.byId.has(id)) rows.push({ player: m.ref(id), game: gameRef(best[0]), wins: best[1] });
  }
  rows.sort((x, y) => y.wins - x.wins || x.player.name.localeCompare(y.player.name));
  return rows;
}

/** "Lochy and Maksim have each taken Wordle 6 times, the most of any player." Joint holders are named (two at most). */
function bestGamesSentence(rows: { player: R2PlayerRef; game: R2StatsGame; wins: number }[], verb: "taken" | "won"): string {
  const top = rows.filter((r) => r.wins === rows[0].wins);
  const t = rows[0];
  if (top.length === 1) return `${t.player.name} has ${verb} ${t.game.name} ${t.wins} times, the most of any player and game.`;
  const who = tieNames(top.map((r) => r.player.name)).text;
  return new Set(top.map((r) => r.game.slug)).size === 1
    ? `${who} have each ${verb} ${t.game.name} ${t.wins} times, the most of any player.`
    : `${who} have each ${verb} a game ${t.wins} times, the most of any player.`;
}

function recordValue(s: Submission): string {
  const meta = safeMeta(s);
  switch (s.gameSlug) {
    case "wordle":
    case "flagle":
    case "metrodle":
      return `in ${s.primaryValue}`;
    case "connections": {
      const mistakes = typeof meta.mistakes === "number" ? meta.mistakes : s.primaryValue;
      return `${mistakes} err`;
    }
    case "strands":
      return `${typeof meta.hints === "number" ? meta.hints : s.primaryValue} hints`;
    case "huedle":
      return `${s.primaryValue} moves`;
    case "maptap":
    case "geoguessr":
    case "flagments":
    case "whenography":
    case "flagcognito":
    case "chainle":
    case "geocrumble":
    case "paintswirl":
      return fmt(s.primaryValue);
    case "catfishing":
      return `${s.primaryValue}/${fixedMax("catfishing", meta)}`;
    default:
      return clean(s.displayResult);
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Weeks (month and all time)
// ---------------------------------------------------------------------------------------------------------------

interface WeekRec {
  monday: string;
  sunday: string;
  finished: boolean;
  live: boolean;
  rows: Ranked[];
  champions: string[];
}

function weeksOf(m: Model, a: string): WeekRec[] {
  const out: WeekRec[] = [];
  for (let mon = mondayOf(a); mon <= m.end; mon = addDays(mon, 7)) {
    const sunday = addDays(mon, 6);
    const rows = rankAggs(aggregate(m.daily, mon, sunday < m.end ? sunday : m.end), m.byId);
    if (rows.length < 2) continue; // one player on their own is not a league
    const finished = sunday <= m.end && sunday < m.today;
    const live = !finished && mon <= m.today && sunday >= m.today;
    const top = rows[0];
    const champions = top && top.points > 0 ? rows.filter((r) => r.rank === 1).map((r) => r.id) : [];
    out.push({ monday: mon, sunday, finished, live, rows, champions });
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// TODAY
// ---------------------------------------------------------------------------------------------------------------

/** Games the room really plays: tracked on `date` and with at least one result in the 14 days up to and including it. */
function liveGames(subs: Submission[], scope: (date: string) => GameSlug[], date: string): Set<string> {
  const since = addDays(date, -14);
  const seen = new Set<string>();
  for (const s of subs) if (s.leagueDate >= since && s.leagueDate <= date) seen.add(s.gameSlug);
  return new Set(scope(date).filter((g) => seen.has(g)));
}

function todayBlocks(m: Model): Block[] {
  const date = m.end;
  const isToday = date === m.today;
  const day = m.dayOf.get(date)!;
  const dgs = m.daily.filter((d) => d.leagueDate === date);
  const counted = dgs.filter((d) => d.status === "Qualified").length;
  const live = liveGames(m.subs, m.scope, date);
  const total = live.size;
  const out: Block[] = [];
  const ref = m.ref;

  // 1. day leader
  const scored = day.played.filter((id) => (day.points[id] ?? 0) > 0).sort((a, b) => (day.points[b] ?? 0) - (day.points[a] ?? 0) || (m.byId.get(a)?.name ?? "").localeCompare(m.byId.get(b)?.name ?? ""));
  if (scored.length) {
    const top = day.points[scored[0]];
    const leaders = scored.filter((id) => day.points[id] === top);
    const second = scored.find((id) => day.points[id] < top);
    const gap = second && leaders.length === 1 ? top - day.points[second] : null;
    const names = leaders.map((id) => m.byId.get(id)!.name);
    const final = !isToday;
    const verdict = leaders.length > 1 ? (final ? "shared the day" : "are joint leaders") : final ? "won the day" : "leads the day";
    const gamesWon = (day.wins[leaders[0]] ?? []).length;
    out.push(
      blk(
        "day-leader",
        final ? "Day winner" : "Day leader · so far",
        leaders.length > 1
          ? `${tieNames(names).text}, joint ${final ? "winners" : "leaders"} on ${top} points.`
          : `${names[0]} ${verdict}${gap != null ? `, ${m.byId.get(second!)!.name} is ${gap} behind` : ""}.`,
        "large",
        LIME,
        { leaders: leaders.map(ref), points: top, gap, runnerUp: second ? ref(second) : null, gamesWon, counted, total, final, verdict }
      )
    );
  }

  // 2. still to play (today only)
  if (isToday) {
    const recent = new Set<string>();
    for (const s of m.subs) if (s.leagueDate >= addDays(date, -14) && s.leagueDate < date) recent.add(s.playerId);
    for (const id of day.played) recent.add(id);
    const posts = new Map<string, number>();
    for (const s of m.subs) if (s.leagueDate === date) posts.set(s.playerId, (posts.get(s.playerId) ?? 0) + 1);
    const most = Math.max(0, ...posts.values());
    const waiting = [...recent]
      .filter((id) => m.byId.has(id) && (m.byId.get(id)!.joinedAt <= date))
      .map((id) => ({ id, n: posts.get(id) ?? 0 }))
      .filter((x) => x.n === 0 || x.n * 2 < most)
      .sort((a, b) => a.n - b.n || (m.byId.get(a.id)!.name).localeCompare(m.byId.get(b.id)!.name))
      .map((x) => ({ player: ref(x.id), posted: x.n, text: x.n === 0 ? "nothing yet" : `${plural(x.n, "game")} posted` }));
    const pending = dgs
      .filter((d) => d.status === "Pending" && live.has(d.gameSlug))
      .sort((a, b) => b.submissionCount - a.submissionCount || gameOf(a.gameSlug).name.localeCompare(gameOf(b.gameSlug).name));
    const started = pending.filter((d) => d.submissionCount > 0);
    const open = pending.slice(0, 6).map((d) => ({ slug: d.gameSlug, name: gameOf(d.gameSlug).name, have: d.submissionCount, need: d.requiredCount }));
    // an empty room has nobody to wait for
    if (day.played.length > 0 || recent.size > 0) {
      const list = (ns: string[]) => peopleList(ns);
      const none = waiting.filter((w) => w.posted === 0).map((w) => w.player.name);
      const some = waiting.filter((w) => w.posted > 0);
      const parts: string[] = [];
      if (none.length) parts.push(`${list(none)} ${none.length === 1 ? "hasn't" : "haven't"} posted.`);
      if (some.length === 1) parts.push(`${some[0].player.name} has posted ${plural(some[0].posted, "game")}.`);
      else if (some.length > 1) parts.push(`${list(some.map((w) => w.player.name))} have only posted a few.`);
      if (!parts.length && day.played.length > 0) parts.push("Everyone has posted.");
      const lead = parts.join(" ");
      if (lead || open.length) {
        out.push(
          blk(
            "still-to-play",
            "Still to play",
            started.length ? `${lead} ${plural(started.length, "game")} ${started.length === 1 ? "needs" : "need"} more posts to count.`.trim() : lead,
            "tall",
            null,
            { waiting: waiting.slice(0, 6), open, moreOpen: Math.max(0, pending.length - open.length) }
          )
        );
      }
    }
  }

  // 3. photo finish
  const close = closestIn(m, dgs, false);
  if (close) out.push(blk("photo-finish", "Photo finish", closestSentence(close, ""), "small", PINK, close));

  // 4. best result against its maximum
  const best = bestResult(m, dgs, date);
  if (best) {
    const name = best.player.name;
    const sentence =
      best.record === "alltime"
        ? `${name}'s ${best.game.name} is the best this room has seen.`
        : best.record === "personal"
        ? `${name}'s best ${best.game.name} yet.`
        : `${name}'s ${best.game.name} is the strongest score against its maximum${isToday ? " today" : ""}.`;
    out.push(blk("best-result", isToday ? "Best result of the day" : "Best result", sentence, "small", ORANGE, best));
  }

  // 5. clean sweeps
  const sweeps: Block<"clean-sweeps">["data"]["items"] = [];
  for (const dg of dgs) {
    for (const r of dg.rankings) {
      if (r.failed) continue;
      const meta = safeMeta(r);
      if (dg.gameSlug === "connections" && (typeof meta.mistakes === "number" ? meta.mistakes : r.primaryValue) === 0)
        sweeps.push({ player: ref(r.playerId), game: gameRef("connections"), text: "0 mistakes" });
      else if (dg.gameSlug === "wordle" && r.primaryValue <= 2) sweeps.push({ player: ref(r.playerId), game: gameRef("wordle"), text: `in ${r.primaryValue}` });
      else if (dg.gameSlug === "strands" && (typeof meta.hints === "number" ? meta.hints : r.primaryValue) === 0)
        sweeps.push({ player: ref(r.playerId), game: gameRef("strands"), text: "0 hints" });
    }
  }
  if (sweeps.length) {
    out.push(blk("clean-sweeps", "Clean sweeps", `${plural(sweeps.length, "flawless solve")} ${isToday ? "today" : "that day"}.`, "small", null, { items: sweeps.slice(0, 5) }));
  }
  return out;
}

function bestResult(m: Model, dgs: DailyGameStanding[], date: string): R2BestResultData | null {
  let top: { r: RankedSubmission; ratio: number; max: number } | null = null;
  for (const dg of dgs) {
    for (const r of dg.rankings) {
      if (r.failed) continue;
      const max = fixedMax(dg.gameSlug, safeMeta(r));
      if (!max || !(r.primaryValue > 0)) continue;
      const ratio = r.primaryValue / max;
      if (!top || ratio > top.ratio) top = { r, ratio, max };
    }
  }
  if (!top) return null;
  const { r, max } = top;
  const prior = m.subs.filter((s) => s.gameSlug === r.gameSlug && s.leagueDate < date && !s.failed);
  const bestPrior = [...prior].sort(compareGameSubmissions)[0];
  const mine = prior.filter((s) => s.playerId === r.playerId);
  const bestMine = [...mine].sort(compareGameSubmissions)[0];
  let record: R2BestResultData["record"] = null;
  if (prior.length >= 5 && bestPrior && compareGameSubmissions(r, bestPrior) < 0) record = "alltime";
  else if (mine.length >= 3 && bestMine && compareGameSubmissions(r, bestMine) < 0) record = "personal";
  return { player: m.ref(r.playerId), game: gameRef(r.gameSlug), score: fmt(r.primaryValue), of: `/ ${fmt(max)}`, record };
}

// ---------------------------------------------------------------------------------------------------------------
// WEEK (also a custom range of 2 to 7 days)
// ---------------------------------------------------------------------------------------------------------------

function weekBlocks(m: Model): Block[] {
  const out: Block[] = [];
  const ref = m.ref;
  const win = m.days.filter((d) => d.date >= m.start && d.date <= m.end);
  const active = win.filter((d) => d.played.length > 0);
  const final = !m.live;
  const total = rankAggs(aggregate(m.daily, m.start, m.end), m.byId);
  const players = total.filter((r) => r.posted > 0);
  if (players.length < 2) return out;
  const nm = (id: string) => m.byId.get(id)!.name;

  // cumulative ranks per day
  const cum = win.map((d) => rankAggs(aggregate(m.daily, m.start, d.date), m.byId));
  const soleLeader = (rows: Ranked[]) => {
    const tops = rows.filter((r) => r.rank === 1 && r.points > 0);
    return tops.length === 1 ? tops[0].id : null;
  };
  const leaders = cum.map(soleLeader);

  // 1. the race (a two-player room only gets the rivalry and gap blocks)
  const crowd = players.length >= 3;
  if (active.length >= 2 && crowd) {
    const finalOrder = players.slice(0, 10);
    const rows = finalOrder.map((p) => ({
      player: ref(p.id),
      places: cum.map((rows2, i) => {
        if (win[i].date > m.end) return null;
        const r = rows2.find((x) => x.id === p.id);
        return r && r.posted > 0 ? r.rank : null;
      }),
    }));
    const topRows = players.filter((p) => p.rank === 1 && p.points > 0);
    let sentence = "";
    let since: number | null = null;
    if (topRows.length > 1) {
      sentence = `${tieNames(topRows.map((r) => nm(r.id))).text} are level at the top${final ? " at the end" : ""}.`;
    } else if (topRows.length === 1) {
      const L = topRows[0].id;
      let s = win.length - 1;
      while (s > 0 && leaders[s - 1] === L) s--;
      // first day with data counts as the start
      const firstActive = win.findIndex((d) => d.played.length > 0);
      if (s <= firstActive) {
        since = 0;
        sentence = final ? `${nm(L)} led from the first day and won.` : `${nm(L)} has led from the first day.`;
      } else {
        since = s;
        const when = win[s].date === m.today ? "today" : `on ${dayName(win[s].date)}`;
        sentence = final ? `${nm(L)} took the lead ${when} and never lost it.` : win[s].date === m.today ? `${nm(L)} took the lead today.` : `${nm(L)} took the lead ${when} and has held it since.`;
      }
    }
    if (sentence) {
      out.push(
        blk("race", "The race", sentence, "large", ORANGE, {
          days: win.map((d) => ({ date: d.date, dow: DOW[d.dow] })),
          rows,
          leaderIds: topRows.map((r) => r.id),
          sinceIndex: since,
        })
      );
    }
  }

  // 2. gap to the top (live only)
  const leaderRow = total[0];
  if (!final && leaderRow && leaderRow.points > 0 && players.length >= 2) {
    const contested = m.daily.filter((d) => d.leagueDate >= m.start && d.leagueDate <= m.end && d.status === "Qualified" && d.submissionCount >= 2);
    const w = Math.max(2, Math.round(contested.reduce((a, d) => a + d.submissionCount, 0) / Math.max(1, contested.length)));
    const weekMode = m.preset === "week" && mondayOf(m.start) === m.start;
    const daysLeft = weekMode ? Math.max(0, 7 - win.length) : null;
    const perDay = contested.length / Math.max(1, active.length);
    const chasers = total
      .slice(1, 4)
      .filter((r) => r.posted > 0)
      .map((r) => {
        const gap = leaderRow.points - r.points;
        const k = Math.max(1, Math.ceil(gap / w));
        const text = gap === 0 ? "level on points" : `${gap} pts behind · about ${k} game win${k > 1 ? "s" : ""}`;
        return { player: ref(r.id), gap, wins: gap === 0 ? 0 : k, text };
      })
      // someone who would need more wins than there are contested games left cannot catch up
      .filter((c) => daysLeft == null || c.wins <= daysLeft * perDay);
    if (chasers.length) {
      const toGo = weekMode ? "before Sunday" : "to catch up";
      out.push(
        blk("gap-to-top", "Gap to the top", `What each chaser needs ${toGo}.`, "tall", null, { leader: ref(leaderRow.id), winValue: w, chasers })
      );
    }
  }

  // 3. lead changes
  if (active.length >= 3 && crowd) {
    const changes: { date: string; dow: string; player: R2PlayerRef }[] = [];
    let last: string | null = null;
    win.forEach((d, i) => {
      const L = leaders[i];
      if (!L) return;
      if (last && L !== last) changes.push({ date: d.date, dow: DOW[d.dow][0] + DOW[d.dow].slice(1).toLowerCase(), player: ref(L) });
      last = L;
    });
    if (changes.length) {
      const firstActive = active[0];
      const everyDay = changes.length === active.length - 1;
      out.push(
        blk(
          "lead-changes",
          "Lead changes",
          everyDay ? `The lead has changed hands every day but ${dayName(firstActive.date)}.` : `The lead changed hands on ${nameList(changes.map((c) => c.dow))}.`,
          "wide",
          VIOLET,
          { count: changes.length, changes }
        )
      );
    }
  }

  // 4. best day
  if (crowd) {
    let best: { d: Day; ids: string[]; wins: number; pts: number } | null = null;
    const level: Day[] = [];
    for (const d of win) {
      if (d.contested < 3) continue;
      const per = Object.entries(d.wins).map(([id, g]) => ({ id, n: g.length }));
      const mx = Math.max(0, ...per.map((x) => x.n));
      if (mx < 2) continue;
      const cands = per.filter((x) => x.n === mx);
      const topPts = Math.max(...cands.map((c) => d.points[c.id] ?? 0));
      const ids = cands.filter((c) => (d.points[c.id] ?? 0) === topPts).map((c) => c.id);
      if (!best || mx > best.wins || (mx === best.wins && topPts > best.pts)) {
        best = { d, ids, wins: mx, pts: topPts };
        level.length = 0;
      } else if (mx === best.wins && topPts === best.pts) level.push(d);
    }
    if (best) {
      const games = [...new Set(best.d.wins[best.ids[0]])].slice(0, 8).map(gameRef);
      const who = tieNames(best.ids.map(nm));
      const also = level.length ? ` Level on ${nameList(level.slice(0, 2).map((d) => dow3(d.date)))} too.` : "";
      out.push(
        blk(
          "best-day",
          "Best day",
          `${who.text}, ${dayName(best.d.date)}${who.plural ? " (level)" : ""}: ${who.plural ? "each won" : "won"} ${best.wins} of ${best.d.contested} contested games.${also}`,
          "wide",
          null,
          { winners: best.ids.map(ref), date: best.d.date, dayName: dayName(best.d.date), wins: best.wins, counted: best.d.contested, games }
        )
      );
    }
  }

  // 5. MVP game (band)
  const top1 = total[0];
  if (top1 && top1.points > 0 && total.filter((r) => r.rank === 1).length === 1 && active.length >= 2) {
    const games = Object.entries(top1.byGame).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    if (games.length >= 2 && games[0][1] >= 6) {
      const tie = games[1][1] === games[0][1] ? gameOf(games[1][0]).name : null;
      out.push(
        blk(
          "mvp-game",
          `${tie ? `Level with ${tie}. ` : ""}It's the MVP game of the ${m.preset === "week" ? "week" : "range"}.`,
          `points came from ${gameOf(games[0][0]).name} for ${nm(top1.id)}${tie ? "" : ", more than any other game"}.`,
          "band",
          PERIOD_COLORS.week,
          { player: ref(top1.id), game: gameRef(games[0][0]), points: games[0][1], tiedWith: tie }
        )
      );
    }
  }

  // 6. on a run
  if (active.length >= 3) {
    const runs = streaks(m, win);
    if (runs.length) {
      const first = runs[0];
      const sentence =
        first.kind === "wins" ? `${first.player.name} has won ${first.game!.name} ${first.days} days running.` : `${first.player.name} has played every game ${first.days} days running.`;
      out.push(blk("on-a-run", "On a run", sentence, "small", null, { runs: runs.slice(0, 4) }));
    }
  }

  // 7. closest game
  const dgs = m.daily.filter((d) => d.leagueDate >= m.start && d.leagueDate <= m.end);
  if (dgs.filter((d) => d.status === "Qualified" && d.submissionCount >= 2).length >= 3) {
    const close = closestIn(m, dgs, true);
    if (close) out.push(blk("closest-game", "Closest game", closestSentence(close, `on ${close.dow}`), "small", PINK, close));
  }

  // 8. most played, or the one game of a one-game room
  const byGame = new Map<string, number>();
  for (const s of m.subs) if (s.leagueDate >= m.start && s.leagueDate <= m.end) byGame.set(s.gameSlug, (byGame.get(s.gameSlug) ?? 0) + 1);
  if (byGame.size >= 3) {
    const games = [...byGame.entries()].sort((a, b) => b[1] - a[1] || gameOf(a[0]).name.localeCompare(gameOf(b[0]).name)).slice(0, 5);
    const lead = games.filter((g) => g[1] === games[0][1]);
    const second = games[lead.length];
    const sentence = lead.length > 1 ? `${nameList(lead.map((g) => gameOf(g[0]).name))} are the group's habit.` : second ? `${gameOf(games[0][0]).name} and ${gameOf(second[0]).name} are the group's habit.` : `${gameOf(games[0][0]).name} is the group's habit.`;
    out.push(blk("most-played", "Most played", sentence, "small", null, { games: games.map(([slug, count]) => ({ ...gameRef(slug), count })) }));
  } else if (byGame.size === 1) {
    const f = gameFocus(m, [...byGame.keys()][0], active.length);
    if (f) out.push(f);
  }
  return out;
}

function gameFocus(m: Model, slug: string, days: number): Block<"game-focus"> | null {
  if (days < 3) return null;
  const tally = winTally(m.daily, m.start, m.end);
  const rows = [...tally.entries()]
    .map(([id, per]) => ({ player: m.ref(id), wins: per.get(slug) ?? 0 }))
    .filter((r) => r.wins > 0 && m.byId.has(r.player.id))
    .sort((a, b) => b.wins - a.wins || a.player.name.localeCompare(b.player.name));
  if (rows.length < 2) return null;
  const top = rows.filter((r) => r.wins === rows[0].wins);
  return blk("game-focus", `Who wins ${gameOf(slug).name}`, `${peopleList(top.map((r) => r.player.name))} ${top.length > 1 ? "lead" : "leads"} ${gameOf(slug).name} on wins.`, "small", null, { game: gameRef(slug), rows: rows.slice(0, 6), days });
}

/** Current win streaks of a game and "played every game" streaks, one per player, longest first (3 days or more). */
function streaks(m: Model, win: Day[]): Block<"on-a-run">["data"]["runs"] {
  const lastIdx = win.length - 1;
  const winners = new Map<string, Set<string>>(); // date|game -> winner ids
  const present = new Map<string, Set<string>>(); // date|game -> everyone who posted
  for (const dg of m.daily) {
    if (dg.leagueDate < win[0].date || dg.status !== "Qualified" || dg.submissionCount < 2) continue;
    const k = `${dg.leagueDate}|${dg.gameSlug}`;
    present.set(k, new Set(dg.rankings.map((r) => r.playerId)));
    winners.set(k, new Set(dg.rankings.filter((r) => r.placement === 1).map((r) => r.playerId)));
  }
  const games = [...new Set([...winners.keys()].map((k) => k.split("|")[1]))];
  const best = new Map<string, { id: string; days: number; kind: "wins" | "played"; game: string | null }>();
  const consider = (id: string, days: number, kind: "wins" | "played", game: string | null) => {
    if (days < 3) return;
    const cur = best.get(id);
    if (!cur || days > cur.days || (days === cur.days && kind === "wins" && cur.kind === "played")) best.set(id, { id, days, kind, game });
  };
  for (const id of m.byId.keys()) {
    for (const g of games) {
      let i = lastIdx;
      // today's game not posted yet by this player: the run is measured up to yesterday
      if (win[i].date === m.today && !present.get(`${win[i].date}|${g}`)?.has(id)) i--;
      let n = 0;
      while (i >= 0 && winners.get(`${win[i].date}|${g}`)?.has(id)) {
        n++;
        i--;
      }
      consider(id, n, "wins", g);
    }
    let i = lastIdx;
    if (win[i].date === m.today && (win[i].took[id] ?? 0) < win[i].counted) i--;
    let n = 0;
    while (i >= 0 && win[i].counted >= 2 && (win[i].took[id] ?? 0) === win[i].counted) {
      n++;
      i--;
    }
    consider(id, n, "played", null);
  }
  return [...best.values()]
    .sort((a, b) => b.days - a.days || (a.kind === "wins" ? -1 : 1) - (b.kind === "wins" ? -1 : 1) || m.byId.get(a.id)!.name.localeCompare(m.byId.get(b.id)!.name))
    .map((r) => ({
      player: m.ref(r.id),
      days: r.days,
      kind: r.kind,
      game: r.game ? gameRef(r.game) : null,
      text: r.kind === "wins" ? `${gameOf(r.game!).name} wins` : "played every game",
    }));
}

// ---------------------------------------------------------------------------------------------------------------
// MONTH (also a custom range longer than 7 days)
// ---------------------------------------------------------------------------------------------------------------

function pairsOf(m: Model, win: Day[]): R2PairData[] {
  const ids = [...new Set(win.flatMap((d) => d.played))].filter((id) => m.byId.has(id));
  const raw: R2PairData[] = [];
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      let a = 0;
      let b = 0;
      let level = 0;
      for (const d of win) {
        if (!d.played.includes(ids[i]) || !d.played.includes(ids[j])) continue;
        const pa = d.points[ids[i]] ?? 0;
        const pb = d.points[ids[j]] ?? 0;
        if (pa > pb) a++;
        else if (pb > pa) b++;
        else level++;
      }
      const shared = a + b + level;
      if (shared < 4 || a + b < 3) continue;
      const first = a >= b;
      raw.push({ a: m.ref(first ? ids[i] : ids[j]), b: m.ref(first ? ids[j] : ids[i]), aWins: first ? a : b, bWins: first ? b : a, level, shared });
    }
  }
  const busiest = Math.max(0, ...raw.map((p) => p.shared));
  const min = Math.max(4, Math.floor(busiest * 0.3));
  return raw
    .filter((p) => p.shared >= min)
    .sort((x, y) => (Math.abs(x.aWins - x.bWins) / x.shared) - (Math.abs(y.aWins - y.bWins) / y.shared) || y.shared - x.shared || x.a.name.localeCompare(y.a.name))
    .slice(0, 4);
}

function rivalSentence(p: R2PairData): string {
  const diff = Math.abs(p.aWins - p.bWins);
  if (diff === 0) return `${p.a.name} and ${p.b.name} are dead level after ${p.shared} shared days.`;
  if (diff <= 1) return `${p.a.name} and ${p.b.name}, ${p.shared} shared days, nothing between them.`;
  return `${p.a.name} leads ${p.b.name} on ${p.shared} shared days.`;
}

function monthBlocks(m: Model): Block[] {
  const out: Block[] = [];
  const ref = m.ref;
  const nm = (id: string) => m.byId.get(id)!.name;
  const win = m.days.filter((d) => d.date >= m.start && d.date <= m.end);
  const active = win.filter((d) => d.played.length > 0);
  const players = new Set(active.flatMap((d) => d.played).filter((id) => m.byId.has(id)));
  if (players.size < 2) return out;
  // A week belongs to the month its Thursday falls in (the ISO rule), so a week that is mostly last month never counts.
  const limit = m.preset === "month" ? lastOfMonth(m.start) : m.end;
  const weeks = weeksOf(m, m.start).filter((w) => {
    const thu = addDays(w.monday, 3);
    return thu >= m.start && thu <= limit;
  });
  const finished = weeks.filter((w) => w.finished && w.champions.length > 0);
  const liveWeek = weeks.find((w) => w.live);

  // 1. weeks won, or form
  if (finished.length >= 2) {
    const wins = new Map<string, number>();
    for (const w of finished) for (const id of w.champions) wins.set(id, (wins.get(id) ?? 0) + 1);
    const ranked = [...wins.entries()].sort((a, b) => b[1] - a[1] || nm(a[0]).localeCompare(nm(b[0])));
    const groups = new Map<number, string[]>();
    for (const [id, n] of ranked) (groups.get(n) ?? groups.set(n, []).get(n)!).push(nm(id));
    const counts = [...groups.keys()].sort((a, b) => b - a);
    const topN = counts[0];
    const topNames = groups.get(topN)!;
    const F = word(finished.length);
    let sentence = `${peopleList(topNames)} won ${word(topN)}${topNames.length > 1 ? " each" : ""} of the ${F} finished weeks`;
    const rest = counts.slice(1).map((c) => `${peopleList(groups.get(c)!)} ${word(c)}${groups.get(c)!.length > 1 ? " each" : ""}`);
    if (rest.length) sentence += `; ${rest.join(", ")}`;
    sentence += ".";
    if (topNames.length === 1 && counts.length === 1) sentence = `${topNames[0]} won all ${F} finished weeks.`;
    const shown = finished.slice(-5);
    const weekItems = shown.map((w) => ({ id: weekIdOf(w.monday), number: isoWeek(w.monday), label: `${dayLabel(w.monday)} to ${dayLabel(w.sunday)}`, champions: w.champions.map(ref), live: false }));
    if (liveWeek && liveWeek.champions.length) {
      weekItems.push({ id: weekIdOf(liveWeek.monday), number: isoWeek(liveWeek.monday), label: `${dayLabel(liveWeek.monday)} to ${dayLabel(liveWeek.sunday)}`, champions: liveWeek.champions.map(ref), live: true });
    }
    out.push(blk("weeks-won", "Weeks won", sentence, "large", VIOLET, { weeks: weekItems, wins: ranked.map(([id, count]) => ({ player: ref(id), count })), finished: finished.length }));
  } else if (active.length >= 3) {
    const ids = [...players];
    const rows = ids
      .map((id) => {
        const last = active.slice(-14);
        const places = last.map((d) => d.places[id] ?? null);
        const tied = last.map((d) => !!d.tied[id]);
        const own = active.map((d) => d.places[id]).filter((p): p is number => p != null);
        return { id, own, places, tied };
      })
      .filter((r) => r.own.length >= 2)
      .map((r) => ({ player: ref(r.id), avg: round1(r.own.reduce((a, b) => a + b, 0) / r.own.length), places: r.places, tied: r.tied }))
      .sort((a, b) => a.avg - b.avg || a.player.name.localeCompare(b.player.name));
    if (rows.length >= 2) {
      const bestAvg = rows[0].avg;
      const lead = rows.filter((r) => r.avg === bestAvg);
      out.push(
        blk(
          "form",
          "Form",
          `${tieNames(lead.map((r) => r.player.name)).text} ${lead.length > 1 ? "have" : "has"} the best average finish${m.live ? " so far" : ""}, ahead of ${rows.find((r) => r.avg > bestAvg)?.player.name ?? "the rest"}.`,
          "large",
          VIOLET,
          { days: active.slice(-14).map((d) => ({ date: d.date, dow: DOW[d.dow] })), rows: rows.slice(0, 8) }
        )
      );
      const strong = strongest(m, active);
      if (strong) out.push(strong);
    }
  }

  // 2. average finish
  if (finished.length >= 2) {
    const per = new Map<string, number[]>();
    for (const w of finished) for (const r of w.rows) if (r.posted > 0) (per.get(r.id) ?? per.set(r.id, []).get(r.id)!).push(r.rank);
    const rows = [...per.entries()]
      .filter(([, ranks]) => ranks.length >= 2)
      .map(([id, ranks]) => ({ player: ref(id), avg: round1(ranks.reduce((a, b) => a + b, 0) / ranks.length), podiums: ranks.filter((r) => r <= 3).length, weeks: ranks.length }))
      .sort((a, b) => a.avg - b.avg || b.weeks - a.weeks || a.player.name.localeCompare(b.player.name));
    if (rows.length >= 2) {
      const top = rows.filter((r) => r.avg === rows[0].avg);
      const t0 = top[0];
      const who = tieNames(top.map((r) => r.player.name)).text;
      const sentence =
        t0.podiums === t0.weeks
          ? `${who} ${top.length > 1 ? "finish" : "finishes"} highest on average and ${top.length > 1 ? "have" : "has"} been on the podium every week.`
          : `${who} ${top.length > 1 ? "finish" : "finishes"} highest on average, with ${plural(t0.podiums, "podium")} in ${plural(t0.weeks, "week")}.`;
      out.push(blk("avg-finish", "Average finish", sentence, "tall", null, { basis: "week", rows, max: Math.max(...rows.map((r) => r.avg)) }));
    }
  }

  // 3. most improved (band)
  if (finished.length >= 2) {
    const firstWeek = finished[0];
    // the first week may start before the month: its days come from the full history, not the clipped window
    const early = m.days.filter((d) => d.played.length > 0 && d.date >= firstWeek.monday && d.date <= firstWeek.sunday);
    const later = active.filter((d) => d.date > firstWeek.sunday);
    const avgOf = (ds: Day[], id: string) => {
      const p = ds.map((d) => d.places[id]).filter((x): x is number => x != null);
      return p.length >= 2 ? p.reduce((a, b) => a + b, 0) / p.length : null;
    };
    const cands = [...players]
      .map((id) => ({ id, from: avgOf(early, id), to: avgOf(later, id) }))
      .filter((c): c is { id: string; from: number; to: number } => c.from != null && c.to != null)
      .map((c) => ({ ...c, delta: round1(c.from - c.to) }))
      .filter((c) => c.delta >= 0.5)
      .sort((a, b) => b.delta - a.delta || a.to - b.to || nm(a.id).localeCompare(nm(b.id)));
    if (cands.length) {
      const top = cands.filter((c) => c.delta === cands[0].delta && round1(c.to) === round1(cands[0].to));
      const names = tieNames(top.map((c) => nm(c.id))).text;
      out.push(
        blk(
          "most-improved",
          `Average finish went from ${round1(cands[0].from)} to ${round1(cands[0].to)}, the biggest climb of the period.`,
          `places gained by ${names} since the first week.`,
          "band",
          VIOLET,
          { players: top.map((c) => ref(c.id)), delta: cands[0].delta, from: round1(cands[0].from), to: round1(cands[0].to), sinceLabel: "the first week" }
        )
      );
    }
  }

  // 4. who shows up (strip): from the first day anyone played, judged only on the days a player had joined
  if (active.length >= 3) {
    const firstDay = Math.max(0, win.findIndex((d) => d.played.length > 0));
    const shown = win.slice(firstDay).slice(-31);
    const rows = [...players]
      .map((id) => {
        const played = shown.map((d) => d.played.includes(id));
        let longest = 0;
        let run = 0;
        for (const p of played) {
          run = p ? run + 1 : 0;
          longest = Math.max(longest, run);
        }
        const joined = m.byId.get(id)!.joinedAt;
        const eligible = shown.filter((d) => d.date >= joined).length;
        return { player: ref(id), played, total: played.filter(Boolean).length, longest, eligible, late: joined > shown[0].date };
      })
      .filter((r) => r.total > 0)
      .sort((a, b) => b.total - a.total || b.longest - a.longest || a.player.name.localeCompare(b.player.name));
    if (rows.length >= 2) {
      const topRun = Math.max(...rows.map((r) => r.longest));
      const tops = rows.filter((r) => r.longest === topRun);
      const drift = [...rows].filter((r) => !r.late && !tops.some((t) => t.player.id === r.player.id)).sort((a, b) => a.total - b.total)[0];
      const activeDays = shown.filter((d) => d.played.length > 0).length;
      const everyone = rows.every((r) => r.total === activeDays);
      const who = tieNames(tops.map((r) => r.player.name));
      const sentence = everyone
        ? "Everyone has played every day so far."
        : `${who.text} ${who.plural ? "have each played" : "played"} ${plural(topRun, "day")} in a row.${drift && drift.total * 2 <= rows[0].total ? ` ${drift.player.name} drifts in and out.` : ""}`;
      out.push(
        blk("shows-up", "Who shows up", sentence, "band", null, {
          days: shown.map((d) => ({ date: d.date, day: Number(d.date.slice(8)) })),
          rows: rows.map(({ player, played, total, longest }) => ({ player, played, total, longest })),
        })
      );
    }
  }

  // 5. rivalries
  const pairs = pairsOf(m, win);
  if (pairs.length) out.push(blk("rivalry", "Rivalry", rivalSentence(pairs[0]), "small", ORANGE, { pairs: pairs.slice(0, 1) }));

  // 6. most consistent (with two or three players everyone is always close to everyone)
  if (active.length >= 6 && players.size >= 4) {
    const rows = [...players]
      .map((id) => {
        const days = active.filter((d) => d.places[id] != null);
        const places = days.map((d) => d.places[id]);
        if (places.length < 6) return null;
        const sorted = [...places].sort((a, b) => a - b);
        const median = sorted[Math.floor(sorted.length / 2)];
        const within = places.filter((p) => Math.abs(p - median) <= 1).length / places.length;
        return { player: ref(id), places: places.slice(-12), tied: days.slice(-12).map((d) => !!d.tied[id]), within, median };
      })
      .filter((r): r is NonNullable<typeof r> => !!r && r.within >= 0.7)
      .sort((a, b) => b.within - a.within || a.median - b.median || a.player.name.localeCompare(b.player.name));
    if (rows.length) {
      const t = rows[0];
      const tops = rows.filter((r) => r.within === t.within && r.median === t.median);
      const who = tieNames(tops.map((r) => r.player.name));
      out.push(
        blk(
          "most-consistent",
          "Most consistent",
          `${who.text} ${who.plural ? "finish" : "finishes"} within one place of ${ordinalLower(t.median)} ${t.within >= 0.85 ? "almost every day" : "most days"}.`,
          "small",
          null,
          { rows: rows.slice(0, 2).map((r) => ({ ...r, within: Math.round(r.within * 100) / 100 })) }
        )
      );
    }
  }

  // 7. game of the month
  const gm = bestGames(m, m.start, m.end, 2);
  if (gm.length >= 2 && active.length >= 3) {
    out.push(blk("game-of-month", "Best at", bestGamesSentence(gm, "taken"), "small", null, { rows: gm.slice(0, 8) }));
  }

  // 8. personal bests
  const pbs = personalBests(m, m.start, m.end);
  if (pbs.total >= 1) {
    const perPlayer = new Map<string, number>();
    for (const i of pbs.all) perPlayer.set(i.player.id, (perPlayer.get(i.player.id) ?? 0) + 1);
    const ranked = [...perPlayer.entries()].sort((a, b) => b[1] - a[1]);
    const tops = ranked.filter((r) => r[1] === ranked[0][1]);
    const who = tieNames(tops.map((r) => nm(r[0])));
    const when = m.preset === "month" ? "this month" : "in this range";
    const n = ranked[0][1];
    out.push(
      blk(
        "personal-bests",
        "Personal bests",
        n === pbs.total && tops.length === 1
          ? `${who.text} set ${plural(pbs.total, "personal best")} ${when}.`
          : who.plural
          ? `${who.text} set ${n} each of the ${pbs.total} personal bests ${when}.`
          : `${who.text} set ${n} of the ${pbs.total} personal bests ${when}.`,
        "small",
        null,
        { total: pbs.total, items: pbs.all.slice(0, 5) }
      )
    );
  }

  // a one-game room gets a game block instead of the game-spread blocks
  const games = new Set(m.subs.filter((s) => s.leagueDate >= m.start && s.leagueDate <= m.end).map((s) => s.gameSlug));
  if (games.size === 1) {
    const f = gameFocus(m, [...games][0], active.length);
    if (f) out.push(f);
  }
  return out;
}

function strongest(m: Model, active: Day[]): Block<"strongest"> | null {
  const tally = winTally(m.daily, active[0].date, active[active.length - 1].date);
  const all: { id: string; game: string; wins: number }[] = [];
  for (const [id, per] of tally) for (const [g, n] of per) if (n >= 2 && m.byId.has(id)) all.push({ id, game: g, wins: n });
  if (!all.length) return null;
  const top = Math.max(...all.map((x) => x.wins));
  const tops = all.filter((x) => x.wins === top);
  // joint holders of the top mark: the game most of them share leads, the rest read as "next"
  const perGame = new Map<string, number>();
  for (const t of tops) perGame.set(t.game, (perGame.get(t.game) ?? 0) + 1);
  const game = [...perGame.entries()].sort((a, b) => b[1] - a[1] || gameOf(a[0]).name.localeCompare(gameOf(b[0]).name))[0][0];
  const leaders = tops.filter((t) => t.game === game).sort((a, b) => m.byId.get(a.id)!.name.localeCompare(m.byId.get(b.id)!.name));
  const rest = all.filter((x) => !leaders.some((l) => l.id === x.id)).sort((a, b) => b.wins - a.wins || m.byId.get(a.id)!.name.localeCompare(m.byId.get(b.id)!.name))[0];
  const days = new Set(m.daily.filter((dg) => dg.leagueDate >= active[0].date && dg.gameSlug === game && dg.status === "Qualified" && dg.submissionCount >= 2).map((dg) => dg.leagueDate)).size;
  const who = tieNames(leaders.map((l) => m.byId.get(l.id)!.name));
  const span = top >= days ? `all ${days} days` : `${top} of ${days} days`;
  const sentence = `${who.text} ${who.plural ? "have each won" : "has won"} ${gameOf(game).name} ${span}.`;
  return blk("strongest", "Strongest so far", sentence, "tall", null, {
    players: leaders.map((l) => m.ref(l.id)),
    game: gameRef(game),
    wins: top,
    days,
    next: rest ? { player: m.ref(rest.id), game: gameRef(rest.game), wins: rest.wins } : null,
  });
}

function personalBests(m: Model, a: string, b: string) {
  const groups = new Map<string, Submission[]>();
  for (const s of m.subs) {
    if (s.failed) continue;
    const k = `${s.playerId}|${s.gameSlug}`;
    (groups.get(k) ?? groups.set(k, []).get(k)!).push(s);
  }
  const all: { player: R2PlayerRef; game: R2StatsGame; result: string; dow: string; date: string }[] = [];
  for (const list of groups.values()) {
    list.sort((x, y) => x.leagueDate.localeCompare(y.leagueDate) || x.submittedAt.localeCompare(y.submittedAt));
    // walk the history once, keeping the best result of the days before the current one
    let last: Submission | null = null;
    let bestPrior: Submission | null = null;
    let priorCount = 0;
    let i = 0;
    while (i < list.length) {
      let j = i;
      while (j < list.length && list[j].leagueDate === list[i].leagueDate) j++;
      for (const s of list.slice(i, j)) {
        if (s.leagueDate < a || s.leagueDate > b || priorCount < 3 || !bestPrior) continue;
        if (compareGameSubmissions(s, bestPrior) < 0) last = s;
      }
      for (const s of list.slice(i, j)) {
        if (!bestPrior || compareGameSubmissions(s, bestPrior) < 0) bestPrior = s;
        priorCount++;
      }
      i = j;
    }
    if (last && m.byId.has(last.playerId)) {
      all.push({ player: m.ref(last.playerId), game: gameRef(last.gameSlug), result: recordValue(last), dow: dayName(last.leagueDate).slice(0, 3), date: last.leagueDate });
    }
  }
  all.sort((x, y) => y.date.localeCompare(x.date) || x.player.name.localeCompare(y.player.name));
  return { total: all.length, all };
}

// ---------------------------------------------------------------------------------------------------------------
// ALL TIME
// ---------------------------------------------------------------------------------------------------------------

function lastOfMonth(date: string): string {
  const [y, mo] = date.split("-").map(Number);
  return new Date(Date.UTC(y, mo, 0)).toISOString().slice(0, 10);
}

function seasonLabel(a: string, b: string): string {
  const ma = Number(a.slice(5, 7)) - 1;
  const mb = Number(b.slice(5, 7)) - 1;
  return ma === mb ? MONTHS_SHORT[ma] : `${MONTHS_SHORT[ma]}-${MONTHS_SHORT[mb]}`;
}

function allBlocks(m: Model): Block[] {
  const out: Block[] = [];
  const ref = m.ref;
  const nm = (id: string) => m.byId.get(id)!.name;
  const win = m.days.filter((d) => d.date >= m.start);
  const active = win.filter((d) => d.played.length > 0);
  const players = new Set(active.flatMap((d) => d.played).filter((id) => m.byId.has(id)));
  if (players.size < 2) return out;
  const weeks = weeksOf(m, m.start);
  const finished = weeks.filter((w) => w.finished && w.champions.length > 0);

  // 1. trophy cabinet
  if (finished.length >= 2) {
    const wins = new Map<string, number>();
    for (const w of finished) for (const id of w.champions) wins.set(id, (wins.get(id) ?? 0) + 1);
    const ranked = [...wins.entries()].sort((a, b) => b[1] - a[1] || nm(a[0]).localeCompare(nm(b[0])));
    const holder = finished[finished.length - 1].champions;
    const lead = ranked.length > 1 ? ranked[0][1] - ranked[1][1] : ranked[0][1];
    const tops = ranked.filter((r) => r[1] === ranked[0][1]);
    const sentence =
      tops.length > 1
        ? `${tieNames(tops.map((r) => nm(r[0]))).text}, joint on ${plural(ranked[0][1], "week")} of ${finished.length}.`
        : `${nm(ranked[0][0])} has won ${ranked[0][1]} of ${finished.length} weeks${ranked.length > 1 ? `, ${lead} more than anyone else` : ""}.`;
    out.push(
      blk("trophy-cabinet", "Trophy cabinet", sentence, "large", PINK, {
        rows: ranked.slice(0, 8).map(([id, n]) => ({ player: ref(id), wins: n, holder: holder.includes(id) })),
        weeks: finished.length,
        holder: holder.map(ref),
        lead,
      })
    );
  }

  // 2. longest reign
  const reign = longestReign(m, weeks, finished);
  if (reign) out.push(reign);

  // 3. records wall
  const rec = recordsWall(m);
  if (rec) out.push(rec);

  // 4. signature games
  const sig = bestGames(m, m.start, m.end, 3);
  if (sig.length >= 2) {
    out.push(blk("signature-games", "Signature games", bestGamesSentence(sig, "won"), "small", null, { rows: sig.slice(0, 8) }));
  }

  // 5. rivalries
  const pairs = pairsOf(m, win);
  if (pairs.length) {
    const p = pairs[0];
    const diff = Math.abs(p.aWins - p.bWins);
    out.push(
      blk(
        "rivalries-table",
        "All-time rivalry",
        diff <= 1 ? `${p.a.name} and ${p.b.name}, ${p.shared} shared days, nothing between them.` : `${p.a.name} leads ${p.b.name} over ${p.shared} shared days.`,
        "small",
        ORANGE,
        { pairs: pairs.slice(0, 4) }
      )
    );
  }

  // 6. personas
  const pers = personas(m, weeks, win);
  if (pers.length >= 2) out.push(blk("personas", "Personas", "How the group plays.", "small", null, { items: pers }));

  // 7. attendance
  if (active.length >= 5) {
    const rows = [...players]
      .map((id) => {
        let longest = 0;
        let run = 0;
        let days = 0;
        for (const d of win) {
          if (d.played.includes(id)) {
            days++;
            run++;
            longest = Math.max(longest, run);
          } else run = 0;
        }
        return { player: ref(id), days, longest };
      })
      .sort((a, b) => b.days - a.days || b.longest - a.longest || a.player.name.localeCompare(b.player.name));
    const t = rows[0];
    const tops = rows.filter((r) => r.days === t.days);
    const who = tieNames(tops.map((r) => r.player.name));
    const span = t.days >= active.length ? `all ${active.length} days` : `${t.days} of ${active.length} days`;
    const sentence = tops.length === rows.length && rows.length > 2
      ? `Everyone has played ${span}.`
      : who.plural
      ? `${who.text} have each played ${span}.`
      : `${who.text} has played ${span}, with a ${t.longest}-day streak.`;
    out.push(
      blk("attendance", "Attendance", sentence, "wide", null, {
        rows: rows.slice(0, 8),
        totalDays: active.length,
      })
    );
  }
  return out;
}

function longestReign(m: Model, weeks: WeekRec[], finished: WeekRec[]): Block<"longest-reign"> | null {
  const nm = (id: string) => m.byId.get(id)!.name;
  if (finished.length >= 3) {
    const runs: { id: string; n: number; from: string; to: string }[] = [];
    const open = new Map<string, { n: number; from: string; to: string }>();
    let prev: string | null = null;
    for (const w of finished) {
      const contiguous = prev !== null && addDays(prev, 7) === w.monday;
      for (const [id, r] of open) {
        if (!contiguous || !w.champions.includes(id)) {
          runs.push({ id, ...r });
          open.delete(id);
        }
      }
      for (const id of w.champions) {
        const r = open.get(id);
        if (r) {
          r.n++;
          r.to = w.sunday;
        } else open.set(id, { n: 1, from: w.monday, to: w.sunday });
      }
      prev = w.monday;
    }
    for (const [id, r] of open) runs.push({ id, ...r });
    const longest = Math.max(0, ...runs.map((r) => r.n));
    if (longest >= 2) {
      const top = runs.filter((r) => r.n === longest).sort((a, b) => a.from.localeCompare(b.from));
      const t = top[0];
      const others = top.slice(1).map((r) => r.id).filter((id, i, arr) => arr.indexOf(id) === i && id !== t.id);
      const lastWeek = finished[finished.length - 1];
      const ongoing = top.some((r) => r.to === lastWeek.sunday);
      // current form: the holder's wins in the last four finished weeks
      let current: Block<"longest-reign">["data"]["current"] = null;
      const recent = finished.slice(-4);
      if (!ongoing && recent.length >= 4) {
        const tally = new Map<string, number>();
        for (const w of recent) for (const id of w.champions) tally.set(id, (tally.get(id) ?? 0) + 1);
        const [id, n] = [...tally.entries()].sort((a, b) => b[1] - a[1])[0] ?? ["", 0];
        if (id && n >= 2) current = { player: m.ref(id), n, of: recent.length };
      }
      const span = seasonLabel(t.from, t.to);
      const sentence =
        others.length || top.filter((r) => r.id !== t.id).length
          ? `${tieNames([t.id, ...others].map(nm)).text} each won ${longest} weeks in a row.`
          : `${nm(t.id)} won ${longest} weeks in a row, ${span}.`;
      return blk("longest-reign", "Longest reign", sentence, "tall", null, { kind: "weeks", player: m.ref(t.id), n: longest, span, current });
    }
  }
  // fallback: most days won
  const days = new Map<string, number>();
  const dayDates = new Map<string, string[]>();
  for (const d of m.days) if (d.date >= m.start && d.date < m.today) for (const id of d.winners) {
    days.set(id, (days.get(id) ?? 0) + 1);
    (dayDates.get(id) ?? dayDates.set(id, []).get(id)!).push(d.date);
  }
  const ranked = [...days.entries()].filter(([id]) => m.byId.has(id)).sort((a, b) => b[1] - a[1] || nm(a[0]).localeCompare(nm(b[0])));
  if (ranked.length >= 2 && ranked[0][1] >= 5 && weeks.length >= 2) {
    const [id, n] = ranked[0];
    if (ranked[1][1] === n) return null;
    const ds = dayDates.get(id)!;
    return blk("longest-reign", "Most days won", `${nm(id)} has won ${n} days, more than anyone else.`, "tall", null, { kind: "days", player: m.ref(id), n, span: seasonLabel(ds[0], ds[ds.length - 1]), current: null });
  }
  return null;
}

function recordsWall(m: Model): Block<"records-wall"> | null {
  const live = new Set(m.activeGames);
  const bySlug = new Map<string, Submission[]>();
  for (const s of m.subs) {
    if (s.failed || s.gameSlug === "custom" || !live.has(s.gameSlug)) continue;
    (bySlug.get(s.gameSlug) ?? bySlug.set(s.gameSlug, []).get(s.gameSlug)!).push(s);
  }
  const items: Block<"records-wall">["data"]["items"] = [];
  const counts = new Map<string, number>();
  for (const [slug, list] of bySlug) {
    if (list.length < 3) continue;
    const sorted = [...list].sort((a, b) => compareGameSubmissions(a, b) || a.leagueDate.localeCompare(b.leagueDate) || a.submittedAt.localeCompare(b.submittedAt));
    const best = sorted[0];
    if (!m.byId.has(best.playerId)) continue;
    // everyone else who reached the same mark, once each
    const others = [...new Set(sorted.slice(1).filter((s) => compareGameSubmissions(s, best) === 0 && s.playerId !== best.playerId).map((s) => s.playerId))].filter((id) => m.byId.has(id));
    // a mark that many players share (Connections with 2 errors) is nobody's record
    if (others.length >= 3) continue;
    counts.set(slug, list.length);
    items.push({
      game: gameRef(slug),
      value: recordValue(best),
      holder: m.ref(best.playerId),
      holders: [best.playerId, ...others].map(m.ref),
      date: best.leagueDate,
      dateLabel: dayLabel(best.leagueDate),
    });
  }
  if (items.length < 3) return null;
  items.sort((a, b) => (counts.get(b.game.slug) ?? 0) - (counts.get(a.game.slug) ?? 0) || a.game.name.localeCompare(b.game.name));
  return blk("records-wall", "Records", "Best ever per game, with holder and date.", "band", null, { items: items.slice(0, 15) });
}

function personas(m: Model, weeks: WeekRec[], win: Day[]): Block<"personas">["data"]["items"] {
  const taken = new Set<string>();
  const items: Block<"personas">["data"]["items"] = [];
  const give = (id: string | undefined, persona: string, why: string) => {
    if (!id || taken.has(id)) return;
    taken.add(id);
    items.push({ player: m.ref(id), persona, why });
  };
  const active = win.filter((d) => d.played.length > 0);

  // The Closer: champions who trailed after Wednesday
  const comebacks = new Map<string, number>();
  for (const w of weeks.filter((x) => x.finished && x.champions.length === 1)) {
    const wed = addDays(w.monday, 2);
    const mid = rankAggs(aggregate(m.daily, w.monday, wed), m.byId);
    const champ = w.champions[0];
    const me = mid.find((r) => r.id === champ);
    if (mid[0] && (!me || me.points < mid[0].points)) comebacks.set(champ, (comebacks.get(champ) ?? 0) + 1);
  }
  const closer = [...comebacks.entries()].filter(([id, n]) => n >= 2 && m.byId.has(id)).sort((a, b) => b[1] - a[1] || m.byId.get(a[0])!.name.localeCompare(m.byId.get(b[0])!.name))[0];
  if (closer) give(closer[0], "The Closer", `Won ${plural(closer[1], "week")} after trailing midweek`);

  // Specialist: most of their wins come from one game
  const tally = winTally(m.daily, m.start, m.end);
  const spec = [...tally.entries()]
    .map(([id, per]) => {
      const total = [...per.values()].reduce((a, b) => a + b, 0);
      const [g, n] = [...per.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
      return { id, g, share: n / total, total };
    })
    .filter((x) => x.total >= 6 && x.share >= 0.35 && m.byId.has(x.id))
    .sort((a, b) => b.share - a.share || b.total - a.total || m.byId.get(a.id)!.name.localeCompare(m.byId.get(b.id)!.name));
  for (const s of spec) {
    if (taken.has(s.id)) continue;
    give(s.id, "Specialist", `${Math.round(s.share * 100)}% of wins come from ${gameOf(s.g).name}`);
    break;
  }

  // Ever-present: highest attendance
  const att = [...new Set(active.flatMap((d) => d.played))]
    .filter((id) => m.byId.has(id) && !taken.has(id))
    .map((id) => ({ id, days: active.filter((d) => d.played.includes(id)).length }))
    .filter((x) => x.days >= 10 && x.days / active.length >= 0.85)
    .sort((a, b) => b.days - a.days || m.byId.get(a.id)!.name.localeCompare(m.byId.get(b.id)!.name));
  // equal attendance is shared; more than two players sharing it makes it a trait of the group, not a persona
  const attTop = att.filter((x) => x.days === att[0]?.days);
  if (attTop.length <= 2) for (const a of attTop) give(a.id, "Ever-present", `Played ${a.days} of ${active.length} days`);

  // Time-based: only when posting times actually differ
  const hours = new Map<string, number[]>();
  const fmtH = new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: "Europe/London" });
  for (const s of m.subs) {
    const t = new Date(s.submittedAt);
    if (Number.isNaN(t.getTime())) continue;
    (hours.get(s.playerId) ?? hours.set(s.playerId, []).get(s.playerId)!).push(Number(fmtH.format(t)) % 24);
  }
  const med = [...hours.entries()]
    .filter(([id, h]) => h.length >= 10 && m.byId.has(id))
    .map(([id, h]) => ({ id, h: [...h].sort((a, b) => a - b)[Math.floor(h.length / 2)] }));
  if (med.length >= 2) {
    const early = [...med].sort((a, b) => a.h - b.h)[0];
    const late = [...med].sort((a, b) => b.h - a.h)[0];
    if (late.h - early.h >= 3) {
      if (early.h < 12) give(early.id, "Early bird", `Usually posts around ${early.h}:00`);
      if (late.h >= 18) give(late.id, "Night owl", `Usually posts around ${late.h}:00`);
    }
  }
  return items.slice(0, 5);
}

// ---------------------------------------------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------------------------------------------

/** Which block rules apply: a custom range follows the nearest preset by length (1 day today, up to 7 week, else month). */
export function rulesFor(preset: string, start: string, end: string): R2StatsPeriod {
  if (preset === "today" || preset === "week" || preset === "month" || preset === "all") return preset;
  const n = listDatesInRange(start, end).length;
  return n <= 1 ? "today" : n <= 7 ? "week" : "month";
}

export function buildStats(ctx: R2Context): R2StatsBody {
  const today = ctx.todayDate;
  const preset = ctx.period.preset;
  const known = new Map(ctx.players.map((p) => [p.id, p]));
  const subs = ctx.submissions.filter((s) => known.has(s.playerId) && s.gameSlug !== "custom" && s.leagueDate <= today && ctx.scope(s.leagueDate).includes(s.gameSlug));
  const earliest = subs.reduce((min, s) => (s.leagueDate < min ? s.leagueDate : min), today);
  let start = DATE_RE.test(ctx.period.startDate) ? ctx.period.startDate : today;
  let end = DATE_RE.test(ctx.period.endDate) ? ctx.period.endDate : today;
  if (end > today) end = today;
  if (preset === "all") start = earliest;
  if (start > end) start = end;
  if (preset === "today") start = end = today;
  const period = rulesFor(preset, start, end);
  if (period === "today") start = end;
  const from = period === "month" || period === "all" ? mondayOf(start) : start;
  const live = end >= today;

  const daily = calculateAllDailyStandings(from, end, subs, ctx.players, today, ctx.scope);
  const days = buildDays(daily, subs, from, end);
  const m: Model = {
    today,
    preset,
    start,
    end,
    live,
    players: ctx.players,
    byId: known,
    subs,
    daily,
    days,
    dayOf: new Map(days.map((d) => [d.date, d])),
    scope: ctx.scope,
    activeGames: ctx.activeGames,
    ref: (id) => refOf(known.get(id)!),
  };

  const blocks = period === "today" ? todayBlocks(m) : period === "week" ? weekBlocks(m) : period === "month" ? monthBlocks(m) : allBlocks(m);

  const inWindow = daily.filter((d) => d.leagueDate >= start && d.leagueDate <= end);
  const counted = inWindow.filter((d) => d.status === "Qualified").length;
  const activeDays = days.filter((d) => d.date >= start && d.played.length > 0).length;
  const spanDays = listDatesInRange(start, end).length;
  const [, em] = end.split("-").map(Number);
  const gamesText = `${fmt(counted)} counted ${counted === 1 ? "game" : "games"}`;
  let subline: string;
  let sublineShort: string;
  if (period === "today") {
    const total = liveGames(subs, ctx.scope, end).size;
    sublineShort = longDate(end);
    subline = total > 0 ? `${sublineShort} · ${counted} of ${total} games counted${live ? " so far" : ""}` : `${sublineShort} · no games played yet`;
  } else if (period === "week") {
    // a custom range that is exactly Monday to Sunday reads as that week
    const isWeek = preset === "week" || (start === mondayOf(start) && end === addDays(start, 6));
    const label = isWeek
      ? `Week ${isoWeek(start)}${live ? " so far" : ""} · ${dow3(start)}${start === end ? "" : `–${dow3(end)}`}`
      : `${dayLabel(start)} to ${dayLabel(end)} · ${plural(spanDays, "day")}`;
    sublineShort = label;
    subline = `${label} · ${gamesText}`;
  } else if (period === "month") {
    const label = preset === "month" ? `${MONTHS[em - 1]} · ${plural(spanDays, "day")}` : `${dayLabel(start)} to ${dayLabel(end)} · ${plural(spanDays, "day")}`;
    sublineShort = label;
    subline = `${label} · ${gamesText}`;
  } else {
    const weekCount = Math.max(1, Math.round((new Date(`${mondayOf(end)}T12:00:00Z`).getTime() - new Date(`${mondayOf(start)}T12:00:00Z`).getTime()) / (7 * 86400000)) + 1);
    sublineShort = `Since ${longDay(start)} · ${plural(weekCount, "week")}`;
    subline = `${sublineShort} · ${gamesText}`;
  }
  // The month view has a friendlier subline while it is young.
  if (period === "month" && preset === "month" && spanDays <= 7) {
    sublineShort = `${MONTHS[em - 1]} · day ${spanDays}`;
    subline = `${sublineShort} · ${gamesText}`;
  }

  let lowData: R2StatsLowData | null = null;
  const min = 3;
  const finishedWeeks = period === "all" ? weeksOf(m, start).filter((w) => w.finished).length : 0;
  const thin =
    period === "today"
      ? !blocks.some((b) => b.id === "day-leader")
      : period === "all"
      ? !blocks.some((b) => b.id === "trophy-cabinet") || blocks.length < min
      : blocks.length < min;
  if (thin) {
    const rest = blocks.length ? "Check back after a few more days. Until then, here is what already holds up." : "Nothing to show yet. Results appear here as they come in.";
    if (period === "today") lowData = { numeral: String(counted), title: counted === 1 ? "game counted so far." : "games counted so far.", sentence: "Results appear here as they come in." };
    else if (period === "week") lowData = { numeral: String(activeDays), title: `${activeDays === 1 ? "day" : "days"} of data. Week stats start once a second day is in.`, sentence: rest };
    else if (period === "month") lowData = { numeral: String(activeDays), title: `${activeDays === 1 ? "day" : "days"} of data. Month stats start once a week finishes.`, sentence: rest };
    else lowData = { numeral: String(finishedWeeks), title: `${finishedWeeks === 1 ? "week" : "weeks"} of history. All-time stats start once two weeks have finished.`, sentence: rest };
  }

  return { period, requested: preset, start, end, live, subline, sublineShort, color: PERIOD_COLORS[period], days: activeDays, counted, blocks, lowData };
}
