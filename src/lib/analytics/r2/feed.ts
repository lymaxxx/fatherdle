import { gameOf } from "@/lib/constants";
import type { DailyGameStanding, GameSlug, Submission } from "@/lib/types";
import { syncIdOf } from "@/lib/sync";
import { calculateAllDailyStandings, calculateLeagueStandings } from "../engine";
import { addDays, resolveDatePeriod } from "../dates";
import { resultModuleFor } from "../cards";
import { panelColorOf } from "./colors";
import { DAY_NAMES, DOW, nameList, peopleList, ordinalLower, plural, refOf } from "./common";
import type {
  R2Context,
  R2Feed,
  R2FeedBar,
  R2FeedDay,
  R2FeedDayLeader,
  R2FeedGameRef,
  R2FeedItem,
  R2FeedResult,
  R2PlayerRef,
} from "./types";

export const FEED_PAGE_SIZE = 20;

export { panelColorOf } from "./colors";

const MONTHS = ["JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE", "JULY", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER"];
const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const fmt = (n: number) => Math.round(n).toLocaleString("en-US");

function safeMeta(s: Submission): Record<string, unknown> {
  try {
    const m = JSON.parse(s.metadataJson || "{}");
    return m && typeof m === "object" ? (m as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}
const asNum = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : null);

/**
 * Open-ended games have no fixed maximum: the bar compares the result with the day's best
 * (flipped for lower-is-better games). Null when the day's best is not known.
 */
function vsBest(s: Submission, best: Submission | null | undefined, show: (n: number) => string): R2FeedBar | null {
  if (!best || !(best.primaryValue > 0) || !(s.primaryValue > 0)) return null;
  const lower = gameOf(s.gameSlug).rankingDirection === "lower";
  const fill = s.failed ? 0 : Math.max(0, Math.min(1, lower ? best.primaryValue / s.primaryValue : s.primaryValue / best.primaryValue));
  return { fill, label: fill >= 1 ? "Today's best" : `vs today's best ${show(best.primaryValue)}` };
}

/** Big number, small unit and the bar against the game's fixed maximum (null when the game has none). */
export function scoreFor(s: Submission, best?: Submission | null): { score: string; unit: string; bar: R2FeedBar | null } {
  const meta = safeMeta(s);
  const v = s.primaryValue;
  const points = (max: number): { score: string; unit: string; bar: R2FeedBar } => ({
    score: fmt(v),
    unit: "",
    bar: { fill: Math.max(0, Math.min(1, v / max)), label: `of ${fmt(max)}` },
  });
  switch (s.gameSlug) {
    case "maptap":
      return points(1000);
    case "geoguessr":
      return points(25000);
    case "whenography":
      return points(asNum(meta.outOf) ?? 5000);
    case "flagcognito":
      return points(asNum(meta.outOf) ?? 3000);
    case "wordle":
    case "flagle":
    case "metrodle": {
      const max = 6;
      const fill = s.failed ? 0 : Math.max(0, Math.min(1, (max + 1 - v) / max));
      return { score: s.displayResult.replace(/\*$/, ""), unit: "", bar: { fill, label: `out of ${max} guesses` } };
    }
    case "catfishing": {
      const max = asNum(meta.maxScore) ?? 10;
      return { score: `${v}/${max}`, unit: "", bar: { fill: Math.max(0, Math.min(1, v / max)), label: `of ${max}` } };
    }
    case "connections": {
      if (s.failed) return { score: "X", unit: "failed", bar: null };
      const mistakes = typeof meta.mistakes === "number" ? meta.mistakes : s.secondaryValue ?? 0;
      return { score: String(mistakes), unit: mistakes === 1 ? "mistake" : "mistakes", bar: null };
    }
    case "strands": {
      const hints = typeof meta.hints === "number" ? meta.hints : v;
      return { score: String(hints), unit: hints === 1 ? "hint" : "hints", bar: null };
    }
    case "flagments":
      return points(1000);
    case "chainle": {
      // One square per round, 1,000 a round: the maximum is stored with the result
      const max = asNum(meta.max) ?? (asNum(meta.rounds) ?? 5) * 1000;
      const beat = asNum(meta.beatPercent);
      return {
        score: fmt(v),
        unit: "",
        bar: { fill: Math.max(0, Math.min(1, v / max)), label: `of ${fmt(max)}${beat !== null ? ` · beat ${beat}% of players` : ""}` },
      };
    }
    case "geocrumble":
      return points(asNum(meta.max) ?? 3000);
    case "paintswirl":
      return points(asNum(meta.max) ?? 300);
    case "langle": {
      // the score is a packed ranking number (level*1000 + ...): show "L3 · 95.2%", the bar is the hardest level's accuracy
      const h = meta.hardest as { level?: unknown; guesses?: unknown; accuracy?: unknown } | undefined;
      const level = asNum(h?.level) ?? s.secondaryValue;
      const acc = asNum(h?.accuracy);
      if (level === null || level === undefined || acc === null) return { score: s.displayResult.replace(/\*$/, ""), unit: "", bar: null };
      const g = asNum(h?.guesses);
      return { score: `L${level} · ${acc}%`, unit: "", bar: { fill: Math.max(0, Math.min(1, acc / 100)), label: `${g === null ? "X" : g}/6 on the hardest level` } };
    }
    case "huedle":
      return { score: String(v), unit: v === 1 ? "move" : "moves", bar: vsBest(s, best, (n) => `${n} ${n === 1 ? "move" : "moves"}`) };
    case "wordishingrilliontapdle":
      return { score: fmt(v), unit: "", bar: vsBest(s, best, fmt) };
    case "krillion":
      return { score: s.displayResult.replace(/\*$/, ""), unit: "", bar: vsBest(s, best, fmt) };
    case "noillirk":
      return { score: s.displayResult.replace(/\*$/, ""), unit: "", bar: vsBest(s, best, (n) => `${fmt(n)} m`) };
    default:
      return { score: s.displayResult.replace(/\*$/, ""), unit: "", bar: vsBest(s, best, fmt) };
  }
}

export function longDate(date: string): string {
  const d = new Date(`${date}T12:00:00Z`);
  return `${DAY_NAMES[(d.getUTCDay() + 6) % 7]} ${d.getUTCDate()} ${MONTHS_SHORT[d.getUTCMonth()]}`;
}

function headingOf(date: string, today: string): string {
  if (date === today) return "TODAY";
  const d = new Date(`${date}T12:00:00Z`);
  return `${DOW[(d.getUTCDay() + 6) % 7]} ${d.getUTCDate()} ${MONTHS_SHORT[d.getUTCMonth()].toUpperCase()}`;
}

/** `?view=feed`: the rail of days plus everything about the selected day. */
export function buildFeed(ctx: R2Context): R2Feed {
  const today = ctx.todayDate;
  const requested = ctx.feed?.date && DATE_RE.test(ctx.feed.date) ? ctx.feed.date : today;
  const date = requested > today ? today : requested;
  const isToday = date === today;
  const byId = new Map(ctx.players.map((p) => [p.id, p]));
  const subs = ctx.submissions.filter((s) => byId.has(s.playerId) && s.leagueDate <= today);
  const gamesPerDay = ctx.scope(date);

  // ---- day rail
  const counts = new Map<string, number>();
  for (const s of subs) counts.set(s.leagueDate, (counts.get(s.leagueDate) ?? 0) + 1);
  // Every day from today back to the oldest result (or the selected day): days nobody played show as empty days.
  let earliest = date;
  for (const k of counts.keys()) if (k < earliest) earliest = k;
  const dates: string[] = [];
  for (let d = today; d >= earliest && dates.length < 120; d = addDays(d, -1)) dates.push(d);
  if (!dates.includes(date)) dates.push(date);
  const first = dates[dates.length - 1];
  const dayPoints = new Map<string, Map<string, number>>();
  for (const g of calculateAllDailyStandings(first, today, subs, ctx.players, today, ctx.scope)) {
    const m = dayPoints.get(g.leagueDate) ?? new Map<string, number>();
    for (const r of g.rankings) m.set(r.playerId, (m.get(r.playerId) ?? 0) + r.leaguePoints);
    dayPoints.set(g.leagueDate, m);
  }
  const days: R2FeedDay[] = dates.map((d) => {
    let best: [string, number] | null = null;
    for (const e of dayPoints.get(d) ?? []) if (e[1] > 0 && (!best || e[1] > best[1])) best = e;
    const tiedIds = best ? [...(dayPoints.get(d) ?? [])].filter((e) => e[1] === best![1] && byId.has(e[0])).map((e) => e[0]) : [];
    const dt = new Date(`${d}T12:00:00Z`);
    return {
      date: d,
      dow: d === today ? "Today" : DOW[(dt.getUTCDay() + 6) % 7],
      day: dt.getUTCDate(),
      month: MONTHS[dt.getUTCMonth()],
      count: counts.get(d) ?? 0,
      leader: best && byId.get(best[0]) ? refOf(byId.get(best[0])!) : null,
      ...(tiedIds.length > 1 ? { tied: tiedIds.map((id) => refOf(byId.get(id)!)) } : {}),
      today: d === today,
    };
  });

  // ---- the selected day
  const daySubs = subs
    .map((s, i) => ({ s, i }))
    .filter(({ s }) => s.leagueDate === date)
    .sort((a, b) => a.s.submittedAt.localeCompare(b.s.submittedAt) || a.i - b.i)
    .map(({ s }) => s);
  const standings = calculateAllDailyStandings(date, date, subs, ctx.players, today, ctx.scope);
  const standingOf = new Map<GameSlug, DailyGameStanding>(standings.map((g) => [g.gameSlug, g]));
  const byPlayerGame = new Map<string, Submission[]>();
  for (const s of subs) {
    const k = `${s.playerId}|${s.gameSlug}`;
    (byPlayerGame.get(k) ?? byPlayerGame.set(k, []).get(k)!).push(s);
  }

  const results = new Map<string, R2FeedResult>();
  for (const s of daySubs) {
    const st = standingOf.get(s.gameSlug);
    const ranked = st?.rankings.find((r) => r.id === s.id);
    const placement = ranked?.placement ?? null;
    const outOf = st?.submissionCount ?? 0;
    const fallback: DailyGameStanding = st ?? {
      gameSlug: s.gameSlug,
      leagueDate: date,
      status: "Pending",
      isFinalised: false,
      submissionCount: 1,
      requiredCount: 1,
      activePlayers: 1,
      totalPlayers: ctx.players.length,
      rankings: [],
      missingPlayers: [],
    } as unknown as DailyGameStanding;
    const module = resultModuleFor({ byPlayerGame }, fallback, { ...s, placement: placement ?? 0 });
    const g = gameOf(s.gameSlug);
    const sc = scoreFor(s, st?.rankings[0]);
    const mine = !!ctx.meId && s.playerId === ctx.meId;
    const game: R2FeedGameRef = { slug: s.gameSlug, name: g.name, color: panelColorOf(s.gameSlug) };
    results.set(s.id, {
      kind: "result",
      id: s.id,
      // Only your own results can be removed from other rooms, so only those carry the cross-room id.
      ...(mine ? { syncId: syncIdOf(s) } : {}),
      at: s.submittedAt,
      player: refOf(byId.get(s.playerId)!),
      mine,
      game,
      score: sc.score,
      unit: sc.unit,
      placement,
      outOf,
      place: placement && outOf ? `${ordinalLower(placement)} of ${outOf}${isToday ? " so far" : ""}` : "",
      bar: sc.bar,
      module,
    });
  }

  // ---- lead changes: replay the day in order and note when the single leader changes
  const period = resolveDatePeriod("custom", today, date, date);
  const chronological: R2FeedItem[] = [];
  let leader: string | null = null;
  const soFar: Submission[] = [];
  for (const s of daySubs) {
    chronological.push(results.get(s.id)!);
    soFar.push(s);
    const rows = calculateLeagueStandings(period, soFar, ctx.players, today, ctx.scope).filter((r) => r.totalPoints > 0);
    const top = rows[0];
    if (!top) continue;
    const tied = !!rows[1] && rows[1].totalPoints === top.totalPoints;
    if (leader && !tied && top.player.id !== leader) {
      chronological.push({
        kind: "lead",
        id: `lead_${date}_${s.id}`,
        at: s.submittedAt,
        player: refOf(top.player),
        text: `${top.player.name} takes the lead`,
      });
    }
    if (!tied) leader = top.player.id;
  }
  // Newest first. A lead strip was pushed right after its cause, so reversing puts it just above the cause;
  // the design shows it just below, so swap each strip with the result before it.
  const items = chronological.reverse();
  for (let i = 0; i < items.length - 1; i++) {
    if (items[i].kind === "lead" && items[i + 1].kind === "result") {
      [items[i], items[i + 1]] = [items[i + 1], items[i]];
      i++;
    }
  }
  const capped = ctx.feed?.limit ? items.slice(0, ctx.feed.limit) : items;

  // ---- day leader + standings
  const rows = calculateLeagueStandings(period, subs, ctx.players, today, ctx.scope);
  const scored = rows.filter((r) => r.totalPoints > 0);
  const counted = standings.filter((g) => g.status === "Qualified").length;
  const total = gamesPerDay.length;
  let leaderCard: R2FeedDayLeader | null = null;
  if (scored.length) {
    const top = scored[0].totalPoints;
    const tops = scored.filter((r) => r.totalPoints === top);
    const second = scored.find((r) => r.totalPoints < top);
    const gap = second ? `${second.player.name} ${top - second.totalPoints} behind` : "";
    const parts = [`${counted} of ${total} games counted`, tops.length === 1 && gap ? gap : ""].filter(Boolean);
    leaderCard = {
      player: refOf(tops[0].player),
      points: top,
      title:
        tops.length > 1
          ? `${peopleList(tops.map((r) => r.player.name))} are level`
          : isToday
          ? `${tops[0].player.name} leads the day`
          : `${tops[0].player.name} won the day`,
      sub: parts.join(" · "),
    };
  }
  const standingRows = rows.map((r) => ({
    player: refOf(r.player),
    rank: r.rank,
    points: r.gamesPlayed > 0 ? r.totalPoints : null,
  }));

  // ---- filters
  const gameCounts = new Map<string, number>();
  const playerCounts = new Map<string, number>();
  for (const s of daySubs) {
    gameCounts.set(s.gameSlug, (gameCounts.get(s.gameSlug) ?? 0) + 1);
    playerCounts.set(s.playerId, (playerCounts.get(s.playerId) ?? 0) + 1);
  }
  const gamesFilter = [...gameCounts.entries()]
    .sort((a, b) => b[1] - a[1] || gameOf(a[0]).name.localeCompare(gameOf(b[0]).name))
    .map(([slug, count]) => ({ slug, name: gameOf(slug).name, color: panelColorOf(slug), count }));
  const playersFilter = [...playerCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([id, count]) => ({ ...(refOf(byId.get(id)!) as R2PlayerRef), count }));

  const count = daySubs.length;
  const sub =
    count === 0
      ? `${longDate(date)} · no results`
      : `${longDate(date)} · ${plural(count, "result")}${isToday ? " so far" : ""}`;

  return {
    date,
    today: isToday,
    heading: headingOf(date, today),
    subline: sub,
    total: count,
    days,
    items: capped,
    leader: leaderCard,
    standingsTitle: isToday ? "Today so far" : "That day",
    standings: standingRows,
    games: gamesFilter,
    players: playersFilter,
    pageSize: FEED_PAGE_SIZE,
  };
}
