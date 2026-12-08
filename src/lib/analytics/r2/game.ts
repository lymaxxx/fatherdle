import { ACTIVE_GAME_SLUGS, GAMES, gameOf } from "@/lib/constants";
import type { DailyGameStanding, GameSlug, Player, Submission } from "@/lib/types";
import { calculateAllDailyStandings, calculateDailyGameStanding, compareGameSubmissions } from "../engine";
import { addDays, listDatesInRange, mondayOf } from "../dates";
import { panelColorOf } from "./colors";
import { nameList, ordinalLower, plural, refOf } from "./common";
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
const compact = (n: number) => (n >= 10000 ? `${Math.round(n / 100) / 10}k`.replace(/\.0k$/, "k") : String(Math.round(n * 10) / 10));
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
    case "catfishing":
      return { worst: 0, best: 10, maxLabel: "10", plot: true, plotTitle: "OUT OF 10", unit: "" };
    case "wordle":
    case "flagle":
    case "metrodle":
      return { worst: 7, best: 1, maxLabel: null, plot: true, plotTitle: "OUT OF 6 GUESSES", unit: "guesses" };
    case "connections":
      return { worst: 4, best: 0, maxLabel: null, plot: false, plotTitle: "", unit: "mistakes" };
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

/** "Alex has won 4 of the last 6." (finished days only; null below 3 counted days). */
function winsSentence(finished: DailyGameStanding[], name: (id: string) => string): string | null {
  if (finished.length < 3) return null;
  const k = Math.min(6, finished.length);
  const wins = [...winsOf(finished.slice(-k)).entries()].sort((a, b) => b[1] - a[1] || name(a[0]).localeCompare(name(b[0])));
  if (!wins.length) return null;
  const top = wins[0][1];
  if (top < 2) return `Nobody has won more than once in the last ${k}.`;
  const tops = wins.filter((w) => w[1] === top).map((w) => name(w[0]));
  return tops.length === 1 ? `${tops[0]} has won ${top} of the last ${k}.` : `${nameList(tops)} have each won ${top} of the last ${k}.`;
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
    caption: tops.length > 1 ? "Joint lead" : `${byId.get(wins[0][0])?.name ?? ""}'s wins`,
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
  const state: R2GamePage["state"] = !active ? "off" : low ? "low" : "ok";

  const lowText = low ? `History, averages and the win share unlock after ${GAME_MIN_DAYS} days of results.` : null;
  let sentence: string;
  if (!active) sentence = "Not tracked in this room any more.";
  else if (low) sentence = win.length === 0 ? "Nobody has played it yet." : win.length === 1 ? "Played once. Waiting for more games." : `Played ${plural(win.length, "time")}. Waiting for more days.`;
  else sentence = winsSentence(finished, nameOf) ?? `${plural(win.length, "result")} from ${plural(new Set(win.map((s) => s.playerId)).size, "player")} in the last ${GAME_WINDOW} days.`;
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
    const list = (xs: string[], cap: number) => (xs.length > cap ? `${xs.slice(0, cap - 1).join(", ")} and ${xs.length - (cap - 1)} more` : nameList(xs));
    const note = [also.length ? `${list(also, 3)} posted too` : "", still.length ? `${list(still, 3)} still to play` : ""].filter(Boolean).join(" · ");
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
    const fillOf = (v: number) => (fixed ? clamp01((fixed.worst - v) / (fixed.worst - fixed.best)) : clamp01(lower ? bestAvg / v : v / bestAvg));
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
    const pct = (v: number) => clamp01((v - from) / (to - from));
    const ticks: R2GameOutOfMax["ticks"] = [];
    const dir = to >= from ? 1 : -1;
    for (let v = from; dir * (v - to) <= 1e-9; v += dir * tickStep) ticks.push({ value: v, label: compact(v), pct: pct(v) });
    if (ticks[ticks.length - 1]?.value !== to) ticks.push({ value: to, label: compact(to), pct: 1 });
    const top = avgs[0];
    const share = Math.round((lower ? (fixed.worst - 1 - (group - 1)) / (fixed.worst - 1) : group / fixed.best) * 100);
    const groupText = lower ? `${fmt1(group)} guesses` : `${fmt(group)}${fixed.maxLabel ? ` (${share}% of the max)` : ""}`;
    outOfMax = {
      title: fixed.plotTitle,
      sentence: lower
        ? `${top.player.name} is closest to perfect at ${fmt1(top.avg)} guesses; the group averages ${groupText}.`
        : `${top.player.name} averages highest at ${labelOfAvg(slug, top.avg)}; the group sits at ${groupText}.`,
      ticks,
      dots: avgs.map((a) => ({ player: refOf(a.player), you: a.player.id === ctx.meId, label: labelOfAvg(slug, a.avg), pct: pct(a.avg) })),
      group: { label: lower ? fmt1(group) : fmt(group), pct: pct(group) },
    };
  }

  // ---- by round
  const rounds = state === "ok" ? roundsBlock(slug, win) : null;

  // ---- last 14 days
  const history = state === "off" || state === "ok" ? historyBlock(ctx, slug, end, standingOn, byId, active) : null;

  // ---- records
  const records = state === "low" ? null : recordsBlock(slug, mine, ref, today);

  // ---- special
  const special = state === "ok" ? specialBlock(ctx, slug, win, mine, byId) : null;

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

