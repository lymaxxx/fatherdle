import { ACTIVE_GAME_SLUGS, GAMES, gameOf } from "@/lib/constants";
import type { DailyGameStanding, GameSlug, Player, Submission } from "@/lib/types";
import { calculateAllDailyStandings, calculateDailyGameStanding, compareGameSubmissions } from "../engine";
import { addDays, listDatesInRange, mondayOf } from "../dates";
import { panelColorOf } from "./colors";
import { nameList, peopleList, ordinalLower, placeMark, plural, refOf, tieNames } from "./common";
import { geoguessrRounds, mapTapRounds, whenographyYears } from "../rounds";
import { scoreFor } from "./feed";
import type {
  R2GameAverage,
  R2GameHero,
  R2GameHistory,
  R2GameOutOfMax,
  R2GamePage,
  R2GameRailItem,
  R2GameRecord,
  R2GameRounds,
  R2GameSpecial,
  R2GameToday,
} from "./game-types";
import type { R2Context, R2PlayerRef } from "./types";

/** Days the averages, the win share and the specials look back over. */
export const GAME_WINDOW = 30;
/** Days in the place strip. */
export const GAME_HISTORY_DAYS = 14;
/** A game needs results on this many days (in the window) before the history blocks unlock. */
export const GAME_MIN_DAYS = 5;
/** A player needs this many results in the window to get an average. */
export const GAME_MIN_RESULTS = 3;

const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const shortDate = (date: string) => `${Number(date.slice(8, 10))} ${MONTHS_SHORT[Number(date.slice(5, 7)) - 1]}`;
const fmt = (n: number) => Math.round(n).toLocaleString("en-US");
const fmt1 = (n: number) => (Math.round(n * 10) / 10).toFixed(1);
/** Axis labels: "750", "1k", "2.5k", "10k". */
const compact = (n: number) => (Math.abs(n) >= 1000 ? `${Math.round(n / 100) / 10}k`.replace(/\.0k$/, "k") : String(Math.round(n * 10) / 10));
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / (xs.length || 1);

