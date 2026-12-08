import { GAMES, gameOf } from "@/lib/constants";
import type { GameSlug } from "@/lib/types";
import { calculateAllDailyStandings, calculateLeagueStandings } from "../engine";
import { formatDateRangeLabel, resolveDatePeriod } from "../dates";
import { isoWeek } from "../cards";
import {
  DAY_NAMES,
  DOW,
  addDays,
  computeWeek,
  mondayOf,
  nameList, peopleList,
  ordinalLower,
  plural,
  refOf,
  standingRows,
  initialsOf,
} from "./common";
import { weekIdOf } from "./weekid";
import type {
  R2Context,
  R2GameTile,
  R2GamesToday,
  R2League,
  R2MyRecord,
  R2PlayerRef,
  R2PreviousLeague,
  R2Recap,
  R2StandingRow,
  R2Timeline,
} from "./types";

/**
 * One sentence about the race. `winValue` is what winning one game is worth right now (players posting today),
 * used for "needs one more game win". `gamesOpen` = today's games that don't count yet.
 */
export function leaderLine(
  rows: R2StandingRow[],
  scope: "week" | "today",
  winValue: number,
  gamesOpen: number
): string {
  const scored = rows.filter((r) => (r.points ?? 0) > 0);
  if (scored.length === 0) {
    return scope === "week"
      ? "No points yet this week. The first counted game starts the table."
      : "No points yet today. A game counts once half the active players post it.";
  }
  const open = gamesOpen > 0 ? ` ${plural(gamesOpen, "game")} still open today.` : "";
  const top = scored[0].points as number;
  const leaders = scored.filter((r) => r.points === top);
  if (leaders.length > 1) {
    // Level on points: the engine may still separate them on game wins.
    const ahead = leaders.filter((r) => r.rank === leaders[0].rank);
    const wins =
      ahead.length < leaders.length
        ? ` ${peopleList(ahead.map((r) => r.player.name))} ${ahead.length > 1 ? "are" : "is"} ahead on game wins.`
        : "";
    return `${peopleList(leaders.map((r) => r.player.name))} are level at the top on ${top}.${wins}${open}`;
  }
  const leader = scored[0];
  const second = scored[1];
  const where = scope === "today" ? " today" : "";
  if (!second) return `${leader.player.name} leads${where} alone.${open}`;
  const gap = top - (second.points as number);
  if (rows.length === 2) return `${leader.player.name} leads ${second.player.name}${where} by ${gap}. It's a two-horse race.${open}`;
  const field = scored.length >= 10 ? `leads ${scored.length} players${where}` : `leads${where}`;
  const base = `${leader.player.name} ${field} by ${gap}.`;
  const need = gap < winValue ? "one more game win" : gap < winValue * 2 ? "two more game wins" : "";
  if (!need) return `${base}${open}`;
  // Several players level for 2nd all need it.
  const chasers = scored.filter((r) => r.points === second.points && r !== leader);
  const names = peopleList(chasers.map((r) => r.player.name));
  const verb = chasers.length > 1 ? "need" : "needs";
  const lead =
    scored.length >= 10 || chasers.length > 1
      ? `${names} ${chasers.length > 1 ? "are joint" : "is"} ${ordinalLower(second.rank)} and ${verb} ${need}`
      : `${names} ${verb} ${need}`;
  return `${base} ${lead}${gamesOpen > 0 ? `, with ${plural(gamesOpen, "game")} still open today` : ""}.`;
}

function dateRangeLabel(a: string, b: string) {
  return formatDateRangeLabel(a, b);
}

export function buildPrevious(ctx: R2Context): R2PreviousLeague[] {
  const meId = ctx.meId;
  return (ctx.leagues?.previous ?? []).map((w) => {
    const rows = w.standings.filter((r) => r.played);
    const top = rows.length ? rows[0].points : 0;
    const winners = rows.filter((r) => rows[0] && r.rank === rows[0].rank);
    const winnerIds = new Set(winners.map((r) => r.playerId));
    const byId = new Map(ctx.players.map((p) => [p.id, p]));
    const refs = winners.flatMap((r) => (byId.get(r.playerId) ? [refOf(byId.get(r.playerId)!)] : []));
    const rest = rows.filter((r) => !winnerIds.has(r.playerId)).slice(0, 2);
    const mine = meId ? rows.find((r) => r.playerId === meId) : undefined;
    return {
      id: weekIdOf(w.startDate),
      number: isoWeek(w.startDate),
      startDate: w.startDate,
      endDate: w.endDate,
      label: dateRangeLabel(w.startDate, w.endDate),
      winners: refs,
      points: top,
      runnersUp: rest.flatMap((r) => (byId.get(r.playerId) ? [{ rank: r.rank, player: refOf(byId.get(r.playerId)!) }] : [])),
      myPlace: mine ? mine.rank : null,
    };
  });
}

