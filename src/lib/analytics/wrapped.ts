import { gameOf } from "@/lib/constants";
import type { DailyGameStanding, GameSlug, Player, Submission } from "@/lib/types";
import { addDays, listDatesInRange, mondayOf, resolveDatePeriod } from "./dates";
import { calculateAllDailyStandings, calculateLeagueStandings, compareGameSubmissions } from "./engine";
import { fixedMax } from "./r2/stats";
import { scoreFor } from "./r2/feed";
import { connectionsSolved, safeMeta, valueOf } from "./r2/game";
import type { R2Context } from "./r2/types";

/**
 * Wrapped '26 data (YEAR-WRAPPED.md). One builder per story; every story is `null` when its gate is not met, and the
 * story player skips it ("skipped, not padded"). `deck` lists the stories that play, in order.
 */

export const WRAPPED_START = "2026-11-01";
export const WRAPPED_END = "2026-12-31";
/** Below this many results a player gets the 4-story mini deck. */
export const MINI_DECK_BELOW = 5;
/** Real posting times needed before Golden hour says anything. */
export const GOLDEN_MIN_REAL = 10;
/** Imported results carry this placeholder time of day (chat import before the send time was read). */
const PLACEHOLDER_TIME = "T12:00:00.000Z";
export const hasRealTime = (s: Pick<Submission, "submittedAt">): boolean => !!s.submittedAt && !s.submittedAt.endsWith(PLACEHOLDER_TIME);

// ------------------------------------------------------------------------------------------------ types

export interface WGame {
  slug: string;
  name: string;
  short: string;
}
export interface WPlayer {
  id: string;
  name: string;
  initials: string;
  color: string;
}

export interface P01 { days: number; since: string | null }
export interface P02 { results: number; games: number; daysPlayed: number }
export interface P03 { cells: { date: string; state: "played" | "missed" | "before" | "future" }[]; played: number; possible: number; missed: number; since: string | null }
export interface P04 { game: WGame; count: number; tiedWith: WGame[] }
export interface P05 { rows: { game: WGame; count: number }[] }
export interface P06 { game: WGame; rate: number; wins: number; played: number; tiedWith: WGame[]; others: { player: WPlayer; rate: number }[] }
export interface P07 {
  total: number;
  byType: { game: WGame; count: number; label: string }[];
  best: { game: WGame; label: string; date: string; display: string; rawText: string };
}
export interface P08 { items: { game: WGame; value: string; date: string }[]; total: number }
export interface P09 { date: string; points: number; of: number; won: WGame[]; notWon: WGame[] }
export interface P10 { days: number; from: string; to: string; cells: { date: string; state: "run" | "played" | "missed" | "before" | "future" }[]; holes: number }
export interface P11 {
  weeksWon: number; podiums: number; bestFinish: number | null; bestTied: boolean; weeksPlayed: number; hunting: boolean;
  /** Every finished week in order: your rank, null when you sat it out. */
  weeks: { n: number; rank: number | null; tied: boolean }[];
  /** Other players in the room. */
  field: number;
}
export interface P12 { nemesis: WPlayer; theirWins: number; yourWins: number; shared: number; victim: { player: WPlayer; yourWins: number } | null }
export interface P13 { fails: number; wordle: number; top: { game: WGame; count: number }; examples: { game: WGame; puzzleId: string | null; date: string; rawText: string }[] }
export interface P14 { hist: number[]; peak: number; peakCount: number; median: number; medianMin: number; real: number; label: string }
export interface P15 { name: string; traits: string[]; line: string; color: string }
export interface P16 { posted: number; beat: number; of: number; place: number; tied: boolean; room: string; rows: { player: WPlayer; n: number; you: boolean }[] }
export interface P17 {
  persona: string | null;
  topGame: WGame | null;
  results: number;
  bestStreak: number;
  weeksWon: number;
  bestPB: { game: WGame; value: string } | null;
}
export interface P18 { wordleNo: number }

export type PersonalId = "p01" | "p02" | "p03" | "p04" | "p05" | "p06" | "p07" | "p08" | "p09" | "p10" | "p11" | "p12" | "p13" | "p14" | "p15" | "p16" | "p17" | "p18";
export type PersonalStoryId = Exclude<PersonalId, "p04"> | "p04a" | "p04b";

export interface PersonalWrapped {
  player: WPlayer;
  /** First day counted for this player (joined late), null when they were there from 1 Nov. */
  since: string | null;
  mini: boolean;
  p01: P01 | null; p02: P02 | null; p03: P03 | null; p04: P04 | null; p05: P05 | null; p06: P06 | null;
  p07: P07 | null; p08: P08 | null; p09: P09 | null; p10: P10 | null; p11: P11 | null; p12: P12 | null;
  p13: P13 | null; p14: P14 | null; p15: P15 | null; p16: P16 | null; p17: P17 | null; p18: P18 | null;
  /** Stories that play, in order (p04 appears as p04a, p04b). */
  deck: PersonalStoryId[];
}

export interface G01 { results: number; games: number; daysPlayed: number; points: number }
export interface G02 { top: WGame; count: number; tiedWith: WGame[]; untouched: WGame | null; games: WGame[] }
export interface G03 { champions: WPlayer[]; weeks: number; rows: { player: WPlayer; weeksWon: number }[]; finishedWeeks: number }
export interface G04 { monday: string; label: string; leadChanges: number; margin: number; leader: WPlayer; rows: { player: WPlayer; ranks: number[]; points: number }[] }
export interface G05 { game: WGame; winner: WPlayer; runnerUp: WPlayer; diff: number; unit: string; date: string; winValue: string; runValue: string }
export interface G06 { date: string; game: WGame; results: number; failed: number; allFailed: boolean; players: number; rows: { player: WPlayer; text: string; failed: boolean }[] }
export interface G07 { a: WPlayer; b: WPlayer; aWins: number; bWins: number; level: number; shared: number }
export interface G08 { awards: { player: WPlayer; title: string; why: string }[] }
export interface G09 { champions: WPlayer[]; topGame: WGame | null; results: number; days: number; games: number; awards: { player: WPlayer; title: string }[] }
export type GroupId = "g01" | "g02" | "g03" | "g04" | "g05" | "g06" | "g07" | "g08" | "g09";