export function safeMeta(s: Submission): Record<string, unknown> {
  try {
    const m = JSON.parse(s.metadataJson || "{}");
    return m && typeof m === "object" ? (m as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}
const asNum = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** What the hero says about the scoring ("5 rounds · max 1,000"). */
const META: Partial<Record<GameSlug, string>> = {
  maptap: "5 rounds · max 1,000",
  geoguessr: "5 rounds · max 25,000",
  whenography: "5 photos · max 5,000",
  flagcognito: "Fewer taps score more · max 3,000",
  flagments: "Fewer peeks score more · max 1,000",
  catfishing: "10 questions · max 10",
  wordle: "6 guesses · fewer is better",
  flagle: "6 guesses · fewer is better",
  metrodle: "6 guesses · fewer is better",
  connections: "4 groups · fewer mistakes is better",
  strands: "Fewer hints is better",
  huedle: "Fewer moves is better",
  poople: "Fewer guesses is better",
  krillion: "Higher is better · no fixed max",
  noillirk: "Higher is better · no fixed max",
  wordishingrilliontapdle: "Higher is better · no fixed max",
  chainle: "Higher is better · 1,000 a round",
  geocrumble: "3 puzzles · max 3,000",
  paintswirl: "3 puzzles · max 300",
  langle: "Highest level, then fewest guesses",
};

/** Games with a fixed scale: where the worst and best possible averages sit. */
export interface Fixed {
  /** Scale value that means "nothing" (bar length 0). */
  worst: number;
  /** Scale value that means "perfect" (bar length 1). */
  best: number;
  /** "1,000" for the title; null on the guess games (they say "guesses"). */
  maxLabel: string | null;
  /** The plot (dots on an axis) is only drawn for games whose average is a score or a guess count. */
  plot: boolean;
  /** Plot title. */
  plotTitle: string;
  /** Unit after a value in sentences. */
  unit: string;
}

export function fixedOf(slug: GameSlug, subs: Submission[]): Fixed | null {
  const last = subs[subs.length - 1];
  const meta = last ? safeMeta(last) : {};
  const points = (max: number, plot = true): Fixed => ({ worst: 0, best: max, maxLabel: fmt(max), plot, plotTitle: `OUT OF ${fmt(max)}`, unit: "" });
  switch (slug) {
    case "maptap":
      return points(1000);
    case "geoguessr":
      return points(25000);
    case "whenography":
      return points(asNum(meta.outOf) ?? 5000);
    case "flagcognito":
      return points(asNum(meta.outOf) ?? 3000);
    case "flagments":
      return points(1000);
    case "chainle":
      return points(asNum(meta.max) ?? (asNum(meta.rounds) ?? 5) * 1000);
    case "geocrumble":
      return points(asNum(meta.max) ?? 3000);
    case "paintswirl":
      return points(asNum(meta.max) ?? 300);
    case "catfishing":
      return { worst: 0, best: 10, maxLabel: "10", plot: true, plotTitle: "OUT OF 10", unit: "" };
    case "wordle":
    case "flagle":
    case "metrodle":
      return { worst: 7, best: 1, maxLabel: null, plot: true, plotTitle: "OUT OF 6 GUESSES", unit: "guesses" };
    case "connections":
      return { worst: 4, best: 0, maxLabel: null, plot: false, plotTitle: "", unit: "mistakes" };
    case "strands":
      return { worst: 4, best: 0, maxLabel: null, plot: false, plotTitle: "", unit: "hints" };
    default:
      return null;
  }
}

/** The number a result counts as in averages (a failed Connections is the worst 4; a failed guess game is already 7). */
export function valueOf(s: Submission): number {
  if (s.gameSlug === "connections") {
    const m = asNum(safeMeta(s).mistakes);
    return s.failed ? 4 : m ?? s.primaryValue;
  }
  return s.primaryValue;
}

function niceStep(range: number): number {
  const raw = range / 10;
  const base = Math.pow(10, Math.floor(Math.log10(raw)));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * base >= raw) return m * base;
  return base * 10;
}

const clamp01 = (n: number) => Math.max(0, Math.min(1, n));

/**
 * Orders results of different days (records, personal bests). Poople has a par that changes daily, so it compares
 * strokes relative to par (the stored secondary value, higher is better) instead of raw guesses.
 */
function compareAcross(a: Submission, b: Submission): number {
  if (a.gameSlug === "poople" && a.failed === b.failed && a.secondaryValue != null && b.secondaryValue != null) return b.secondaryValue - a.secondaryValue;
  return compareGameSubmissions(a, b);
}

interface PlayerAvg {
  player: Player;
  n: number;
  avg: number;
}

function labelOfAvg(slug: GameSlug, v: number): string {
  const lower = gameOf(slug).rankingDirection === "lower";
  if (lower) return fmt1(v);
  return v >= 100 || Number.isInteger(v) ? fmt(v) : fmt1(v);
}

/** Today's standing for every active game (or the route's, when it already has them). */
function todayStandings(ctx: R2Context): DailyGameStanding[] {
  if (ctx.todayGames) return ctx.todayGames;
  const day = ctx.submissions.filter((s) => s.leagueDate === ctx.todayDate);
  return calculateAllDailyStandings(ctx.todayDate, ctx.todayDate, day, ctx.players, ctx.todayDate, ctx.activeGames);
}

function buildRail(ctx: R2Context, subs: Submission[]): R2GamePage["rail"] {
  const today = ctx.todayDate;
  const standings = new Map(todayStandings(ctx).map((g) => [g.gameSlug, g]));
  const since = addDays(today, -(GAME_WINDOW - 1));
  const recent = new Map<GameSlug, number>();
  const ever = new Map<GameSlug, number>();
  for (const s of subs) {
    ever.set(s.gameSlug, (ever.get(s.gameSlug) ?? 0) + 1);
    if (s.leagueDate >= since) recent.set(s.gameSlug, (recent.get(s.gameSlug) ?? 0) + 1);
  }
  const item = (slug: GameSlug, active: boolean): R2GameRailItem => {
    const g = gameOf(slug);
    const st = standings.get(slug);
    const mine = ctx.meId ? st?.rankings.find((r) => r.playerId === ctx.meId) : undefined;
    const counts = !!st && st.status === "Qualified";
    let sub = "";
    if (active) {
      const you = ctx.meId ? ` · you ${mine ? ordinalLower(mine.placement) : "–"}` : "";
      if (counts) sub = `counts${you}`;
      else if (!(ever.get(slug) ?? 0)) sub = "no results yet";
      else if (st && st.submissionCount === 0) sub = "quiet today";
      else sub = mine ? `pending · you ${ordinalLower(mine.placement)}` : "pending";
    }
    return { slug, name: g.name, short: g.shortName, sub, counts };
  };
  const active = ACTIVE_GAME_SLUGS.filter((s) => ctx.activeGames.includes(s))
    .sort((a, b) => (recent.get(b) ?? 0) - (recent.get(a) ?? 0) || ACTIVE_GAME_SLUGS.indexOf(a) - ACTIVE_GAME_SLUGS.indexOf(b))
    .map((s) => item(s, true));
  const off = ACTIVE_GAME_SLUGS.filter((s) => !ctx.activeGames.includes(s)).map((s) => item(s, false));
  return { active, off };
}

const EMPTY_HERO: R2GameHero = { sentence: "", status: { tone: "quiet", label: "" }, meta: "", ring: null };

function winsOf(standings: DailyGameStanding[]): Map<string, number> {
  const wins = new Map<string, number>();
  for (const st of standings) for (const r of st.rankings) if (r.placement === 1) wins.set(r.playerId, (wins.get(r.playerId) ?? 0) + 1);
  return wins;
}

/** "Alex has won 4 of the last 6." (finished counted days only; null below 3 counted days). Ties name two players at most. */
function winsSentence(finished: DailyGameStanding[], name: (id: string) => string): string | null {
  if (finished.length < 3) return null;
  const k = Math.min(6, finished.length);
  const wins = [...winsOf(finished.slice(-k)).entries()].sort((a, b) => b[1] - a[1] || name(a[0]).localeCompare(name(b[0])));
  if (!wins.length) return null;
  const top = wins[0][1];
  if (top < 2) return `Nobody has won more than once in the last ${k}.`;
  const tops = wins.filter((w) => w[1] === top).map((w) => name(w[0]));
  if (tops.length === 1) return `${tops[0]} has won ${top} of the last ${k}.`;
  if (tops.length === 2) return `${nameList(tops)} have each won ${top} of the last ${k}.`;
  return `${tieNames(tops).text} have each won ${top} of the last ${k}, no clear leader.`;
}

/** What the hero says when there are too few counted days for a streak sentence: the latest counted day, or who leads today. */
function latestSentence(finished: DailyGameStanding[], todayStanding: DailyGameStanding | undefined, name: (id: string) => string): string {
  const lastDay = finished[finished.length - 1];
  const firsts = lastDay?.rankings.filter((r) => r.placement === 1).map((r) => name(r.playerId)) ?? [];
  if (lastDay && firsts.length) {
    const t = tieNames(firsts);
    return `${t.text} ${t.plural ? "shared" : "won"} the last counted day, ${shortDate(lastDay.leagueDate)}.`;
  }
  const leading = todayStanding?.rankings.filter((r) => r.placement === 1).map((r) => name(r.playerId)) ?? [];
  if (leading.length) {
    const t = tieNames(leading);
    return `${t.text} ${t.plural ? "lead" : "leads"} today.`;
  }
  return "Not enough counted days yet.";
}

function winRing(finished: DailyGameStanding[], byId: Map<string, Player>): R2GameHero["ring"] {
  if (finished.length < GAME_MIN_DAYS) return null;
  const wins = [...winsOf(finished).entries()].sort((a, b) => b[1] - a[1] || (byId.get(a[0])?.name ?? "").localeCompare(byId.get(b[0])?.name ?? ""));
  const total = wins.reduce((a, w) => a + w[1], 0);
  if (!total) return null;
  const shown = wins.slice(0, 4);
  const rest = wins.slice(4).reduce((a, w) => a + w[1], 0);
  const segments = shown.map(([id, v]) => ({ label: byId.get(id)?.name ?? "", value: v, color: byId.get(id)?.color ?? "#E3CDBE" }));
  if (rest) segments.push({ label: "Others", value: rest, color: "rgba(18,18,18,0.35)" });
  const tops = wins.filter((w) => w[1] === wins[0][1]);
  return {
    segments,
    centre: `${Math.round((wins[0][1] / total) * 100)}%`,
    caption: tops.length === 1 ? `${byId.get(wins[0][0])?.name ?? ""}'s wins` : tops.length === 2 ? tops.map((t) => byId.get(t[0])?.name ?? "").join(" & ") : "Joint lead",
    span: `Last ${GAME_WINDOW} days`,
  };
}

/** `?view=game&game=<slug>`: one game's page. */
export function buildGame(ctx: R2Context): R2GamePage {
  const today = ctx.todayDate;
  const byId = new Map(ctx.players.map((p) => [p.id, p]));
  const subs = ctx.submissions.filter((s) => byId.has(s.playerId) && s.leagueDate <= today);
  const rail = buildRail(ctx, subs);
  const slug = ctx.gameSlug as GameSlug | undefined;
  const game = slug && slug !== "custom" ? GAMES[slug] : undefined;
  const blank = {
    today: null,
    average: null,
    outOfMax: null,
    rounds: null,
    history: null,
    records: null,
    special: null,
    banner: null,
    lowText: null,
  };
  if (!slug || !game) {
    return { slug: slug ?? "", name: "", short: "", color: "#E3CDBE", state: "unknown", rail, hero: EMPTY_HERO, ...blank };
  }

  const active = ctx.activeGames.includes(slug);
  const mine = subs.filter((s) => s.gameSlug === slug).sort((a, b) => a.leagueDate.localeCompare(b.leagueDate) || a.submittedAt.localeCompare(b.submittedAt));
  const lastDate = mine.length ? mine[mine.length - 1].leagueDate : today;
  // A game the room no longer tracks looks back from its last result.
  const end = active ? today : lastDate;
  const start = addDays(end, -(GAME_WINDOW - 1));
  const win = mine.filter((s) => s.leagueDate >= start && s.leagueDate <= end);
  const dates = [...new Set(win.map((s) => s.leagueDate))].sort();
  const page = { slug, name: game.name, short: game.shortName, color: panelColorOf(slug) };
  const lower = game.rankingDirection === "lower";
  const nameOf = (id: string) => byId.get(id)?.name ?? "";
  const ref = (id: string): R2PlayerRef => refOf(byId.get(id)!);

  // One standing per day with results (and today, so "counts today" has a number).
  const dayAll = new Map<string, Submission[]>();
  for (const s of subs) if (s.leagueDate >= start && s.leagueDate <= end) (dayAll.get(s.leagueDate) ?? dayAll.set(s.leagueDate, []).get(s.leagueDate)!).push(s);
  const standingOn = new Map<string, DailyGameStanding>();
  for (const d of new Set([...dates, ...(active ? [today] : [])])) {
    const ofDay = (dayAll.get(d) ?? []).filter((s) => s.gameSlug === slug);
    standingOn.set(d, calculateDailyGameStanding(slug, d, ofDay, ctx.players, today, dayAll.get(d) ?? []));
  }
  const todayStanding = active ? standingOn.get(today) : undefined;
  // Counted, finished days (what "won" is about).
  const finished = [...standingOn.values()].filter((st) => st.status === "Qualified" && (st.leagueDate < today || !active)).sort((a, b) => a.leagueDate.localeCompare(b.leagueDate));

  // ---- hero
  const meta = META[slug] ?? (lower ? "Lower is better · no fixed max" : "Higher is better · no fixed max");
  let status: R2GameHero["status"];
  if (!active) status = { tone: "off", label: "NOT TRACKED" };
  else if (todayStanding && todayStanding.submissionCount === 0) status = { tone: "quiet", label: "NO RESULTS TODAY" };
  else if (todayStanding?.status === "Qualified") status = { tone: "counts", label: `COUNTS TODAY · ${todayStanding.submissionCount}/${todayStanding.totalPlayers}` };
  else status = { tone: "pending", label: `PENDING · ${todayStanding?.submissionCount ?? 0}/${todayStanding?.requiredCount ?? 1} NEEDED` };

  const low = active && dates.length < GAME_MIN_DAYS;
  // An active game nobody has played for the whole window: its all-time records stay.
  const stale = low && win.length === 0 && mine.length > 0;
  const state: R2GamePage["state"] = !active ? "off" : low ? "low" : "ok";

  const lowText = stale
    ? `Not played in the last ${GAME_WINDOW} days. Past records stay.`
    : low
    ? `History, averages and the win share unlock after ${GAME_MIN_DAYS} days of results.`
    : null;
  let sentence: string;
  if (!active) sentence = "Not tracked in this room any more.";
  else if (stale) sentence = `Last played ${shortDate(lastDate)}.`;
  else if (low) sentence = win.length === 0 ? "Nobody has played it yet." : win.length === 1 ? "Played once. Waiting for more games." : `Played ${plural(win.length, "time")}. Waiting for more days.`;
  else sentence = winsSentence(finished, nameOf) ?? latestSentence(finished, todayStanding, nameOf);
  const hero: R2GameHero = {
    sentence,
    status,
    meta: active ? meta : "Past results stay. New posts are skipped.",
    ring: state === "ok" ? winRing(finished, byId) : null,
  };
  const banner = active ? null : { title: `This room doesn't track ${game.name}`, sub: "Not tracked any more · past results stay" };

  // ---- today
  let todayBlock: R2GameToday | null = null;
  if (todayStanding && todayStanding.rankings.length) {
    const rk = todayStanding.rankings;
    const best = rk[0];
    const panels = rk.slice(0, 3).map((r) => {
      const sc = scoreFor(r, best);
      return { player: ref(r.playerId), you: r.playerId === ctx.meId, score: sc.score, unit: sc.unit, place: `${ordinalLower(r.placement)} today` };
    });
    const also = rk.slice(3).map((r) => r.playerName);
    const still = todayStanding.missingPlayers.map((p) => p.name);
    const list = (xs: string[]) => peopleList(xs);
    const note = [also.length ? `${list(also)} posted too` : "", still.length ? `${list(still)} still to play` : ""].filter(Boolean).join(" · ");
    todayBlock = { panels, note };
  }

  // ---- per player averages (window)
  const fixed = fixedOf(slug, win);
  const perPlayer = new Map<string, Submission[]>();
  for (const s of win) (perPlayer.get(s.playerId) ?? perPlayer.set(s.playerId, []).get(s.playerId)!).push(s);
  const avgs: PlayerAvg[] = [...perPlayer.entries()]
    .filter(([, l]) => l.length >= GAME_MIN_RESULTS)
    .map(([id, l]) => ({ player: byId.get(id)!, n: l.length, avg: mean(l.map(valueOf)) }))
    .sort((a, b) => (lower ? a.avg - b.avg : b.avg - a.avg) || a.player.name.localeCompare(b.player.name));

  let average: R2GameAverage | null = null;
  if (state === "ok" && avgs.length >= 2) {
    const bestAvg = avgs[0].avg;
    // a best average of 0 is real (no hints at all): it is a full bar, and nothing divides by it
    const fillOf = (v: number) =>
      fixed && fixed.worst !== fixed.best ? clamp01((fixed.worst - v) / (fixed.worst - fixed.best)) : lower ? (v <= 0 ? 1 : clamp01(bestAvg / v)) : bestAvg > 0 ? clamp01(v / bestAvg) : 1;
    let shown = avgs.slice(0, 8);
    const meRow = avgs.find((a) => a.player.id === ctx.meId);
    if (meRow && !shown.includes(meRow)) shown = [...shown.slice(0, 7), meRow];
    const unit = fixed?.unit || game.unit;
    const caption = fixed
      ? lower
        ? `Over the last ${GAME_WINDOW} days, average ${unit}. Fewer is better.`
        : `Over the last ${GAME_WINDOW} days, out of ${fixed.maxLabel}.`
      : lower
      ? `Over the last ${GAME_WINDOW} days, average ${unit}. Fewer is better; bars compare with the best.`
      : `Over the last ${GAME_WINDOW} days. Bars compare with the best average.`;
    average = {
      maxLabel: fixed?.maxLabel ?? null,
      caption,
      rows: shown.map((a) => ({ player: refOf(a.player), you: a.player.id === ctx.meId, label: labelOfAvg(slug, a.avg), fill: fillOf(a.avg) })),
    };
  }

  // ---- out of max (dots on a fixed axis + the group average)
  let outOfMax: R2GameOutOfMax | null = null;
  if (state === "ok" && fixed?.plot && avgs.length >= 3) {
    const group = mean(win.map(valueOf));
    const vals = [...avgs.map((a) => a.avg), group];
    const lo = Math.min(...vals);
    const hi = Math.max(...vals);
    const range = Math.abs(fixed.best - fixed.worst);
    let from: number;
    let to: number;
    let tickStep: number;
    if (!lower) {
      const step = niceStep(range);
      from = Math.max(0, Math.floor((lo - range * 0.08) / step) * step);
      to = fixed.best;
      tickStep = step * Math.max(1, Math.ceil(((to - from) / step + 1) / 6));
    } else {
      to = fixed.best;
      from = Math.min(fixed.worst - 1, Math.max(Math.ceil(hi + 0.3), to + 2));
      tickStep = 1;
    }
    const pct = (v: number) => (to === from ? 1 : clamp01((v - from) / (to - from)));
    const ticks: R2GameOutOfMax["ticks"] = [];
    const dir = to >= from ? 1 : -1;
    for (let v = from; dir * (v - to) <= 1e-9; v += dir * tickStep) ticks.push({ value: v, label: compact(v), pct: pct(v) });
    if (ticks[ticks.length - 1]?.value !== to) ticks.push({ value: to, label: compact(to), pct: 1 });
    const top = avgs[0];
    const share = Math.round((lower ? (fixed.worst - group) / Math.max(1, fixed.worst - 1) : fixed.best > 0 ? group / fixed.best : 0) * 100);
    const groupLabel = labelOfAvg(slug, group);
    const groupText = lower ? `${groupLabel} guesses` : `${groupLabel}${fixed.maxLabel ? ` (${share}% of the max)` : ""}`;
    outOfMax = {
      title: fixed.plotTitle,
      sentence: lower
        ? `${top.player.name} is closest to perfect at ${fmt1(top.avg)} guesses; the group averages ${groupText}.`
        : `${top.player.name} averages highest at ${labelOfAvg(slug, top.avg)}; the group sits at ${groupText}.`,
      ticks,
      dots: avgs.map((a) => ({ player: refOf(a.player), you: a.player.id === ctx.meId, label: labelOfAvg(slug, a.avg), pct: pct(a.avg) })),
      group: { label: groupLabel, pct: pct(group) },
    };
  }

  // ---- by round
  const rounds = state === "ok" ? roundsBlock(slug, win) : null;

  // ---- last 14 days
  const history = state === "off" || state === "ok" ? historyBlock(ctx, end, standingOn, byId, active) : null;

  // ---- special (first: a personal-best ladder already shows the best mark, so the records skip it)
  const special = state === "ok" ? specialBlock(ctx, slug, win, mine, byId) : null;

  // ---- records
  const records = state === "low" && !stale ? null : recordsBlock(slug, mine, ref, today, special?.kind === "ladder");

  return {
    ...page,
    state,
    rail,
    hero,
    banner,
    lowText,
    today: state === "off" ? null : todayBlock,
    average,
    outOfMax,
    rounds,
    history,
    records,
    special,
  };
}

// ---------------------------------------------------------------------------------------------------------------------

function roundsBlock(slug: GameSlug, win: Submission[]): R2GameRounds | null {
  if (slug === "maptap") {
    const rs = win.map(mapTapRounds).filter((r): r is number[] => !!r);
    if (rs.length < 5) return null;
    const avgOf = (idx: number[]) => mean(rs.flatMap((r) => idx.map((i) => r[i])));
    const row = (label: string, v: number) => ({ label, display: String(Math.round(v)), fill: clamp01(v / 100) });
    return { title: "BY ROUND", caption: "Average round score, out of 100.", rows: [row("Easy r1–2", avgOf([0, 1])), row("Medium r3–4", avgOf([2, 3])), row("Hard r5", avgOf([4]))] };
  }
  if (slug === "geoguessr") {
    const rs = win.map(geoguessrRounds).filter((r): r is number[] => !!r);
    if (rs.length < 5) return null;
    return {
      title: "BY ROUND",
      caption: "Average points per round, out of 5,000.",
      rows: [0, 1, 2, 3, 4].map((i) => {
        const v = mean(rs.map((r) => r[i]));
        return { label: `R${i + 1}`, display: fmt(v), fill: clamp01(v / 5000) };
      }),
    };
  }
  if (slug === "whenography") {
    const rs = win.map(whenographyYears).filter((r): r is number[] => !!r);
    if (rs.length < 5) return null;
    const avgs = [0, 1, 2, 3, 4].map((i) => mean(rs.map((r) => r[i])));
    const max = Math.max(1, ...avgs);
    return {
      title: "BY ROUND",
      caption: "Average years off per photo. A longer bar is closer.",
      rows: avgs.map((v, i) => ({ label: `R${i + 1}`, display: `${Math.round(v)} yrs`, fill: clamp01(1 - v / (max + 1)) })),
    };
  }
  return newGamesRounds(slug, win);
}

function historyBlock(ctx: R2Context, end: string, standingOn: Map<string, DailyGameStanding>, byId: Map<string, Player>, active: boolean): R2GameHistory | null {
  const days = listDatesInRange(addDays(end, -(GAME_HISTORY_DAYS - 1)), end);
  const places = new Map<string, Map<string, number>>();
  const withResults: string[] = [];
  for (const d of days) {
    const st = standingOn.get(d);
    if (!st || !st.rankings.length) continue;
    withResults.push(d);
    places.set(d, new Map(st.rankings.map((r) => [r.playerId, r.placement])));
  }
  if (withResults.length < 3) return null;
  const ids = new Set<string>();
  for (const m of places.values()) for (const id of m.keys()) ids.add(id);
  // Only days that counted (Qualified) say anything about who won or placed.
  const counted = days.map((d) => standingOn.get(d)?.status === "Qualified" && !!standingOn.get(d)?.rankings.length);
  const finishedDays = withResults.filter((d) => (d < ctx.todayDate || !active) && standingOn.get(d)?.status === "Qualified");
  const crowd = new Set(finishedDays.flatMap((d) => [...(places.get(d)?.keys() ?? [])])).size;
  // With three or fewer players "top 2" is almost always true, so the measure is wins.
  const cut = crowd >= 4 ? 2 : 1;
  const stats = [...ids].map((id) => {
    const mine = finishedDays.map((d) => places.get(d)?.get(id) ?? null);
    return { id, hits: mine.filter((p) => p !== null && p <= cut).length, played: mine.filter((p) => p !== null).length };
  });
  stats.sort((a, b) => b.hits - a.hits || b.played - a.played || (byId.get(a.id)?.name ?? "").localeCompare(byId.get(b.id)?.name ?? ""));
  const topHits = stats[0]?.hits ?? 0;
  const subjects = stats.filter((s) => s.hits === topHits);
  let sentence = "";
  if (topHits >= 2 && finishedDays.length >= 3) {
    const who = tieNames(subjects.map((s) => byId.get(s.id)?.name ?? ""));
    const phrase = cut === 1 ? `won ${topHits}` : `finished top 2 on ${topHits}`;
    sentence = `${who.text} ${who.plural ? "each " : ""}${phrase} of ${finishedDays.length} counted days.`;
  } else if (finishedDays.length >= 1) {
    const last = finishedDays[finishedDays.length - 1];
    const firsts = [...(places.get(last) ?? [])].filter(([, p]) => p === 1).map(([id]) => byId.get(id)?.name ?? "");
    const who = tieNames(firsts);
    if (firsts.length) sentence = `${who.text} ${who.plural ? "shared" : "won"} the last counted day, ${shortDate(last)}.`;
  }
  let order = stats;
  const CAP = 8;
  let shown = order.slice(0, CAP);
  const meStat = order.find((s) => s.id === ctx.meId);
  if (meStat && !shown.includes(meStat)) shown = [...shown.slice(0, CAP - 1), meStat];
  order = shown;
  return {
    sentence,
    days,
    counted,
    rows: order.map((s) => ({
      player: refOf(byId.get(s.id)!),
      you: s.id === ctx.meId,
      places: days.map((d) => places.get(d)?.get(s.id) ?? null),
      tied: days.map((d) => {
        const p = places.get(d)?.get(s.id);
        return p != null && [...(places.get(d)?.values() ?? [])].filter((x) => x === p).length > 1;
      }),
    })),
    more: Math.max(0, stats.length - order.length),
  };
}

function recordsBlock(slug: GameSlug, mine: Submission[], ref: (id: string) => R2PlayerRef, today: string, ladder = false): R2GameRecord[] | null {
  if (!mine.length) return null;
  const out: R2GameRecord[] = [];
  const monday = mondayOf(today);
  const fresh = (date: string, before: number) => date >= monday && before >= 5;

  if (slug !== "connections" && slug !== "strands") {
    let best: Submission | null = null;
    let index = 0;
    for (const [i, s] of mine.entries()) {
      if (!best || compareAcross(s, best) < 0) {
        best = s;
        index = i;
      }
    }
    if (best && !best.failed) {
      // everyone else who reached the same mark, once each. A mark many share ("1/6" in Wordle) says nothing: leave it out.
      const others = new Set(mine.filter((s) => s !== best && !s.failed && s.playerId !== best!.playerId && compareAcross(s, best!) === 0).map((s) => s.playerId));
      const isFresh = fresh(best.leagueDate, index);
      // the ladder under the page already shows the best mark; the record stays only when it is new this week
      if (others.size < 3 && (!ladder || isFresh)) {
        const sc = scoreFor(best, best);
        out.push({
          label: "Best ever",
          value: `${sc.score}${sc.unit ? ` ${sc.unit}` : ""}`,
          who: ref(best.playerId),
          date: shortDate(best.leagueDate),
          extra: others.size ? `+${others.size} more` : null,
          fresh: isFresh,
        });
      }
    }
  } else {
    // Perfect runs: consecutive days with no mistakes (Connections) or no hints (Strands).
    const perfect = (s: Submission) => (slug === "connections" ? !s.failed && valueOf(s) === 0 : !s.failed && (asNum(safeMeta(s).hints) ?? s.primaryValue) === 0);
    const days = new Map<string, Set<string>>();
    for (const s of mine) if (perfect(s)) (days.get(s.playerId) ?? days.set(s.playerId, new Set()).get(s.playerId)!).add(s.leagueDate);
    let bestRun: { id: string; n: number; end: string } | null = null;
    for (const [id, set] of days) {
      let run = 0;
      let prev = "";
      for (const d of [...set].sort()) {
        run = prev && addDays(prev, 1) === d ? run + 1 : 1;
        prev = d;
        if (!bestRun || run > bestRun.n) bestRun = { id, n: run, end: d };
      }
    }
    if (bestRun && bestRun.n >= 3) {
      out.push({
        label: slug === "connections" ? "Longest perfect run" : "Longest hint-free run",
        value: `${bestRun.n} days`,
        who: ref(bestRun.id),
        date: `to ${shortDate(bestRun.end)}`,
        extra: null,
        fresh: false,
      });
    }
  }

  const roundOf = (s: Submission): number[] | null => (slug === "maptap" ? mapTapRounds(s) : slug === "geoguessr" ? geoguessrRounds(s) : null);
  if (slug === "maptap" || slug === "geoguessr") {
    let best: { v: number; s: Submission } | null = null;
    let tied = 0;
    for (const s of mine) {
      for (const v of roundOf(s) ?? []) {
        if (!best || v > best.v) {
          best = { v, s };
          tied = 0;
        } else if (v === best.v) tied++;
      }
    }
    if (best && best.v > 0 && tied < 3) out.push({ label: "Best round", value: fmt(best.v), who: ref(best.s.playerId), date: shortDate(best.s.leagueDate), extra: tied ? `+${tied} more` : null, fresh: false });
  }
  out.push(...newGamesRecords(slug, mine, ref));
  return out.length ? out : null;
}

const CONN: Record<string, "yellow" | "green" | "blue" | "purple"> = { "🟨": "yellow", "🟩": "green", "🟦": "blue", "🟪": "purple" };
export function connectionsSolved(raw: string): Array<"yellow" | "green" | "blue" | "purple"> {
  return raw
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => /^[🟨🟩🟦🟪]{4}$/u.test(l))
    .map((l) => Array.from(l))
    .filter((cells) => cells.every((c) => c === cells[0]))
    .map((cells) => CONN[cells[0]]);
}


