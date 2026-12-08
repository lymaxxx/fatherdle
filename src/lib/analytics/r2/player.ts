import { GAMES, gameOf } from "@/lib/constants";
import type { DailyGameStanding, GameSlug, Player, Submission } from "@/lib/types";
import { calculateAllDailyStandings, compareGameSubmissions } from "../engine";
import { addDays, listDatesInRange, mondayOf } from "../dates";
import { panelColorOf } from "./colors";
import { computeWeek, nameList, ordinalLower, plural, refOf, type WeekCore } from "./common";
import { scoreFor } from "./feed";
import { connectionsSolved, fixedOf, safeMeta, valueOf } from "./game";
import type {
  R2PlayerFinish,
  R2PlayerGameCard,
  R2PlayerGames,
  R2PlayerHero,
  R2PlayerLow,
  R2PlayerPage,
  R2PlayerRailItem,
  R2PlayerShowing,
  R2PlayerVisual,
} from "./player-types";
import type { R2Context } from "./types";
import { isoWeekParts } from "./weekid";

/** Days the game-by-game block looks back over. */
export const PLAYER_WINDOW = 30;
/** Results a player needs before the page shows more than the low-data state. */
export const PLAYER_MIN_RESULTS = 5;
/** A streak sticker needs this many days in a row. */
export const STREAK_MIN = 3;
/** "Top N", "best at" and "won" only mean something when enough people played that day. */
const MIN_FIELD_TOP2 = 4;
const MIN_FIELD_RANK = 3;

const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const shortDate = (date: string) => `${Number(date.slice(8, 10))} ${MONTHS_SHORT[Number(date.slice(5, 7)) - 1]}`;
const fmt = (n: number) => Math.round(n).toLocaleString("en-US");
const fmt1 = (n: number) => (Math.round(n * 10) / 10).toFixed(1);
const compactK = (n: number) => (n >= 10000 ? `${Math.round(n / 100) / 10}k`.replace(/\.0k$/, "k") : fmt(n));
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const sdOf = (xs: number[]) => {
  const m = mean(xs);
  return Math.sqrt(mean(xs.map((x) => (x - m) ** 2)));
};
const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
const signed = (n: number) => (Math.round(n * 10) / 10 > 0 ? `+${fmt1(n)}` : fmt1(n));

/** "2ND", or "=1ST" when the place is shared. */
export function placeLabel(rank: number, tied: boolean): string {
  return `${tied ? "=" : ""}${ordinalLower(rank).toUpperCase()}`;
}

/** Days in a row with a result, ending today, or yesterday while today is still open. */
export function streakOf(dates: Iterable<string>, today: string): number {
  const set = new Set(dates);
  let d = set.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (set.has(d)) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}

export interface GameRank {
  slug: string;
  /** Mean finish on counted days with a real field (0 = last, 1 = first); null when there are too few of them. */
  metric: number | null;
  wins: number;
  results: number;
}

/** Best games first: higher mean finish, then more wins, then more results, then name. Games without a metric are never "best". */
export function bestGames(games: GameRank[], limit = 3): string[] {
  return games
    .filter((g) => g.metric !== null)
    .sort((a, b) => b.metric! - a.metric! || b.wins - a.wins || b.results - a.results || a.slug.localeCompare(b.slug))
    .slice(0, limit)
    .map((g) => g.slug);
}

/** Runs of played days and gaps over a list of booleans (true = played). */
export function runsOf(played: boolean[]): { kind: "on" | "off"; n: number }[] {
  const runs: { kind: "on" | "off"; n: number }[] = [];
  for (const p of played) {
    const kind = p ? "on" : "off";
    const last = runs[runs.length - 1];
    if (last && last.kind === kind) last.n++;
    else runs.push({ kind, n: 1 });
  }
  return runs;
}