export interface GroupWrapped {
  room: string;
  g01: G01 | null; g02: G02 | null; g03: G03 | null; g04: G04 | null; g05: G05 | null;
  g06: G06 | null; g07: G07 | null; g08: G08 | null; g09: G09 | null;
  deck: GroupId[];
}

export interface WrappedModel {
  todayDate: string;
  start: string;
  end: string;
  /** The player the personal deck is about, and whether that is the viewer. */
  me: boolean;
  personal: PersonalWrapped;
  group: GroupWrapped;
}

// ------------------------------------------------------------------------------------------------ helpers

const dayNo = (iso: string) => Math.floor(Date.parse(`${iso}T00:00:00Z`) / 86400000);
const daysBetween = (a: string, b: string) => dayNo(b) - dayNo(a);
const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);
const gref = (slug: string): WGame => {
  const g = gameOf(slug);
  return { slug, name: g.name, short: g.shortName };
};
const pref = (p: Player): WPlayer => ({ id: p.id, name: p.name, initials: p.avatarInitials, color: p.color });
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const wrappedDate = (d: string) => `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]}`;
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)] : 0;
};
const londonHour = new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: "Europe/London" });
const hourOf = (s: Submission) => Number(londonHour.format(new Date(s.submittedAt))) % 24;

/** Competition ranks (ties share) for descending values. */
function ranks(vals: number[]): number[] {
  return vals.map((v) => 1 + vals.filter((o) => o > v).length);
}

/** Wordle's day count: #1 was 19 Jun 2021. */
export const wordleNumberOn = (iso: string) => daysBetween("2021-06-19", iso) + 1;

const ACE_LABEL: Record<string, string> = {
  wordle: "Wordle in 2 or less",
  connections: "Perfect Connections",
  strands: "Strands, no hints",
  catfishing: "Catfishing 10/10",
  chainle: "Chainle, all green",
  geocrumble: "One-piece Geocrumble round",
  paintswirl: "PaintSwirl try of 95+",
  langle: "Hardest Langle level in 1",
};

/** An "ace": the result the Moments of genius story counts (NEW-GAMES-SPEC "Wrapped hooks"). Returns a rank weight or 0. */
export function aceWeight(s: Submission): number {
  if (s.failed) return 0;
  const m = safeMeta(s);
  switch (s.gameSlug) {
    case "wordle":
      return s.primaryValue === 1 ? 100 : s.primaryValue === 2 ? 90 : 0;
    case "connections":
      return valueOf(s) === 0 ? 60 : 0;
    case "strands": {
      const hints = typeof m.hints === "number" ? m.hints : s.primaryValue;
      return hints === 0 ? 60 : 0;
    }
    case "catfishing": {
      const max = fixedMax("catfishing", m) ?? 10;
      return s.primaryValue >= max ? 70 : 0;
    }
    case "chainle":
      return typeof m.colours === "string" && m.colours.length > 0 && /^🟩+$/u.test(m.colours) ? 80 : 0;
    case "geocrumble": {
      const rounds = Array.isArray(m.rounds) ? (m.rounds as { pieces?: number; solved?: boolean }[]) : [];
      return rounds.some((r) => r.pieces === 1 && r.solved) ? 50 : 0;
    }
    case "paintswirl": {
      const best = typeof m.best === "number" ? m.best : 0;
      return best >= 95 ? 70 + (best - 95) : 0;
    }
    case "langle": {
      const h = m.hardest as { guesses?: number | null } | undefined;
      return h && h.guesses === 1 ? 85 : 0;
    }
    default:
      return 0;
  }
}

const cleanResult = (s: string) => s.replace(/\*$/, "").trim();
/** A result as the game itself shows it, with its unit ("0 mistakes", "2/6", "987", "L4 · 83%"), never the raw primaryValue. */
export const resultText = (s: Submission): string => {
  const { score, unit } = scoreFor(s);
  return cleanResult(unit ? `${score} ${unit}` : score);
};

// ------------------------------------------------------------------------------------------------ shared model

interface Model {
  ctx: R2Context;
  start: string;
  end: string;
  subs: Submission[];
  byId: Map<string, Player>;
  subsBy: Map<string, Submission[]>;
  daily: DailyGameStanding[];
  /** date -> player -> counted points */
  dayPts: Map<string, Map<string, number>>;
  /** date -> players with a result */
  dayPlayers: Map<string, Set<string>>;
  weeks: WeekRec[];
}
interface WeekRec {
  monday: string;
  a: string;
  b: string;
  rows: { id: string; rank: number; points: number }[];
  champions: string[];
}

function buildModel(ctx: R2Context): Model {
  const start = WRAPPED_START;
  const end = ctx.todayDate < WRAPPED_END ? ctx.todayDate : WRAPPED_END;
  const byId = new Map(ctx.players.map((p) => [p.id, p]));
  const subs = ctx.submissions.filter((s) => s.leagueDate >= start && s.leagueDate <= end && byId.has(s.playerId));
  const subsBy = new Map<string, Submission[]>();
  for (const s of subs) (subsBy.get(s.playerId) ?? subsBy.set(s.playerId, []).get(s.playerId)!).push(s);
  const empty = end < start;
  const daily = empty ? [] : calculateAllDailyStandings(start, end, subs, ctx.players, ctx.todayDate, ctx.scope);
  const dayPts = new Map<string, Map<string, number>>();
  const dayPlayers = new Map<string, Set<string>>();
  for (const s of subs) (dayPlayers.get(s.leagueDate) ?? dayPlayers.set(s.leagueDate, new Set()).get(s.leagueDate)!).add(s.playerId);
  for (const dg of daily) {
    if (dg.status !== "Qualified") continue;
    const m = dayPts.get(dg.leagueDate) ?? dayPts.set(dg.leagueDate, new Map()).get(dg.leagueDate)!;
    for (const r of dg.rankings) m.set(r.playerId, (m.get(r.playerId) ?? 0) + r.leaguePoints);
  }
  // Finished weeks only, clipped to the window (the week of 1 Nov starts the Monday before).
  const weeks: WeekRec[] = [];
  if (!empty) {
    for (let monday = mondayOf(start); monday <= end; monday = addDays(monday, 7)) {
      const a = monday < start ? start : monday;
      const sunday = addDays(monday, 6);
      const b = sunday > WRAPPED_END ? WRAPPED_END : sunday;
      if (b >= ctx.todayDate) continue; // still running: no champion yet
      const period = resolveDatePeriod("custom", ctx.todayDate, a, b);
      const rows = calculateLeagueStandings({ ...period, prevStartDate: null, prevEndDate: null }, subs, ctx.players, ctx.todayDate, ctx.scope)
        .filter((r) => r.gamesPlayed > 0)
        .map((r) => ({ id: r.player.id, rank: r.rank, points: r.totalPoints }));
      const contested = rows.length >= 2;
      const champions = contested ? rows.filter((r) => r.rank === 1 && r.points > 0).map((r) => r.id) : [];
      weeks.push({ monday, a, b, rows: contested ? rows : [], champions });
    }
  }
  return { ctx, start, end, subs, byId, subsBy, daily, dayPts, dayPlayers, weeks };
}