// ---- the four r2-only games (Chainle, Geocrumble, PaintSwirl, Langle)

/** A Geocrumble puzzle solved with this many crumbs or fewer counts as "few". */
export const FEW_CRUMBS = 3;

/** Points per PaintSwirl puzzle, in order (up to three). */
export function paintSwirlTries(s: Submission): number[] {
  const t = safeMeta(s).tries;
  return Array.isArray(t) ? (t as unknown[]).map((x) => asNum(x)).filter((x): x is number => x !== null).slice(0, 3) : [];
}

/** Crumbs used per Geocrumble puzzle, in order (up to three). */
export function geocrumbleCrumbs(s: Submission): number[] {
  const t = safeMeta(s).pieces;
  return Array.isArray(t) ? (t as unknown[]).map((x) => asNum(x)).filter((x): x is number => x !== null && x > 0).slice(0, 3) : [];
}

export interface LangleLevel {
  level: number;
  guesses: number;
  solved: boolean;
}

/** Every level a Langle result played. A level is solved unless it ended in X (guesses 7). */
export function langleLevels(s: Submission): LangleLevel[] {
  const t = safeMeta(s).levels;
  if (!Array.isArray(t)) return [];
  const out: LangleLevel[] = [];
  for (const l of t as Array<{ level?: unknown; guesses?: unknown; failed?: unknown }>) {
    const level = asNum(l?.level);
    if (level === null) continue;
    const guesses = asNum(l.guesses) ?? 7;
    out.push({ level, guesses, solved: l.failed !== true && guesses <= 6 });
  }
  return out;
}