function rangeLabel(a: string, b: string): string {
  if (a === b) return shortDate(a);
  const [da, ma] = shortDate(a).split(" ");
  return ma === shortDate(b).split(" ")[1] ? `${da}–${shortDate(b)}` : `${shortDate(a)}–${shortDate(b)}`;
}

interface DayInfo {
  /** Player's place among everyone who posted that day (counted games only). null = didn't post. */
  place: number | null;
  /** Posted, but none of the games they posted counted that day. */
  dim: boolean;
}

function dayInfo(date: string, id: string, subs: Submission[], standings: DailyGameStanding[]): DayInfo {
  const played = new Set(subs.filter((s) => s.leagueDate === date).map((s) => s.playerId));
  if (!played.has(id)) return { place: null, dim: false };
  const points = new Map<string, number>();
  let counted = 0;
  for (const st of standings) {
    if (st.leagueDate !== date || st.status !== "Qualified") continue;
    for (const r of st.rankings) {
      points.set(r.playerId, (points.get(r.playerId) ?? 0) + r.leaguePoints);
      if (r.playerId === id) counted++;
    }
  }
  if (!counted) return { place: null, dim: true };
  const mine = points.get(id) ?? 0;
  let place = 1;
  for (const pid of played) if (pid !== id && (points.get(pid) ?? 0) > mine) place++;
  return { place, dim: false };
}

interface GameStat {
  slug: GameSlug;
  win: Submission[];
  wins: number;
  metric: number | null;
  /** Counted days with at least MIN_FIELD_TOP2 players, and the days among them the player finished top 2. */
  eligible: number;
  top2: number;
}

function visualOf(slug: GameSlug, win: Submission[], avg: number, avgLabel: string): R2PlayerVisual | null {
  if (win.length < PLAYER_MIN_RESULTS) return null;
  const bins = (labels: string[], pick: (s: Submission) => number) => ({
    kind: "bins" as const,
    bins: labels.map((label, i) => ({ label, count: win.filter((s) => pick(s) === i).length })),
  });
  switch (slug) {
    case "wordle":
    case "flagle":
    case "metrodle":
      return bins(["1", "2", "3", "4", "5", "6", "X"], (s) => (s.failed ? 6 : Math.min(6, Math.max(1, s.primaryValue)) - 1));
    case "connections":
      return bins(["0", "1", "2", "3", "X"], (s) => (s.failed ? 4 : Math.min(3, Math.max(0, valueOf(s)))));
    case "strands":
      return bins(["0", "1", "2", "3+"], (s) => Math.min(3, Math.max(0, Math.round(typeof safeMeta(s).hints === "number" ? (safeMeta(s).hints as number) : s.primaryValue))));
    default:
      break;
  }
  let vals = win.filter((s) => !s.failed || slug === "poople").map(valueOf);
  if (slug === "poople") {
    const rel = win.filter((s) => !s.failed && s.secondaryValue != null).map((s) => -(s.secondaryValue as number));
    if (rel.length < PLAYER_MIN_RESULTS) return null;
    const lo = Math.floor(Math.min(...rel));
    const hi = Math.max(Math.ceil(Math.max(...rel)), lo + 1);
    const span = hi - lo;
    return { kind: "curve", mean: clamp01((avg - lo) / span), sd: sdOf(rel) / span, avgLabel: `avg ${avgLabel}`, minLabel: signed(lo), maxLabel: signed(hi) };
  }
  if (vals.length < PLAYER_MIN_RESULTS) return null;
  const mn = Math.min(...vals);
  const mx = Math.max(...vals);
  const fixed = fixedOf(slug, win);
  let hi = fixed ? Math.max(fixed.best, mx) : mx;
  if (hi <= mn) hi = mn + 1;
  const step = Math.pow(10, Math.floor(Math.log10(Math.max(hi - mn, 1))));
  let lo = slug === "catfishing" ? 0 : Math.floor(mn / step) * step;
  if (!fixed) hi = Math.max(Math.ceil(mx / step) * step, lo + step);
  if (hi <= lo) hi = lo + 1;
  const span = hi - lo;
  vals = vals.map((v) => v);
  const label = (n: number) => (n >= 10000 ? compactK(n) : fmt(n));
  return { kind: "curve", mean: clamp01((avg - lo) / span), sd: sdOf(vals) / span, avgLabel: `avg ${avgLabel}`, minLabel: label(lo), maxLabel: label(hi) };
}