function mapTapRounds(s: Submission): number[] | null {
  const r = safeMeta(s).rounds;
  if (Array.isArray(r) && r.length >= 5) return (r as Array<{ score?: unknown }>).slice(0, 5).map((x) => asNum(x.score) ?? 0);
  // Older shares: "92🏆 80👏 83🌟 91👑 0🪿"
  const tokens = s.rawText
    .split(/\s+/)
    .map((t) => t.match(/^(\d{1,3})[^\d\s]+$/u))
    .filter((m): m is RegExpMatchArray => !!m && +m[1] <= 100)
    .map((m) => +m[1]);
  return tokens.length === 5 ? tokens : null;
}

function roundsBlock(slug: GameSlug, win: Submission[]): R2GameRounds | null {
  if (slug === "maptap") {
    const rs = win.map(mapTapRounds).filter((r): r is number[] => !!r);
    if (rs.length < 5) return null;
    const avgOf = (idx: number[]) => mean(rs.flatMap((r) => idx.map((i) => r[i])));
    const row = (label: string, v: number) => ({ label, display: String(Math.round(v)), fill: clamp01(v / 100) });
    return { title: "BY ROUND", caption: "Average round score, out of 100.", rows: [row("Easy r1–2", avgOf([0, 1])), row("Medium r3–4", avgOf([2, 3])), row("Hard r5", avgOf([4]))] };
  }
  if (slug === "geoguessr") {
    const rs = win
      .map((s) => {
        const r = safeMeta(s).rounds;
        return Array.isArray(r) && r.length >= 5 ? (r as Array<{ points?: unknown }>).slice(0, 5).map((x) => asNum(x.points) ?? 0) : null;
      })
      .filter((r): r is number[] => !!r);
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
    const rs = win
      .map((s) => {
        const r = safeMeta(s).rounds;
        return Array.isArray(r) && r.length >= 5 ? (r as Array<{ yearsOff?: unknown }>).slice(0, 5).map((x) => asNum(x.yearsOff) ?? 0) : null;
      })
      .filter((r): r is number[] => !!r);
    if (rs.length < 5) return null;
    const avgs = [0, 1, 2, 3, 4].map((i) => mean(rs.map((r) => r[i])));
    const max = Math.max(1, ...avgs);
    return {
      title: "BY ROUND",
      caption: "Average years off per photo. Shorter is closer.",
      rows: avgs.map((v, i) => ({ label: `R${i + 1}`, display: `${Math.round(v)} yrs`, fill: clamp01(v / max) })),
    };
  }
  return null;
}

function historyBlock(
  ctx: R2Context,
  slug: GameSlug,
  end: string,
  standingOn: Map<string, DailyGameStanding>,
  byId: Map<string, Player>,
  active: boolean
): R2GameHistory | null {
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
  const finishedDays = withResults.filter((d) => d < ctx.todayDate || !active);
  const stats = [...ids].map((id) => {
    const mine = finishedDays.map((d) => places.get(d)?.get(id) ?? null);
    return { id, top2: mine.filter((p) => p !== null && p <= 2).length, played: mine.filter((p) => p !== null).length };
  });
  stats.sort((a, b) => b.top2 - a.top2 || b.played - a.played || (byId.get(a.id)?.name ?? "").localeCompare(byId.get(b.id)?.name ?? ""));
  const subject = stats[0];
  const sentence =
    subject && subject.top2 >= 2 && finishedDays.length >= 3
      ? `${byId.get(subject.id)?.name} finished top 2 on ${subject.top2} of ${finishedDays.length} days.`
      : `Results on ${withResults.length} of the last ${GAME_HISTORY_DAYS} days.`;
  let order = stats;
  const CAP = 8;
  let shown = order.slice(0, CAP);
  const meStat = order.find((s) => s.id === ctx.meId);
  if (meStat && !shown.includes(meStat)) shown = [...shown.slice(0, CAP - 1), meStat];
  order = shown;
  void slug;
  return {
    sentence,
    days,
    rows: order.map((s) => ({ player: refOf(byId.get(s.id)!), you: s.id === ctx.meId, places: days.map((d) => places.get(d)?.get(s.id) ?? null) })),
    more: Math.max(0, stats.length - order.length),
  };
}