/** The hardest solved level of a result (highest level, then fewest guesses). */
function hardestSolved(s: Submission): LangleLevel | null {
  let best: LangleLevel | null = null;
  for (const l of langleLevels(s)) if (l.solved && (!best || l.level > best.level || (l.level === best.level && l.guesses < best.guesses))) best = l;
  return best;
}

export function chainleBeat(s: Submission): number | null {
  const b = asNum(safeMeta(s).beatPercent);
  return b !== null && b >= 0 ? b : s.secondaryValue;
}

function newGamesRounds(slug: GameSlug, win: Submission[]): R2GameRounds | null {
  if (slug === "paintswirl") {
    const rs = win.map(paintSwirlTries).filter((r) => r.length >= 3);
    if (rs.length < 5) return null;
    const avgs = [0, 1, 2].map((i) => mean(rs.map((r) => r[i])));
    const weakest = avgs.reduce((w, v, i, a) => (v < a[w] ? i : w), 0);
    return {
      title: "BY PUZZLE",
      caption: `Average score per puzzle, out of 100. Puzzle ${weakest + 1} is the weakest.`,
      rows: avgs.map((v, i) => ({ label: `P${i + 1}`, display: String(Math.round(v)), fill: clamp01(v / 100) })),
    };
  }
  if (slug === "geocrumble") {
    const rs = win.map(geocrumbleCrumbs).filter((r) => r.length >= 3);
    if (rs.length < 5) return null;
    const avgs = [0, 1, 2].map((i) => mean(rs.map((r) => r[i])));
    const scale = Math.max(2, ...rs.flat());
    return {
      title: "BY PUZZLE",
      caption: "Average crumbs per puzzle. A longer bar is fewer crumbs.",
      rows: avgs.map((v, i) => ({ label: `P${i + 1}`, display: `${fmt1(v)} crumbs`, fill: clamp01(1 - (v - 1) / scale) })),
    };
  }
  if (slug === "langle") {
    const counts = new Map<number, number>();
    let played = 0;
    for (const s of win) {
      const ls = langleLevels(s);
      if (ls.length) played++;
      for (const l of ls) counts.set(l.level, (counts.get(l.level) ?? 0) + 1);
    }
    if (played < 5) return null;
    const levels = [...counts.keys()].sort((a, b) => a - b).slice(0, 8);
    const top = Math.max(...levels.map((l) => counts.get(l)!));
    return {
      title: "LEVELS PLAYED",
      caption: "How often each level was played.",
      rows: levels.map((l) => ({ label: `Level ${l}`, display: String(counts.get(l)), fill: clamp01(counts.get(l)! / top) })),
    };
  }
  return null;
}