function bigOf(slug: GameSlug, win: Submission[]): { avg: number; big: string; unit: string } | null {
  if (slug === "poople") {
    const rel = win.filter((s) => !s.failed && s.secondaryValue != null).map((s) => -(s.secondaryValue as number));
    if (!rel.length) return null;
    const avg = mean(rel);
    return { avg, big: signed(avg), unit: "avg vs par" };
  }
  const avg = mean(win.map(valueOf));
  const fixed = fixedOf(slug, win);
  if (slug === "wordle" || slug === "flagle" || slug === "metrodle") return { avg, big: fmt1(avg), unit: "avg guesses" };
  if (slug === "connections") return { avg, big: fmt1(avg), unit: "avg mistakes" };
  if (slug === "strands") return { avg, big: fmt1(avg), unit: "avg hints" };
  if (slug === "huedle") return { avg, big: fmt1(avg), unit: "avg moves" };
  if (slug === "catfishing") return { avg, big: fmt1(avg), unit: "avg of 10" };
  if (fixed?.maxLabel) return { avg, big: compactK(avg), unit: `avg of ${fixed.maxLabel}` };
  return { avg, big: compactK(avg), unit: "avg score" };
}

function noteOf(slug: GameSlug, win: Submission[], stat: GameStat): string {
  if (stat.eligible >= 5 && stat.top2 * 2 >= stat.eligible) return `Top 2 on ${stat.top2} of ${stat.eligible} days`;
  const n = win.length;
  switch (slug) {
    case "wordle":
    case "flagle":
    case "metrodle": {
      if (n < 5) break;
      const fails = win.filter((s) => s.failed).length;
      return fails === 0 ? `Never failed in the last ${PLAYER_WINDOW} days` : plural(fails, "fail");
    }
    case "connections": {
      if (n < 5) break;
      const seqs = win.map((s) => connectionsSolved(s.rawText)).filter((q) => q.length);
      const purple = seqs.filter((q) => q[0] === "purple").length;
      if (seqs.length >= 5 && purple >= 2) return `Purple first ${purple} times`;
      const perfect = win.filter((s) => !s.failed && valueOf(s) === 0).length;
      if (perfect) return plural(perfect, "perfect puzzle");
      break;
    }
    case "strands": {
      let best = 0;
      let run = 0;
      for (const s of [...win].sort((a, b) => a.leagueDate.localeCompare(b.leagueDate))) {
        const hints = typeof safeMeta(s).hints === "number" ? (safeMeta(s).hints as number) : s.primaryValue;
        run = !s.failed && hints === 0 ? run + 1 : 0;
        best = Math.max(best, run);
      }
      if (best >= 2) return `No-hint streak: ${best}`;
      break;
    }
    case "catfishing": {
      const tens = win.filter((s) => s.primaryValue >= 10).length;
      if (tens) return plural(tens, "perfect 10");
      break;
    }
    case "poople": {
      const under = new Set(win.filter((s) => !s.failed && (s.secondaryValue ?? 0) > 0).map((s) => s.leagueDate)).size;
      if (under) return `Under par on ${plural(under, "day")}`;
      break;
    }
    default:
      break;
  }
  let best: Submission | null = null;
  for (const s of win) if (!s.failed && (!best || compareGameSubmissions(s, best) < 0)) best = s;
  if (!best) return "";
  const sc = scoreFor(best, best);
  return `Best: ${sc.score}${sc.unit ? ` ${sc.unit}` : ""} on ${shortDate(best.leagueDate)}`;
}