/** "Chris has won 2 of the last 4." */
export function previousSentence(prev: R2PreviousLeague[]): string {
  const last = prev.slice(0, 4);
  if (last.length === 0) return "";
  const wins = new Map<string, { name: string; n: number }>();
  for (const w of last) for (const p of w.winners) wins.set(p.id, { name: p.name, n: (wins.get(p.id)?.n ?? 0) + 1 });
  const best = [...wins.values()].sort((a, b) => b.n - a.n)[0];
  if (!best) return "";
  const tiedBest = [...wins.values()].filter((w) => w.n === best.n);
  if (last.length === 1) return `${best.name} won the last league.`;
  if (best.n === last.length && tiedBest.length === 1) return `${best.name} has won all ${last.length} of the last ${last.length}.`;
  if (best.n === 1 && last.length > 1) return `${plural(wins.size, "different winner")} in the last ${last.length}.`;
  if (tiedBest.length > 1) return `${peopleList(tiedBest.map((t) => t.name))} have each won ${best.n} of the last ${last.length}.`;
  return `${best.name} has won ${best.n} of the last ${last.length}.`;
}

export function buildRecord(
  prev: R2PreviousLeague[],
  current: { number: number; id: string; place: number | null },
  meId: string | undefined
): R2MyRecord | null {
  if (!meId) return null;
  const played = prev.filter((w) => w.myPlace != null);
  if (played.length === 0) return null;
  const places = played.map((w) => w.myPlace as number);
  const wins = places.filter((p) => p === 1).length;
  const podiums = places.filter((p) => p <= 3).length;
  const avg = Math.round((places.reduce((a, b) => a + b, 0) / places.length) * 10) / 10;
  const finishes = played
    .slice(0, 4)
    .reverse()
    .map((w) => ({ id: w.id, number: w.number, place: w.myPlace as number, live: false }));
  if (current.place != null) finishes.push({ id: current.id, number: current.number, place: current.place, live: true });
  return { wins, podiums, avgFinish: avg, finishes };
}

export function buildRecap(ctx: R2Context, prev: R2PreviousLeague[]): R2Recap | null {
  const dow = (new Date(`${ctx.todayDate}T12:00:00Z`).getUTCDay() + 6) % 7;
  if (dow !== 0) return null;
  const lastMonday = addDays(ctx.todayDate, -7);
  const week = prev.find((w) => w.startDate === lastMonday);
  if (!week || week.winners.length === 0) return null;
  const core = computeWeek(ctx, lastMonday);
  const champId = week.winners[0].id;
  const daysWon = core.days.filter((d) => d.winners.includes(champId)).length;
  const second = core.rows.filter((r) => r.gamesPlayed > 0 && !week.winners.some((w) => w.id === r.player.id))[0];
  const topRow = core.rows[0];
  return {
    weekId: week.id,
    number: week.number,
    champions: week.winners,
    points: week.points,
    margin: week.winners.length > 1 || !second ? 0 : topRow.totalPoints - second.totalPoints,
    daysWon,
    runnersUp: week.runnersUp,
  };
}

function buildGames(ctx: R2Context, todayGames: ReturnType<typeof calculateAllDailyStandings>): R2GamesToday {
  const byId = new Map(ctx.players.map((p) => [p.id, p]));
  const tiles: R2GameTile[] = [];
  const quiet: { slug: string; name: string }[] = [];
  for (const g of todayGames) {
    const name = GAMES[g.gameSlug]?.name ?? g.gameSlug;
    if (g.submissionCount === 0) {
      quiet.push({ slug: g.gameSlug, name });
      continue;
    }
    const multiple = g.rankings.length >= 2;
    tiles.push({
      slug: g.gameSlug,
      name,
      counts: g.status === "Qualified",
      submissionCount: g.submissionCount,
      totalPlayers: g.totalPlayers,
      // rankings come back in finishing order
      loggers: g.rankings.flatMap((r) => {
        const p = byId.get(r.playerId);
        return p ? [{ player: refOf(p), first: multiple && r.placement === 1, you: r.playerId === ctx.meId, place: r.placement, result: r.displayResult }] : [];
      }),
      nonPlayers: Math.max(0, g.totalPlayers - g.submissionCount),
    });
  }
  tiles.sort((a, b) => Number(b.counts) - Number(a.counts) || b.submissionCount - a.submissionCount);
  return {
    counted: todayGames.filter((g) => g.status === "Qualified").length,
    total: todayGames.length,
    rule: "a game counts once half the active players post",
    tiles,
    quiet,
  };
}