function newGamesSpecial(ctx: R2Context, slug: GameSlug, win: Submission[], byId: Map<string, Player>): R2GameSpecial | null {
  const you = (id: string) => id === ctx.meId;
  const perPlayer = <T,>(pick: (s: Submission) => T | null): Array<{ player: Player; items: T[] }> => {
    const m = new Map<string, T[]>();
    for (const s of win) {
      const v = pick(s);
      if (v !== null) (m.get(s.playerId) ?? m.set(s.playerId, []).get(s.playerId)!).push(v);
    }
    return [...m.entries()].filter(([id, items]) => byId.has(id) && items.length >= GAME_MIN_RESULTS).map(([id, items]) => ({ player: byId.get(id)!, items }));
  };
  if (slug === "paintswirl") {
    const rows = perPlayer((s) => (paintSwirlTries(s).length >= 3 ? paintSwirlTries(s) : null)).map(({ player, items }) => {
      const avgs = [0, 1, 2].map((i) => mean(items.map((r) => r[i])));
      return { player, avgs, total: avgs.reduce((a, b) => a + b, 0) };
    });
    if (!rows.length) return null;
    rows.sort((a, b) => b.total - a.total || a.player.name.localeCompare(b.player.name));
    const all = [0, 1, 2].map((i) => mean(win.map(paintSwirlTries).filter((r) => r.length >= 3).map((r) => r[i])));
    const weakest = all.reduce((w, v, i, a) => (v < a[w] ? i : w), 0);
    return {
      kind: "players",
      title: "PER PLAYER",
      sentence: `${rows[0].player.name} averages ${Math.round(rows[0].total)} out of 300; puzzle ${weakest + 1} is the group's weakest.`,
      rows: rows.slice(0, 6).map((r) => ({ player: refOf(r.player), you: you(r.player.id), value: String(Math.round(r.total)), detail: r.avgs.map((v, i) => `P${i + 1} ${Math.round(v)}`).join(" · ") })),
    };
  }
  if (slug === "geocrumble") {
    const all = win.flatMap(geocrumbleCrumbs);
    if (all.length < 15) return null;
    const bins = [1, 2, 3, 4, 5].map((n) => ({ label: n === 5 ? "5+" : String(n), count: all.filter((c) => (n === 5 ? c >= 5 : c === n)).length }));
    const p = bins.reduce((bi, b, i, a) => (b.count > a[bi].count ? i : bi), 0);
    const few = Math.round((all.filter((c) => c <= FEW_CRUMBS).length / all.length) * 100);
    return {
      kind: "distribution",
      title: "CRUMBS PER PUZZLE",
      sentence: `${few}% of puzzles are solved with ${FEW_CRUMBS} crumbs or fewer.`,
      bins: bins.map((b, i) => ({ ...b, highlight: i === p && b.count > 0 })),
    };
  }
  if (slug === "langle") {
    const rows = perPlayer((s) => hardestSolved(s)).map(({ player, items }) => {
      const top = items.reduce((a, b) => (b.level > a.level || (b.level === a.level && b.guesses < a.guesses) ? b : a));
      return { player, top };
    });
    if (!rows.length) return null;
    rows.sort((a, b) => b.top.level - a.top.level || a.top.guesses - b.top.guesses || a.player.name.localeCompare(b.player.name));
    const lead = rows[0];
    return {
      kind: "players",
      title: "HARDEST LEVEL SOLVED",
      sentence: `${lead.player.name} has solved the hardest level, level ${lead.top.level}.`,
      rows: rows.slice(0, 6).map((r) => ({ player: refOf(r.player), you: you(r.player.id), value: `L${r.top.level}`, detail: `in ${r.top.guesses} ${r.top.guesses === 1 ? "guess" : "guesses"}` })),
    };
  }
  if (slug === "chainle") {
    const rows = perPlayer((s) => chainleBeat(s)).map(({ player, items }) => ({ player, avg: mean(items), best: Math.max(...items) }));
    if (!rows.length) return null;
    rows.sort((a, b) => b.avg - a.avg || a.player.name.localeCompare(b.player.name));
    const top = rows.reduce((a, b) => (b.best > a.best ? b : a));
    return {
      kind: "players",
      title: "BEAT PERCENT",
      sentence: `${rows[0].player.name} beats ${Math.round(rows[0].avg)}% of players on average; the best single result beat ${top.best}%${rows.length > 1 ? ` (${top.player.name})` : ""}.`,
      rows: rows.slice(0, 6).map((r) => ({ player: refOf(r.player), you: you(r.player.id), value: `${Math.round(r.avg)}%`, detail: `best ${r.best}%` })),
    };
  }
  return null;
}