function gameStats(player: Player, mine: Submission[], standings: DailyGameStanding[], start: string, end: string): GameStat[] {
  const win = mine.filter((s) => s.leagueDate >= start && s.leagueDate <= end && s.gameSlug !== "custom");
  const slugs = [...new Set(win.map((s) => s.gameSlug))];
  return slugs.map((slug) => {
    const own = win.filter((s) => s.gameSlug === slug);
    const days = standings.filter((st) => st.gameSlug === slug && st.status === "Qualified" && st.rankings.some((r) => r.playerId === player.id));
    let wins = 0;
    let eligible = 0;
    let top2 = 0;
    const fin: number[] = [];
    for (const st of days) {
      const r = st.rankings.find((x) => x.playerId === player.id)!;
      const field = st.rankings.length;
      if (field >= MIN_FIELD_RANK && r.placement === 1) wins++;
      if (field >= MIN_FIELD_RANK) fin.push(1 - (r.placement - 1) / (field - 1));
      if (field >= MIN_FIELD_TOP2) {
        eligible++;
        if (r.placement <= 2) top2++;
      }
    }
    return { slug, win: own, wins, metric: fin.length >= 4 && own.length >= PLAYER_MIN_RESULTS ? mean(fin) : null, eligible, top2 };
  });
}

function gamesBlock(ctx: R2Context, player: Player, mine: Submission[], standings: DailyGameStanding[], start: string): R2PlayerGames | null {
  const stats = gameStats(player, mine, standings, start, ctx.todayDate);
  if (!stats.length) return null;
  const best = bestGames(stats.map((s) => ({ slug: s.slug, metric: s.metric, wins: s.wins, results: s.win.length })));
  const order = [...stats].sort((a, b) => {
    const ai = best.indexOf(a.slug);
    const bi = best.indexOf(b.slug);
    if (ai >= 0 || bi >= 0) return (ai < 0 ? 99 : ai) - (bi < 0 ? 99 : bi);
    return b.win.length - a.win.length || gameOf(a.slug).name.localeCompare(gameOf(b.slug).name);
  });
  const cards: R2PlayerGameCard[] = [];
  for (const st of order) {
    const big = bigOf(st.slug, st.win);
    if (!big) continue;
    cards.push({
      slug: st.slug,
      name: gameOf(st.slug).name,
      color: panelColorOf(st.slug),
      best: best.includes(st.slug),
      wins: st.wins,
      big: big.big,
      unit: big.unit,
      visual: visualOf(st.slug, st.win, big.avg, big.big),
      note: noteOf(st.slug, st.win, st),
    });
  }
  if (!cards.length) return null;
  const names = best.map((s) => gameOf(s).name);
  const played = new Set(stats.map((s) => s.slug));
  const never = ctx.activeGames.filter((s) => s !== "custom" && !played.has(s)).map((s) => gameOf(s).name);
  const unplayed = never.length ? `Not played in the last ${PLAYER_WINDOW} days: ${never.length > 3 ? `${never.slice(0, 3).join(", ")} and ${never.length - 3} more` : nameList(never)}` : "";
  return { sentence: `Last ${PLAYER_WINDOW} days${names.length ? ` · best at ${nameList(names)}` : ""}`, cards, unplayed };
}