// ------------------------------------------------------------------------------------------------ personal

function sinceOf(m: Model, p: Player): string | null {
  const mine = m.subsBy.get(p.id) ?? [];
  const first = mine.reduce<string | null>((a, s) => (a === null || s.leagueDate < a ? s.leagueDate : a), null);
  const joined = p.joinedAt && /^\d{4}-\d{2}-\d{2}/.test(p.joinedAt) ? p.joinedAt.slice(0, 10) : m.start;
  let since = first && first < joined ? first : joined;
  if (since < m.start) since = m.start;
  return since > m.start ? since : null;
}

function longestRun(dates: Set<string>, end: string, start: string): { days: number; from: string; to: string } | null {
  let best: { days: number; from: string; to: string } | null = null;
  let run = 0;
  let from = start;
  for (const d of listDatesInRange(start, end)) {
    if (dates.has(d)) {
      if (run === 0) from = d;
      run++;
      if (!best || run > best.days) best = { days: run, from, to: d };
    } else run = 0;
  }
  return best;
}

/** Win rate in one game for every other player (first place among contested results). */
function othersRate(m: Model, slug: string, exceptId: string): { player: WPlayer; rate: number }[] {
  const tally = new Map<string, { played: number; wins: number }>();
  for (const dg of m.daily) {
    if (dg.gameSlug !== slug || dg.rankings.length < 2) continue;
    for (const r of dg.rankings) {
      if (r.playerId === exceptId) continue;
      const t = tally.get(r.playerId) ?? tally.set(r.playerId, { played: 0, wins: 0 }).get(r.playerId)!;
      t.played++;
      if (r.placement === 1) t.wins++;
    }
  }
  return [...tally.entries()]
    .filter(([id, t]) => t.played >= 3 && m.byId.has(id))
    .map(([id, t]) => ({ player: pref(m.byId.get(id)!), rate: t.wins / t.played }))
    .sort((a, b) => b.rate - a.rate || byName(a.player, b.player))
    .slice(0, 4);
}