function newGamesRecords(slug: GameSlug, mine: Submission[], ref: (id: string) => R2PlayerRef): R2GameRecord[] {
  const pick = (better: (a: number, b: number) => boolean, vals: (s: Submission) => number[], label: string, show: (v: number) => string): R2GameRecord[] => {
    let best: { v: number; s: Submission } | null = null;
    let others = new Set<string>();
    for (const s of mine) {
      for (const v of vals(s)) {
        if (!(v > 0)) continue;
        if (!best || better(v, best.v)) {
          best = { v, s };
          others = new Set();
        } else if (v === best.v && s.playerId !== best.s.playerId) others.add(s.playerId);
      }
    }
    const tied = others.size;
    return best && tied < 3 ? [{ label, value: show(best.v), who: ref(best.s.playerId), date: shortDate(best.s.leagueDate), extra: tied ? `+${tied} more` : null, fresh: false }] : [];
  };
  if (slug === "paintswirl") return pick((a, b) => a > b, paintSwirlTries, "Best puzzle", (v) => `${v} / 100`);
  if (slug === "geocrumble") return pick((a, b) => a < b, geocrumbleCrumbs, "Fewest crumbs", (v) => `${v} ${v === 1 ? "crumb" : "crumbs"}`);
  if (slug === "langle") {
    return pick((a, b) => a > b, (s) => { const h = hardestSolved(s); return h ? [h.level] : []; }, "Hardest level solved", (v) => `Level ${v}`);
  }
  return [];
}