function showingBlock(player: Player, mine: Submission[], today: string): R2PlayerShowing | null {
  if (!mine.length) return null;
  const first = mine[0].leagueDate;
  const dates = new Set(mine.map((s) => s.leagueDate));
  const end = dates.has(today) ? today : addDays(today, -1);
  const start = first > addDays(end, -27) ? first : addDays(end, -27);
  if (start > end) return null;
  const days = listDatesInRange(start, end);
  const played = days.map((d) => dates.has(d));
  const count = played.filter(Boolean).length;
  if (days.length < 7 || count < 5) return null;
  const runs = runsOf(played);
  // Latest runs (with their dates) for the line under the capsules.
  const dated: { n: number; a: string; b: string }[] = [];
  let i = 0;
  for (const r of runs) {
    if (r.kind === "on") dated.push({ n: r.n, a: days[i], b: days[i + r.n - 1] });
    i += r.n;
  }
  const summary = dated.slice(-3).map((r) => ({ n: r.n, label: `${r.n === 1 ? "day" : "days"}, ${rangeLabel(r.a, r.b)}`, live: r.b === end }));
  const span = days.length === 28 ? "in the last 4 weeks" : `since ${shortDate(start)}`;
  void player;
  return { sentence: `Played ${count} of ${days.length} days ${span}.`, runs, summary };
}

function finishBlock(cores: WeekCore[], id: string, firstDate: string): { block: R2PlayerFinish | null; podiums: number; judged: number } {
  const firstMonday = mondayOf(firstDate);
  const cols = cores
    .filter((c) => c.monday >= firstMonday)
    .map((c) => {
      const row = c.rows.find((r) => r.player.id === id);
      const placed = !!row && row.gamesPlayed > 0;
      const field = c.rows.filter((r) => r.gamesPlayed > 0).length;
      return { monday: c.monday, final: c.final, place: placed ? row!.rank : null, field };
    });
  const placed = cols.filter((c) => c.place !== null);
  const finished = placed.filter((c) => c.final);
  const bigWeeks = finished.filter((c) => c.field >= MIN_FIELD_TOP2);
  const podiums = bigWeeks.filter((c) => c.place! <= 3).length;
  let sentence: string | null = null;
  if (bigWeeks.length >= 2 && podiums > 0) sentence = `On the podium in ${podiums} of the last ${bigWeeks.length} weeks.`;
  else if (finished.length >= 2) {
    const won = finished.filter((c) => c.place === 1 && c.field >= 2).length;
    if (won > 0) sentence = `Won ${won} of the last ${finished.length} weeks.`;
  }
  if (cols.length < 2 || placed.length < 2) return { block: null, podiums, judged: bigWeeks.length };
  return {
    block: { sentence, columns: cols.map((c) => ({ label: `WK ${isoWeekParts(c.monday).week}`, place: c.place, live: !c.final })) },
    podiums,
    judged: bigWeeks.length,
  };
}