function timelineOf(ctx: R2Context, core: ReturnType<typeof computeWeek>, todayRows: R2StandingRow[], games: R2GamesToday): R2Timeline {
  const byId = new Map(ctx.players.map((p) => [p.id, p]));
  const days = core.days.map((d) => ({
    date: d.date,
    dow: DOW[d.index],
    state: d.state,
    winners: d.winners.flatMap((id) => (byId.get(id) ? [refOf(byId.get(id)!)] : [])),
    tied: d.winners.length > 1,
    points: d.state === "future" ? null : d.winners.length ? d.points[d.winners[0]] ?? 0 : null,
  }));
  const me = ctx.meId ? todayRows.find((r) => r.player.id === ctx.meId) : undefined;
  let todayText: string;
  let todayShort: string;
  if (games.counted === 0) {
    todayText = "No game counted yet";
    todayShort = "0 counted";
  }
  else if (!me) todayText = todayShort = `${games.counted} counted today`;
  else if (me.points == null) {
    todayText = `${games.counted} counted · you haven't posted yet`;
    todayShort = `${games.counted} counted`;
  } else {
    todayText = `${me.counted} of ${games.counted} counted · you're ${me.tied ? "joint " : ""}${ordinalLower(me.rank)} today`;
    todayShort = `${me.counted}/${games.counted} · you ${ordinalLower(me.rank)}`;
  }
  return { days, todayText, todayShort };
}

export function buildLeague(ctx: R2Context): R2League {
  const monday = mondayOf(ctx.todayDate);
  const core = computeWeek(ctx, monday);
  const meId = ctx.meId;
  const prev = buildPrevious(ctx);
  // Pending rows (nothing posted yet) follow last week's finish instead of the alphabet.
  const lastFinish = new Map((ctx.leagues?.previous[0]?.standings ?? []).map((r) => [r.playerId, r.played ? r.rank : 999]));
  const orderPending = (rows: R2StandingRow[]) => {
    const played = rows.filter((r) => r.points != null);
    const pending = rows.filter((r) => r.points == null);
    pending.sort((a, b) => (lastFinish.get(a.player.id) ?? 998) - (lastFinish.get(b.player.id) ?? 998));
    // Nobody to rank yet: number the pending rows in the order shown.
    return [...played, ...pending.map((r, i) => ({ ...r, rank: played.length + i + 1, tied: false }))];
  };
  const weekRows = orderPending(standingRows(core.rows, { core, meId }));

  // The route already computed today's standings and games for v1: reuse them when handed over.
  const todayStanding =
    ctx.todayStandings ?? calculateLeagueStandings(resolveDatePeriod("today", ctx.todayDate), ctx.submissions, ctx.players, ctx.todayDate, ctx.scope);
  const todayRows = orderPending(standingRows(todayStanding, { meId }));
  const todayGames =
    ctx.todayGames ?? calculateAllDailyStandings(ctx.todayDate, ctx.todayDate, ctx.submissions, ctx.players, ctx.todayDate, ctx.activeGames);
  const games = buildGames(ctx, todayGames);
  const gamesOpen = games.total - games.counted;
  const activeToday = todayGames[0]?.activePlayers ?? 0;
  const scoredThisWeek = weekRows.filter((r) => r.points != null).length;
  // What one game win is worth: roughly the number of players in a game. Never below 2, even before anyone has posted.
  const winValue = Math.max(2, activeToday, scoredThisWeek, ...todayGames.map((g) => g.submissionCount));

  const dow = (new Date(`${ctx.todayDate}T12:00:00Z`).getUTCDay() + 6) % 7;
  const daysToPlay = 6 - dow;
  const number = isoWeek(monday);
  const empty = ctx.submissions.length === 0;
  const dayName = DAY_NAMES[dow];
  const tail = empty ? "new room" : daysToPlay === 0 ? "last day" : `${plural(daysToPlay, "day")} to play`;
  const myRow = meId ? weekRows.find((r) => r.player.id === meId) : undefined;
  const dateLabel = new Date(`${ctx.todayDate}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

  return {
    weekId: weekIdOf(monday),
    weekNumber: number,
    startDate: monday,
    endDate: addDays(monday, 6),
    dayName,
    daysToPlay,
    subline: `Week ${number} · ${dayName} · ${tail}`,
    empty,
    room: { name: ctx.room?.name ?? "", code: ctx.room?.code ?? "", playerCount: ctx.players.length, gameCount: ctx.activeGames.length },
    players: ctx.players.map(refOf),
    timeline: timelineOf(ctx, core, todayRows, games),
    week: { standings: weekRows, leaderLine: leaderLine(weekRows, "week", winValue, gamesOpen) },
    today: {
      standings: todayRows,
      leaderLine: leaderLine(todayRows, "today", winValue, gamesOpen),
      subline: `${dateLabel} · ${games.counted} of ${games.total} games count`,
    },
    games,
    previous: prev,
    previousSentence: previousSentence(prev),
    record: buildRecord(prev, { number, id: weekIdOf(monday), place: myRow && myRow.points != null ? myRow.rank : null }, meId),
    recap: buildRecap(ctx, prev),
  };
}

export { initialsOf, gameOf };
export type { GameSlug, R2PlayerRef };