function specialBlock(ctx: R2Context, slug: GameSlug, win: Submission[], mine: Submission[], byId: Map<string, Player>): R2GameSpecial | null {
  const peak = <T extends { count: number }>(bins: T[]) => bins.reduce((bi, b, i, a) => (b.count > a[bi].count ? i : bi), 0);
  const withPeak = (bins: Array<{ label: string; count: number }>) => {
    const p = peak(bins);
    return bins.map((b, i) => ({ ...b, highlight: i === p && b.count > 0 }));
  };

  switch (slug) {
    case "wordle":
    case "flagle":
    case "metrodle": {
      if (win.length < 5) return null;
      const bins = [1, 2, 3, 4, 5, 6].map((n) => ({ label: String(n), count: win.filter((s) => !s.failed && s.primaryValue === n).length }));
      bins.push({ label: "X", count: win.filter((s) => s.failed).length });
      const p = peak(bins);
      const fails = bins[6].count;
      const sentence =
        p === 6
          ? "Most games end in a miss."
          : `Most solves take ${bins[p].label} ${bins[p].label === "1" ? "guess" : "guesses"}${fails ? `; ${Math.round((fails / win.length) * 100)}% are misses` : ""}.`;
      return { kind: "distribution", title: "GUESSES", sentence, bins: withPeak(bins) };
    }
    case "strands": {
      if (win.length < 5) return null;
      const hints = win.map((s) => Math.max(0, asNum(safeMeta(s).hints) ?? s.primaryValue));
      const bins = [0, 1, 2, 3].map((n) => ({ label: n === 3 ? "3+" : String(n), count: hints.filter((h) => (n === 3 ? h >= 3 : h === n)).length }));
      const zero = Math.round((bins[0].count / hints.length) * 100);
      return { kind: "distribution", title: "HINTS", sentence: zero ? `${zero}% of puzzles are solved with no hints.` : "Every puzzle took at least one hint.", bins: withPeak(bins) };
    }
    case "catfishing": {
      if (win.length < 5) return null;
      const max = 10;
      const bins = Array.from({ length: max + 1 }, (_, n) => ({ label: String(n), count: win.filter((s) => s.primaryValue === n).length }));
      const sorted = win.map((s) => s.primaryValue).sort((a, b) => a - b);
      const median = sorted[Math.floor(sorted.length / 2)];
      const tens = bins[max].count;
      return { kind: "distribution", title: "SCORE OUT OF 10", sentence: `The typical score is ${median}/10${tens ? `, with ${plural(tens, "perfect ten")}` : ""}.`, bins: withPeak(bins) };
    }
    case "connections": {
      if (win.length < 5) return null;
      const bins = [0, 1, 2, 3].map((n) => ({
        label: String(n),
        count: win.filter((s) => !s.failed && (asNum(safeMeta(s).mistakes) ?? s.primaryValue) === n).length,
      }));
      bins.push({ label: "X", count: win.filter((s) => s.failed).length });
      const seqs = win.map((s) => ({ s, seq: connectionsSolved(s.rawText) })).filter((x) => x.seq.length > 0);
      const pos: Record<string, number[]> = {};
      let purpleFirst = 0;
      const purpleBy = new Map<string, number>();
      for (const { s, seq } of seqs) {
        seq.forEach((c, i) => (pos[c] ??= []).push(i + 1));
        if (seq[0] === "purple") {
          purpleFirst++;
          purpleBy.set(s.playerId, (purpleBy.get(s.playerId) ?? 0) + 1);
        }
      }
      const order = (["yellow", "green", "blue", "purple"] as const)
        .filter((c) => seqs.length >= 5 && pos[c]?.length)
        .map((c) => ({ colour: c, avg: mean(pos[c]), label: fmt1(mean(pos[c])) }))
        .sort((a, b) => a.avg - b.avg)
        .map((o) => ({ colour: o.colour, avg: o.label }));
      const top = [...purpleBy.entries()].sort((a, b) => b[1] - a[1])[0];
      const pct = seqs.length ? Math.round((purpleFirst / seqs.length) * 100) : 0;
      // without enough solve orders the sentence comes from the mistakes themselves
      const p = peak(bins);
      const failPct = Math.round((bins[4].count / win.length) * 100);
      const peakText = p === 4 ? "Most games end in a miss" : p === 0 ? "Most solves have no mistakes" : `Most solves take ${bins[p].label} ${bins[p].label === "1" ? "mistake" : "mistakes"}`;
      const sentence = seqs.length >= 5
        ? purpleFirst === 0
          ? "Nobody starts with purple."
          : `Purple goes first in ${pct}% of solves${top && top[1] >= 2 ? `, most often for ${byId.get(top[0])?.name}` : ""}.`
        : `${peakText}${p !== 4 && failPct ? `; ${failPct}% fail` : ""}.`;
      return { kind: "connections", title: "MISTAKES", sentence, mistakes: withPeak(bins), order };
    }
    case "flagcognito":
    case "flagments":
    case "wordishingrilliontapdle":
    case "krillion":
    case "noillirk":
    case "huedle":
    case "poople": {
      const bestBy = new Map<string, Submission>();
      for (const s of mine) {
        if (s.failed) continue;
        const cur = bestBy.get(s.playerId);
        if (!cur || compareAcross(s, cur) < 0) bestBy.set(s.playerId, s);
      }
      const nm = (s: Submission) => byId.get(s.playerId)?.name ?? "";
      const all = [...bestBy.values()].filter((s) => byId.has(s.playerId)).sort((a, b) => compareAcross(a, b) || nm(a).localeCompare(nm(b)));
      if (all.length < 2) return null;
      const first = all[0];
      const tied = all.filter((s) => compareAcross(s, first) === 0);
      // a mark that four or more players share is nobody's: five identical rows say nothing
      if (tied.length > 3) return null;
      const ranked = all.slice(0, 5);
      const fmtRow = (s: Submission) => {
        const sc = scoreFor(s, s);
        return `${sc.score}${sc.unit ? ` ${sc.unit}` : ""}`;
      };
      const who = tieNames(tied.map(nm));
      return {
        kind: "ladder",
        title: "PERSONAL BESTS",
        sentence: who.plural ? `${who.text} share the best mark: ${fmtRow(first)}.` : `${who.text} holds the best mark: ${fmtRow(first)}.`,
        rows: ranked.map((s) => ({ player: refOf(byId.get(s.playerId)!), you: s.playerId === ctx.meId, value: fmtRow(s), date: shortDate(s.leagueDate) })),
      };
    }
    case "chainle":
    case "geocrumble":
    case "paintswirl":
    case "langle":
      return win.length >= 5 ? newGamesSpecial(ctx, slug, win, byId) : null;
    default:
      return null;
  }
}