/** `?view=player&player=<id>`: one player's page. */
export function buildPlayer(ctx: R2Context): R2PlayerPage {
  const today = ctx.todayDate;
  const byId = new Map(ctx.players.map((p) => [p.id, p]));
  const subs = ctx.submissions.filter((s) => byId.has(s.playerId) && s.leagueDate <= today);
  const asked = ctx.playerId ?? "";
  const player = ctx.players.find((p) => p.id === asked) ?? ctx.players.find((p) => p.slug.toLowerCase() === asked.toLowerCase());

  const thisMonday = mondayOf(today);
  const weeks: WeekCore[] = [];
  for (let k = 5; k >= 0; k--) weeks.push(computeWeek({ ...ctx, submissions: subs }, addDays(thisMonday, -7 * k)));
  const core = weeks[weeks.length - 1];

  const rail: R2PlayerRailItem[] = [...core.rows]
    .sort((a, b) => Number(b.gamesPlayed > 0) - Number(a.gamesPlayed > 0) || b.totalPoints - a.totalPoints || a.player.name.localeCompare(b.player.name))
    .map((r) => ({
      player: refOf(r.player),
      sub: r.gamesPlayed > 0 ? `${plural(r.qualifiedGamesPlayed, "game")} · ${plural(r.firstPlaces, "win")}` : "no games yet",
      points: r.gamesPlayed > 0 ? r.totalPoints : null,
      you: r.player.id === ctx.meId,
    }));

  const blank = { hero: null, finish: null, showing: null, games: null, low: null };
  if (!player) return { id: asked, state: "unknown", rail, ...blank };

  const mine = subs.filter((s) => s.playerId === player.id).sort((a, b) => a.leagueDate.localeCompare(b.leagueDate) || a.submittedAt.localeCompare(b.submittedAt));
  const results = mine.length;
  const start30 = addDays(today, -(PLAYER_WINDOW - 1));
  const standings = calculateAllDailyStandings(start30, today, subs, ctx.players, today, ctx.scope);

  const days = listDatesInRange(addDays(today, -13), today);
  const info = days.map((d) => dayInfo(d, player.id, subs, standings));
  const row = core.rows.find((r) => r.player.id === player.id);
  const playedWeek = !!row && row.gamesPlayed > 0;
  const tied = playedWeek && core.rows.some((o) => o !== row && o.gamesPlayed > 0 && o.rank === row!.rank);
  const dates = new Set(mine.map((s) => s.leagueDate));
  const points30 = standings.reduce((a, st) => a + (st.rankings.find((r) => r.playerId === player.id)?.leaguePoints ?? 0), 0);

  const heroBase = {
    player: refOf(player),
    days,
    places: info.map((i) => i.place),
    dim: info.map((i) => i.dim),
    week: { place: playedWeek ? placeLabel(row!.rank, tied) : null, points: playedWeek ? row!.totalPoints : null },
    streak: streakOf(dates, today),
    results,
    points30,
  };

  if (results < PLAYER_MIN_RESULTS) {
    const latest = new Map<string, Submission>();
    const count = new Map<string, number>();
    for (const s of mine) {
      latest.set(s.gameSlug, s);
      count.set(s.gameSlug, (count.get(s.gameSlug) ?? 0) + 1);
    }
    const cards = [...latest.values()]
      .filter((s) => s.gameSlug !== "custom")
      .map((s) => {
        const sc = scoreFor(s, s);
        const n = count.get(s.gameSlug) ?? 1;
        return { slug: s.gameSlug, name: GAMES[s.gameSlug]?.name ?? s.gameSlug, color: panelColorOf(s.gameSlug), score: `${sc.score}${sc.unit ? ` ${sc.unit}` : ""}`, note: `${plural(n, "result")} · no averages yet` };
      });
    const low: R2PlayerLow = {
      title: results === 0 ? `${player.name} hasn't posted yet.` : `${player.name} has posted ${plural(results, "result")}.`,
      text: `Game stats appear after ${PLAYER_MIN_RESULTS} results.${cards.length ? " Here is what we have so far." : ""}`,
      cards,
    };
    const hero: R2PlayerHero = { ...heroBase, strengths: [], streak: 0 };
    return { id: asked, state: "new", rail, hero, finish: null, showing: null, games: null, low };
  }

  const games = gamesBlock(ctx, player, mine, standings, start30);
  const fin = finishBlock(weeks, player.id, mine[0].leagueDate);

  // Strengths: each one has to clear its own gate.
  const strengths: string[] = [];
  const gs = gameStats(player, mine, standings, start30, today);
  const topWins = [...gs].sort((a, b) => b.wins - a.wins || b.win.length - a.win.length || a.slug.localeCompare(b.slug))[0];
  if (topWins && topWins.wins >= 3) strengths.push(`${gameOf(topWins.slug).name} specialist`);
  const first = mine[0].leagueDate;
  const lastDays = days.filter((d) => d < today || dates.has(d));
  if (first <= days[0] && lastDays.length >= 13 && lastDays.every((d) => dates.has(d))) strengths.push("Never misses a day");
  if (fin.judged >= 3 && fin.podiums >= 3 && fin.podiums / fin.judged >= 0.6) strengths.push("Podium regular");

  return {
    id: asked,
    state: "ok",
    rail,
    hero: { ...heroBase, strengths },
    finish: fin.block,
    showing: showingBlock(player, mine, today),
    games,
    low: null,
  };
}