function recordsBlock(slug: GameSlug, mine: Submission[], ref: (id: string) => R2PlayerRef, today: string): R2GameRecord[] | null {
  if (!mine.length) return null;
  const out: R2GameRecord[] = [];
  const monday = mondayOf(today);
  const fresh = (date: string, before: number) => date >= monday && before >= 5;

  if (slug !== "connections" && slug !== "strands") {
    let best: Submission | null = null;
    let tied = 0;
    let index = 0;
    for (const [i, s] of mine.entries()) {
      if (!best) {
        best = s;
        index = i;
        continue;
      }
      const c = compareGameSubmissions(s, best);
      if (c < 0) {
        best = s;
        tied = 0;
        index = i;
      } else if (c === 0) tied++;
    }
    // A mark shared by more than three results says nothing ("1/6" in Wordle): leave it out.
    if (best && !best.failed && tied <= 3) {
      const sc = scoreFor(best, best);
      out.push({
        label: "Best ever",
        value: `${sc.score}${sc.unit ? ` ${sc.unit}` : ""}`,
        who: ref(best.playerId),
        date: shortDate(best.leagueDate),
        extra: tied ? `+${tied} more` : null,
        fresh: fresh(best.leagueDate, index),
      });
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

  const roundOf = (s: Submission): number[] | null => {
    if (slug === "maptap") return mapTapRounds(s);
    if (slug === "geoguessr") {
      const r = safeMeta(s).rounds;
      return Array.isArray(r) ? (r as Array<{ points?: unknown }>).map((x) => asNum(x.points) ?? 0) : null;
    }
    return null;
  };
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
    if (best && best.v > 0 && tied <= 3) out.push({ label: "Best round", value: fmt(best.v), who: ref(best.s.playerId), date: shortDate(best.s.leagueDate), extra: tied ? `+${tied} more` : null, fresh: false });
  }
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
        .filter((c) => pos[c]?.length)
        .map((c) => ({ colour: c, avg: mean(pos[c]), label: fmt1(mean(pos[c])) }))
        .sort((a, b) => a.avg - b.avg)
        .map((o) => ({ colour: o.colour, avg: o.label }));
      const top = [...purpleBy.entries()].sort((a, b) => b[1] - a[1])[0];
      const pct = seqs.length ? Math.round((purpleFirst / seqs.length) * 100) : 0;
      const perfect = bins[0].count;
      const sentence = seqs.length >= 5
        ? purpleFirst === 0
          ? "Nobody starts with purple."
          : `Purple goes first in ${pct}% of solves${top && top[1] >= 2 ? `, most often for ${byId.get(top[0])?.name}` : ""}.`
        : `${plural(perfect, "puzzle")} solved with no mistakes.`;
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
        if (!cur || compareGameSubmissions(s, cur) < 0) bestBy.set(s.playerId, s);
      }
      const ranked = [...bestBy.values()].sort((a, b) => compareGameSubmissions(a, b) || (byId.get(a.playerId)?.name ?? "").localeCompare(byId.get(b.playerId)?.name ?? "")).slice(0, 5);
      if (ranked.length < 2) return null;
      const fmtRow = (s: Submission) => {
        const sc = scoreFor(s, s);
        return `${sc.score}${sc.unit ? ` ${sc.unit}` : ""}`;
      };
      const first = ranked[0];
      const tied = ranked.filter((s) => compareGameSubmissions(s, first) === 0);
      return {
        kind: "ladder",
        title: "PERSONAL BESTS",
        sentence: tied.length > 1 ? `${nameList(tied.map((s) => byId.get(s.playerId)?.name ?? ""))} share the best mark: ${fmtRow(first)}.` : `${byId.get(first.playerId)?.name} holds the best mark: ${fmtRow(first)}.`,
        rows: ranked.map((s) => ({ player: refOf(byId.get(s.playerId)!), you: s.playerId === ctx.meId, value: fmtRow(s), date: shortDate(s.leagueDate) })),
      };
    }
    default:
      return null;
  }
}