export function buildPersonalWrapped(ctx: R2Context, playerId: string, shared?: Model): PersonalWrapped | null {
  const m = shared ?? buildModel(ctx);
  const p = m.byId.get(playerId);
  if (!p) return null;
  const mine = m.subsBy.get(p.id) ?? [];
  const since = sinceOf(m, p);
  const from = since ?? m.start;
  const playedDates = new Set(mine.map((s) => s.leagueDate));
  const possible = Math.max(0, daysBetween(from, m.end) + 1);
  const mini = mine.length < MINI_DECK_BELOW;

  // ---- counts per game
  const perGame = new Map<string, Submission[]>();
  for (const s of mine) (perGame.get(s.gameSlug) ?? perGame.set(s.gameSlug, []).get(s.gameSlug)!).push(s);
  const gameCounts = [...perGame.entries()].map(([slug, list]) => ({ slug, count: list.length })).sort((a, b) => b.count - a.count || a.slug.localeCompare(b.slug));

  const p01: P01 = { days: possible, since };
  const p02: P02 = { results: mine.length, games: perGame.size, daysPlayed: playedDates.size };
  const cells: P03["cells"] = listDatesInRange(m.start, WRAPPED_END).map((date) => ({
    date,
    state: date < from ? "before" : date > m.end ? "future" : playedDates.has(date) ? "played" : "missed",
  }));
  const p03: P03 = { cells, played: playedDates.size, possible, missed: Math.max(0, possible - playedDates.size), since };

  // ---- top game / top 5
  let p04: P04 | null = null;
  if (mine.length >= MINI_DECK_BELOW && gameCounts.length) {
    const top = gameCounts[0];
    p04 = { game: gref(top.slug), count: top.count, tiedWith: gameCounts.slice(1).filter((g) => g.count === top.count).map((g) => gref(g.slug)) };
  }
  const p05: P05 | null = gameCounts.length >= 3 ? { rows: gameCounts.slice(0, 5).map((g) => ({ game: gref(g.slug), count: g.count })) } : null;

  // ---- win rates (a "win" is first place in a game with at least two results that day)
  const placeOf = new Map<string, { n: number; place: number }>();
  for (const dg of m.daily) {
    if (dg.rankings.length < 2) continue;
    for (const r of dg.rankings) if (r.playerId === p.id) placeOf.set(`${dg.leagueDate}|${dg.gameSlug}`, { n: dg.rankings.length, place: r.placement });
  }
  const rates = new Map<string, { played: number; wins: number }>();
  for (const [key, v] of placeOf) {
    const slug = key.split("|")[1];
    const r = rates.get(slug) ?? rates.set(slug, { played: 0, wins: 0 }).get(slug)!;
    r.played++;
    if (v.place === 1) r.wins++;
  }
  const rated = [...rates.entries()]
    .filter(([, r]) => r.played >= 5)
    .map(([slug, r]) => ({ slug, ...r, rate: r.wins / r.played }))
    .sort((a, b) => b.rate - a.rate || b.wins - a.wins || a.slug.localeCompare(b.slug));
  let p06: P06 | null = null;
  if (rated.length && rated[0].wins > 0) {
    const t = rated[0];
    p06 = {
      game: gref(t.slug),
      rate: t.rate,
      wins: t.wins,
      played: t.played,
      tiedWith: rated.slice(1).filter((r) => r.rate === t.rate && r.wins === t.wins).map((r) => gref(r.slug)),
      others: othersRate(m, t.slug, p.id),
    };
  }

  // ---- aces
  const aces = mine.map((s) => ({ s, w: aceWeight(s) })).filter((x) => x.w > 0);
  let p07: P07 | null = null;
  if (aces.length) {
    const counts = new Map<string, number>();
    for (const a of aces) counts.set(a.s.gameSlug, (counts.get(a.s.gameSlug) ?? 0) + 1);
    const best = [...aces].sort((a, b) => b.w - a.w || b.s.leagueDate.localeCompare(a.s.leagueDate))[0].s;
    p07 = {
      total: aces.length,
      byType: [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([slug, count]) => ({ game: gref(slug), count, label: ACE_LABEL[slug] ?? slug })),
      best: { game: gref(best.gameSlug), label: ACE_LABEL[best.gameSlug] ?? best.gameSlug, date: best.leagueDate, display: resultText(best), rawText: best.rawText },
    };
  }

  // ---- personal bests: best result per game, games with at least two results
  const pbs: { game: WGame; value: string; date: string; n: number; rank: number }[] = [];
  for (const [slug, list] of perGame) {
    const ok = list.filter((s) => !s.failed);
    if (list.length < 2 || !ok.length) continue;
    const sorted = [...ok].sort((a, b) => compareGameSubmissions(a, b) || a.leagueDate.localeCompare(b.leagueDate));
    const best = sorted[0];
    // How impressive: the share of the room's results in this game that the PB beats (ties count half).
    const field = m.subs.filter((x) => x.gameSlug === slug);
    const beaten = field.reduce((a, x) => a + (compareGameSubmissions(best, x) < 0 ? 1 : compareGameSubmissions(best, x) === 0 ? 0.5 : 0), 0);
    pbs.push({ game: gref(slug), value: resultText(best), date: best.leagueDate, n: list.length, rank: field.length ? beaten / field.length : 0 });
  }
  const byPlays = [...pbs].sort((a, b) => b.n - a.n || a.game.name.localeCompare(b.game.name));
  const p08: P08 | null = pbs.length >= 3 ? { items: byPlays.slice(0, 5).map((x) => ({ game: x.game, value: x.value, date: x.date })), total: pbs.length } : null;
  const impressive = [...pbs].sort((a, b) => b.rank - a.rank || b.n - a.n || a.game.name.localeCompare(b.game.name))[0];

  // ---- best day: most counted points in one day
  let p09: P09 | null = null;
  {
    let best: { date: string; pts: number } | null = null;
    for (const d of [...playedDates].sort()) {
      const pts = m.dayPts.get(d)?.get(p.id) ?? 0;
      if (pts > 0 && (!best || pts > best.pts)) best = { date: d, pts };
    }
    if (best) {
      const day = m.daily.filter((dg) => dg.leagueDate === best!.date && dg.status === "Qualified");
      const won: WGame[] = [];
      const notWon: WGame[] = [];
      for (const dg of day) {
        const r = dg.rankings.find((x) => x.playerId === p.id);
        if (r && r.placement === 1) won.push(gref(dg.gameSlug));
        else notWon.push(gref(dg.gameSlug));
      }
      p09 = { date: best.date, points: best.pts, of: day.length, won, notWon };
    }
  }

  // ---- streak
  const run = longestRun(playedDates, m.end, m.start);
  const p10: P10 | null =
    run && run.days >= 3
      ? {
          ...run,
          cells: listDatesInRange(m.start, WRAPPED_END).map((date) => ({
            date,
            state: date >= run.from && date <= run.to ? ("run" as const) : date < from ? ("before" as const) : date > m.end ? ("future" as const) : playedDates.has(date) ? ("played" as const) : ("missed" as const),
          })),
          holes: Math.max(0, possible - playedDates.size),
        }
      : null;

  // ---- trophy cabinet
  const finished = m.weeks.filter((w) => w.rows.some((r) => r.id === p.id));
  const mineRows = finished.map((w) => ({ w, r: w.rows.find((r) => r.id === p.id)! }));
  const weeksWon = mineRows.filter((x) => w1(x.w, p.id)).length;
  const podiums = mineRows.filter((x) => x.r.rank <= 3).length;
  const bestRank = mineRows.length ? Math.min(...mineRows.map((x) => x.r.rank)) : null;
  const p11: P11 | null = mineRows.length
    ? {
        weeksWon, podiums, bestFinish: bestRank,
        bestTied: bestRank !== null && mineRows.some((x) => x.r.rank === bestRank && x.w.rows.filter((r) => r.rank === bestRank).length > 1),
        weeksPlayed: mineRows.length, hunting: podiums === 0,
        weeks: m.weeks.filter((w) => w.rows.length).map((w, i) => {
          const r = w.rows.find((x) => x.id === p.id);
          return { n: i + 1, rank: r ? r.rank : null, tied: !!r && w.rows.filter((x) => x.rank === r.rank).length > 1 };
        }),
        field: m.subsBy.size > 0 ? [...m.subsBy.keys()].filter((id) => id !== p.id).length : 0,
      }
    : null;

  // ---- head to head
  const h2h = [...m.byId.values()]
    .filter((o) => o.id !== p.id)
    .map((o) => {
      let mineW = 0;
      let theirs = 0;
      let level = 0;
      for (const d of playedDates) {
        if (!m.dayPlayers.get(d)?.has(o.id)) continue;
        const a = m.dayPts.get(d)?.get(p.id) ?? 0;
        const b = m.dayPts.get(d)?.get(o.id) ?? 0;
        if (a > b) mineW++;
        else if (b > a) theirs++;
        else level++;
      }
      return { o, mineW, theirs, shared: mineW + theirs + level };
    })
    .filter((x) => x.shared >= 5);
  let p12: P12 | null = null;
  {
    const nem = [...h2h].filter((x) => x.theirs > 0).sort((a, b) => b.theirs - a.theirs || a.mineW - b.mineW || byName(a.o, b.o))[0];
    if (nem) {
      const vic = [...h2h].filter((x) => x.mineW > 0).sort((a, b) => b.mineW - a.mineW || byName(a.o, b.o))[0];
      p12 = { nemesis: pref(nem.o), theirWins: nem.theirs, yourWins: nem.mineW, shared: nem.shared, victim: vic ? { player: pref(vic.o), yourWins: vic.mineW } : null };
    }
  }

  // ---- the one we don't talk about
  const failed = mine.filter((s) => s.failed);
  let p13: P13 | null = null;
  if (failed.length) {
    const fc = new Map<string, number>();
    for (const s of failed) fc.set(s.gameSlug, (fc.get(s.gameSlug) ?? 0) + 1);
    const wordle = fc.get("wordle") ?? 0;
    // Wordle leads when it has any fails (the roast is "3 Wordles lost"); otherwise the game with most fails.
    const lead = wordle ? ["wordle", wordle] : [...fc.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
    const exSlug = lead[0] as string;
    const examples = failed
      .filter((s) => s.gameSlug === exSlug)
      .sort((a, b) => b.leagueDate.localeCompare(a.leagueDate))
      .slice(0, 3)
      .reverse()
      .map((s) => ({ game: gref(s.gameSlug), puzzleId: s.puzzleId, date: s.leagueDate, rawText: s.rawText }));
    p13 = { fails: failed.length, wordle, top: { game: gref(exSlug), count: lead[1] as number }, examples };
  }

  // ---- golden hour (real timestamps only)
  const real = mine.filter(hasRealTime);
  let p14: P14 | null = null;
  if (real.length >= GOLDEN_MIN_REAL) {
    const hist = Array<number>(24).fill(0);
    const hours = real.map(hourOf);
    for (const h of hours) hist[h]++;
    const peak = hist.indexOf(Math.max(...hist));
    const med = median(hours);
    const mins = real.map((s) => {
      const parts = new Intl.DateTimeFormat("en-GB", { hour: "numeric", minute: "numeric", hour12: false, timeZone: "Europe/London" }).formatToParts(new Date(s.submittedAt));
      return (Number(parts.find((x) => x.type === "hour")?.value) % 24) * 60 + Number(parts.find((x) => x.type === "minute")?.value);
    });
    p14 = { hist, peak, peakCount: hist[peak], median: med, medianMin: median(mins), real: real.length, label: med < 9 ? "Early bird" : med < 17 ? "Daytime player" : med < 22 ? "Evening regular" : "Night owl" };
  }

  // ---- persona
  const topShare = gameCounts.length ? gameCounts[0].count / Math.max(1, mine.length) : 0;
  const att = possible ? playedDates.size / possible : 0;
  const aceRate = mine.length ? aces.length / mine.length : 0;
  const dow = (d: string) => (new Date(`${d}T12:00:00Z`).getUTCDay() + 6) % 7;
  const early: number[] = [];
  const late: number[] = [];
  for (const d of playedDates) (dow(d) <= 2 ? early : late).push(m.dayPts.get(d)?.get(p.id) ?? 0);
  const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
  const clutchRatio = early.length >= 3 && late.length >= 3 && avg(early) > 0 ? avg(late) / avg(early) : 1;
  const axes = [
    { axis: "precision", trait: aceRate >= 0.05 ? "Sniper" : "Gambler", str: aceRate >= 0.05 ? Math.min(1, aceRate * 5) : 0.3 },
    { axis: "spread", trait: topShare >= 0.4 ? "Specialist" : "All-rounder", str: topShare >= 0.4 ? (topShare - 0.4) / 0.6 + 0.2 : (0.4 - topShare) / 0.4 },
    { axis: "volume", trait: att >= 0.6 ? "Grinder" : "Dabbler", str: Math.abs(att - 0.5) * 2 },
    { axis: "clutch", trait: clutchRatio > 1.1 ? "Closer" : "Fast Starter", str: Math.min(1, Math.abs(clutchRatio - 1)) },
  ];
  const picked = axes.map((a, i) => ({ ...a, i })).sort((a, b) => b.str - a.str || a.i - b.i).slice(0, 2).sort((a, b) => a.i - b.i);
  const LINES: Record<string, string> = {
    Sniper: "Aces on tap.",
    Gambler: "Boom or bust.",
    Specialist: "One game, all the glory.",
    "All-rounder": "Good at everything.",
    Grinder: "Shows up every day.",
    Dabbler: "Plays when the mood strikes.",
    Closer: "Saves it for the weekend.",
    "Fast Starter": "Strong out of the gate.",
  };
  const COLORS = ["#E6EB5E", "#FF8A3D", "#B79CF5", "#F2A7C3", "#6FA8DC", "#5CC8B0"];
  const pname = `The ${picked.map((x) => x.trait).join(" ")}`;
  const p15: P15 | null =
    playedDates.size >= 10
      ? { name: pname, traits: picked.map((x) => x.trait), line: picked.map((x) => LINES[x.trait]).join(" "), color: COLORS[[...pname].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length] }
      : null;

  // ---- where you rank (by results posted)
  const counts = [...m.subsBy.entries()].map(([id, l]) => ({ id, n: l.length }));
  const roomPlayers = counts.length;
  let p16: P16 | null = null;
  if (roomPlayers >= 2 && mine.length > 0) {
    const myN = mine.length;
    p16 = {
      posted: myN,
      beat: counts.filter((c) => c.n < myN).length,
      of: roomPlayers - 1,
      place: 1 + counts.filter((c) => c.n > myN).length,
      tied: counts.some((c) => c.id !== p.id && c.n === myN),
      room: m.ctx.room?.name ?? "",
      rows: counts
        .map((c) => ({ player: pref(m.byId.get(c.id)!), n: c.n, you: c.id === p.id }))
        .sort((a, b) => b.n - a.n || byName(a.player, b.player)),
    };
  }

  const p17: P17 = {
    persona: p15?.name ?? null,
    topGame: gameCounts.length ? gref(gameCounts[0].slug) : null,
    results: mine.length,
    bestStreak: run?.days ?? 0,
    weeksWon,
    bestPB: impressive ? { game: impressive.game, value: impressive.value } : null,
  };
  const p18: P18 = { wordleNo: wordleNumberOn(addDays(WRAPPED_END, 1)) };

  const full: PersonalWrapped = {
    player: pref(p), since, mini,
    p01, p02, p03, p04, p05, p06, p07, p08, p09, p10, p11, p12, p13, p14, p15, p16, p17, p18,
    deck: [],
  };
  if (mini) {
    // Mini deck (YEAR-WRAPPED section 7): intro, big number, best result, outro.
    for (const k of ["p03", "p04", "p05", "p06", "p07", "p08", "p10", "p11", "p12", "p13", "p14", "p15", "p16", "p17"] as const) (full[k] as unknown) = null;
  }
  const order: PersonalId[] = ["p01", "p02", "p03", "p04", "p05", "p06", "p07", "p08", "p09", "p10", "p11", "p12", "p13", "p14", "p15", "p16", "p17", "p18"];
  full.deck = order.filter((k) => full[k] !== null).flatMap((k) => (k === "p04" ? (["p04a", "p04b"] as const) : ([k] as const)));
  return full;
}

/** Weeks won: a single champion, or several when tied ("joint"). */
const w1 = (w: WeekRec, id: string) => w.champions.includes(id);

// ------------------------------------------------------------------------------------------------ group

export function buildGroupWrapped(ctx: R2Context, shared?: Model): GroupWrapped {
  const m = shared ?? buildModel(ctx);
  const room = ctx.room?.name ?? "";
  const out: GroupWrapped = { room, g01: null, g02: null, g03: null, g04: null, g05: null, g06: null, g07: null, g08: null, g09: null, deck: [] };
  if (!m.subs.length) return out;
  const dates = new Set(m.subs.map((s) => s.leagueDate));
  const gamesUsed = new Set(m.subs.map((s) => s.gameSlug));

  let points = 0;
  for (const dg of m.daily) if (dg.status === "Qualified") for (const r of dg.rankings) points += r.leaguePoints;
  out.g01 = { results: m.subs.length, games: gamesUsed.size, daysPlayed: dates.size, points };

  // G02
  const gc = new Map<string, number>();
  for (const s of m.subs) gc.set(s.gameSlug, (gc.get(s.gameSlug) ?? 0) + 1);
  const gl = [...gc.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const untouched = ctx.activeGames.filter((g) => !gamesUsed.has(g)).sort()[0];
  out.g02 = { top: gref(gl[0][0]), count: gl[0][1], tiedWith: gl.slice(1).filter((g) => g[1] === gl[0][1]).map((g) => gref(g[0])), untouched: untouched ? gref(untouched) : null, games: gl.map((g) => gref(g[0])) };

  // G03
  const wonBy = new Map<string, number>();
  for (const w of m.weeks) for (const c of w.champions) wonBy.set(c, (wonBy.get(c) ?? 0) + 1);
  if (wonBy.size) {
    const rows = [...m.subsBy.keys()]
      .filter((id) => m.byId.has(id))
      .map((id) => ({ player: pref(m.byId.get(id)!), weeksWon: wonBy.get(id) ?? 0 }))
      .sort((a, b) => b.weeksWon - a.weeksWon || byName(a.player, b.player));
    out.g03 = { champions: rows.filter((r) => r.weeksWon === rows[0].weeksWon).map((r) => r.player), weeks: rows[0].weeksWon, rows, finishedWeeks: m.weeks.filter((w) => w.rows.length).length };
  }

  // G04: the week with the most lead changes (tightest finish breaks ties)
  {
    let best: { w: WeekRec; changes: number; margin: number; cum: Map<string, number[]> } | null = null;
    for (const w of m.weeks) {
      if (w.rows.length < 2) continue;
      const days = listDatesInRange(w.a, w.b);
      const active = days.filter((d) => (m.dayPts.get(d)?.size ?? 0) > 0);
      if (active.length < 3) continue;
      const ids = w.rows.map((r) => r.id);
      const cum = new Map<string, number[]>(ids.map((id) => [id, []]));
      const running = new Map<string, number>(ids.map((id) => [id, 0]));
      let leader: string | null = null;
      let changes = 0;
      for (const d of days) {
        for (const id of ids) running.set(id, (running.get(id) ?? 0) + (m.dayPts.get(d)?.get(id) ?? 0));
        const top = Math.max(...ids.map((id) => running.get(id)!));
        const tops = ids.filter((id) => running.get(id) === top);
        if (top > 0 && (!tops.includes(leader ?? "")) ) {
          if (leader !== null) changes++;
          leader = tops[0];
        }
        const rk = ranks(ids.map((id) => running.get(id)!));
        ids.forEach((id, i) => cum.get(id)!.push(rk[i]));
      }
      const pts = w.rows.map((r) => r.points).sort((a, b) => b - a);
      const margin = pts[0] - pts[1];
      if (!best || changes > best.changes || (changes === best.changes && margin < best.margin)) best = { w, changes, margin, cum };
    }
    if (best) {
      const rows = best.w.rows
        .slice()
        .sort((a, b) => a.rank - b.rank || byName(m.byId.get(a.id)!, m.byId.get(b.id)!))
                .slice(0, 6)
        .map((r) => ({ player: pref(m.byId.get(r.id)!), ranks: best!.cum.get(r.id)!, points: r.points }));
      out.g04 = {
        monday: best.w.monday,
        label: `${wrappedDate(best.w.a)} - ${wrappedDate(best.w.b)}`,
        leadChanges: best.changes,
        margin: best.margin,
        leader: pref(m.byId.get(best.w.rows.find((r) => r.rank === 1)!.id)!),
        rows,
      };
    }
  }

  // G05: photo finish (smallest gap between 1st and 2nd, relative to the game's scale)
  {
    let best: { norm: number; dg: DailyGameStanding; diff: number } | null = null;
    for (const dg of m.daily) {
      if (dg.status !== "Qualified" || dg.rankings.length < 2) continue;
      const [a, b] = dg.rankings;
      if (a.failed || b.failed || a.placement !== 1 || b.placement === 1) continue;
      const diff = Math.abs(Math.round(a.primaryValue) - Math.round(b.primaryValue));
      if (diff <= 0) continue;
      const scale = fixedMax(dg.gameSlug, safeMeta(a)) ?? Math.max(1, Math.abs(a.primaryValue));
      const norm = diff / scale;
      if (!best || norm < best.norm || (norm === best.norm && dg.leagueDate > best.dg.leagueDate)) best = { norm, dg, diff };
    }
    if (best) {
      const [a, b] = best.dg.rankings;
      const g = gameOf(best.dg.gameSlug);
      out.g05 = {
        game: gref(best.dg.gameSlug),
        winner: pref(m.byId.get(a.playerId)!),
        runnerUp: pref(m.byId.get(b.playerId)!),
        diff: best.diff,
        unit: best.diff === 1 && g.unit.endsWith("s") ? g.unit.slice(0, -1) : g.unit,
        date: best.dg.leagueDate,
        winValue: resultText(m.subs.find((x) => x.playerId === a.playerId && x.gameSlug === best.dg.gameSlug && x.leagueDate === best.dg.leagueDate) ?? ({ ...({} as Submission), displayResult: a.displayResult, gameSlug: best.dg.gameSlug } as Submission)),
        runValue: resultText(m.subs.find((x) => x.playerId === b.playerId && x.gameSlug === best.dg.gameSlug && x.leagueDate === best.dg.leagueDate) ?? ({ ...({} as Submission), displayResult: b.displayResult, gameSlug: best.dg.gameSlug } as Submission)),
      };
    }
  }

  // G06: hardest day (lowest average percentile of each result within its own game)
  {
    const byGame = new Map<string, Submission[]>();
    for (const s of m.subs) (byGame.get(s.gameSlug) ?? byGame.set(s.gameSlug, []).get(s.gameSlug)!).push(s);
    const pct = new Map<string, number>();
    for (const list of byGame.values()) {
      const sorted = [...list].sort((a, b) => compareGameSubmissions(b, a)); // worst first
      for (const s of sorted) {
        // ties share the lowest index of their group
        const first = sorted.findIndex((o) => compareGameSubmissions(o, s) === 0);
        pct.set(s.id, sorted.length > 1 ? first / (sorted.length - 1) : 0.5);
      }
    }
    const perDay = new Map<string, Submission[]>();
    for (const s of m.subs) (perDay.get(s.leagueDate) ?? perDay.set(s.leagueDate, []).get(s.leagueDate)!).push(s);
    let best: { date: string; avg: number; list: Submission[] } | null = null;
    for (const [date, list] of perDay) {
      if (list.length < 4 || new Set(list.map((s) => s.playerId)).size < 2) continue;
      const a = list.reduce((x, s) => x + (pct.get(s.id) ?? 0.5), 0) / list.length;
      if (!best || a < best.avg || (a === best.avg && date > best.date)) best = { date, avg: a, list };
    }
    if (best) {
      const by = new Map<string, Submission[]>();
      for (const s of best.list) (by.get(s.gameSlug) ?? by.set(s.gameSlug, []).get(s.gameSlug)!).push(s);
      const worst = [...by.entries()]
        .filter(([, l]) => l.length >= 2)
        .map(([slug, l]) => ({ slug, l, a: l.reduce((x, s) => x + (pct.get(s.id) ?? 0.5), 0) / l.length }))
        .sort((x, y) => x.a - y.a || y.l.length - x.l.length || x.slug.localeCompare(y.slug))[0];
      if (worst) {
        const fails = worst.l.filter((s) => s.failed).length;
        out.g06 = {
          date: best.date, game: gref(worst.slug), results: worst.l.length, failed: fails, allFailed: fails === worst.l.length,
          players: new Set(worst.l.map((s) => s.playerId)).size,
          rows: worst.l.slice(0, 6).map((s) => ({
            player: pref(m.byId.get(s.playerId)!),
            text: worst.slug === "connections" ? `${s.failed ? 0 : connectionsSolved(s.rawText).length || 4} / 4` : s.failed ? "X" : cleanResult(s.displayResult),
            failed: s.failed,
          })),
        };
      }
    }
  }

  // G07: rivalry (closest head-to-head on day points)
  {
    const ids = [...m.subsBy.keys()].filter((id) => m.byId.has(id));
    const pairs: G07[] = [];
    for (let i = 0; i < ids.length; i++)
      for (let j = i + 1; j < ids.length; j++) {
        let a = 0;
        let b = 0;
        let level = 0;
        for (const [d, set] of m.dayPlayers) {
          if (!set.has(ids[i]) || !set.has(ids[j])) continue;
          const pa = m.dayPts.get(d)?.get(ids[i]) ?? 0;
          const pb = m.dayPts.get(d)?.get(ids[j]) ?? 0;
          if (pa > pb) a++;
          else if (pb > pa) b++;
          else level++;
        }
        const shared = a + b + level;
        if (shared < 5 || a + b < 3) continue;
        const first = a >= b;
        pairs.push({ a: pref(m.byId.get(first ? ids[i] : ids[j])!), b: pref(m.byId.get(first ? ids[j] : ids[i])!), aWins: first ? a : b, bWins: first ? b : a, level, shared });
      }
    pairs.sort((x, y) => Math.abs(x.aWins - x.bWins) / x.shared - Math.abs(y.aWins - y.bWins) / y.shared || y.shared - x.shared || byName(x.a, y.a));
    if (pairs[0]) out.g07 = pairs[0];
  }

  // G08: awards, one per player
  const active = [...m.subsBy.keys()].map((id) => m.byId.get(id)!).sort(byName);
  const awards = buildAwards(m, active);
  out.g08 = { awards };

  // G09
  out.g09 = {
    champions: out.g03?.champions ?? [],
    topGame: out.g02?.top ?? null,
    results: out.g01.results,
    days: out.g01.daysPlayed,
    games: out.g01.games,
    awards: awards.map((a) => ({ player: a.player, title: a.title })),
  };

  const order: GroupId[] = ["g01", "g02", "g03", "g04", "g05", "g06", "g07", "g08", "g09"];
  out.deck = order.filter((k) => out[k] !== null);
  return out;
}

const FALLBACK_AWARDS = [
  ["Team Player", "Turned up and made it a game"],
  ["Dark Horse", "Quiet. Dangerous. Probably."],
  ["Wildcard", "Nobody knows what happens next"],
  ["Main Character", "Every group needs one"],
  ["Plot Twist", "Never saw it coming"],
  ["Steady Hand", "Not flashy, never lost"],
  ["The Optimist", "Posts like it will go well"],
  ["Cult Favourite", "Beloved by the group"],
  ["Fresh Blood", "Showed up and stayed"],
  ["Silent Assassin", "Lets the numbers talk"],
  ["Good Sport", "Lost with style"],
  ["Hidden Gem", "Better than they let on"],
  ["The Mystery", "Unexplained, but present"],
  ["Lucky Charm", "The group is better with them"],
  ["Underdog", "Always in the fight"],
  ["Free Spirit", "Plays by their own rules"],
];

function buildAwards(m: Model, active: Player[]): G08["awards"] {
  const stat = new Map<string, { days: number; results: number; fails: number; aces: number; wordle: number[]; hours: number[]; podiums: number; closer: number; climb: number }>();
  for (const p of active) {
    const list = m.subsBy.get(p.id)!;
    stat.set(p.id, {
      days: new Set(list.map((s) => s.leagueDate)).size,
      results: list.length,
      fails: list.filter((s) => s.failed).length,
      aces: list.filter((s) => aceWeight(s) > 0).length,
      wordle: list.filter((s) => s.gameSlug === "wordle" && !s.failed).map((s) => s.primaryValue),
      hours: list.filter(hasRealTime).map(hourOf),
      podiums: m.weeks.filter((w) => w.rows.some((r) => r.id === p.id && r.rank <= 3)).length,
      closer: 0,
      climb: 0,
    });
  }
  // Closer: champions who trailed after Wednesday. Comeback Kid: biggest week-on-week rank climb.
  for (const w of m.weeks) {
    if (w.champions.length !== 1) continue;
    const c = w.champions[0];
    const wed = addDays(w.monday, 2);
    const mid = new Map<string, number>();
    for (const d of listDatesInRange(w.a, wed < w.b ? wed : w.b)) for (const [id, pt] of m.dayPts.get(d) ?? []) mid.set(id, (mid.get(id) ?? 0) + pt);
    const top = Math.max(0, ...mid.values());
    if ((mid.get(c) ?? 0) < top && stat.has(c)) stat.get(c)!.closer++;
  }
  for (let i = 1; i < m.weeks.length; i++) {
    for (const r of m.weeks[i].rows) {
      const prev = m.weeks[i - 1].rows.find((x) => x.id === r.id);
      if (prev && stat.has(r.id)) stat.get(r.id)!.climb = Math.max(stat.get(r.id)!.climb, prev.rank - r.rank);
    }
  }
  const med = (xs: number[]) => (xs.length >= 10 ? median(xs) : null);
  const avgOf = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  type Cand = { title: string; why: (v: number) => string; score: (id: string) => number | null };
  const cands: Cand[] = [
    { title: "Most Reliable", why: (v) => `Played ${v} days`, score: (id) => stat.get(id)!.days },
    { title: "Wordle Whisperer", why: (v) => `${(Math.round((10 - v) * 100) / 100).toFixed(2).replace(/0$/, "")} guesses a Wordle`, score: (id) => (stat.get(id)!.wordle.length >= 3 ? 10 - avgOf(stat.get(id)!.wordle) : null) },
    { title: "The Closer", why: (v) => `Won ${v} ${v === 1 ? "week" : "weeks"} from behind`, score: (id) => (stat.get(id)!.closer > 0 ? stat.get(id)!.closer : null) },
    { title: "Sniper", why: (v) => `${v} ${v === 1 ? "ace" : "aces"}`, score: (id) => (stat.get(id)!.aces > 0 ? stat.get(id)!.aces : null) },
    { title: "Chaos Agent", why: (v) => `${v} ${v === 1 ? "fail" : "fails"}, zero regrets`, score: (id) => (stat.get(id)!.fails > 0 ? stat.get(id)!.fails : null) },
    { title: "Night Owl", why: (v) => `Usually posts around ${v}:00`, score: (id) => { const h = med(stat.get(id)!.hours); return h !== null && h >= 21 ? h : null; } },
    { title: "Comeback Kid", why: (v) => `Climbed ${v} places in a week`, score: (id) => (stat.get(id)!.climb >= 2 ? stat.get(id)!.climb : null) },
    { title: "Podium Regular", why: (v) => `${v} weekly podiums`, score: (id) => (stat.get(id)!.podiums > 0 ? stat.get(id)!.podiums : null) },
    { title: "Heavy Hitter", why: (v) => `${v} results posted`, score: (id) => stat.get(id)!.results },
  ];
  const taken = new Set<string>();
  const given = new Map<string, { title: string; why: string }>();
  for (const c of cands) {
    const ranked = active
      .filter((p) => !taken.has(p.id))
      .map((p) => ({ p, v: c.score(p.id) }))
      .filter((x): x is { p: Player; v: number } => x.v !== null)
      .sort((a, b) => b.v - a.v || byName(a.p, b.p));
    if (!ranked.length) continue;
    taken.add(ranked[0].p.id);
    given.set(ranked[0].p.id, { title: c.title, why: c.why(ranked[0].v) });
  }
  let fb = 0;
  for (const p of active) {
    if (given.has(p.id)) continue;
    const f = FALLBACK_AWARDS[fb++ % FALLBACK_AWARDS.length];
    given.set(p.id, { title: f[0], why: f[1] });
  }
  return active.map((p) => ({ player: pref(p), title: given.get(p.id)!.title, why: given.get(p.id)!.why }));
}

// ------------------------------------------------------------------------------------------------ entry

/** `ctx.playerId` is the player the personal deck is about; `ctx.meId` is the viewer. */
export function buildWrapped(ctx: R2Context): WrappedModel | null {
  const m = buildModel(ctx);
  const id = ctx.playerId ?? ctx.meId ?? ctx.players[0]?.id;
  if (!id) return null;
  const personal = buildPersonalWrapped(ctx, id, m);
  if (!personal) return null;
  return { todayDate: ctx.todayDate, start: m.start, end: m.end, me: !ctx.meId || ctx.meId === id, personal, group: buildGroupWrapped(ctx, m) };
}

export type { GameSlug };
