import { GAMES } from "@/lib/constants";
import type { Submission } from "@/lib/types";
import { compareGameSubmissions } from "../engine";
import { formatDateRangeLabel } from "../dates";
import { isoWeek, ordinal } from "../cards";
import { DAY_NAMES, DOW, addDays, computeWeek, daysWonOf, mondayOf, nameList, peopleList, ordinalLower, plural, refOf, standingRows, type WeekCore } from "./common";
import { mondayOfWeekId, weekIdOf } from "./weekid";
import type { R2Context, R2PlayerRef, R2Week, R2WeekGameWinner, R2WeekGrid, R2WeekRecord } from "./types";

const titleDay = (i: number) => DAY_NAMES[i];

/** The day the champion took the lead for good (index into the week), or null when they never led alone at the end. */
export function turningPoint(core: WeekCore, championId: string, names: Map<string, string>): string {
  const finished = core.days.filter((d) => d.state === "past");
  if (finished.length === 0) return "";
  const cum: Record<string, number> = {};
  const leaders: (string | null)[] = [];
  for (const d of finished) {
    for (const [id, p] of Object.entries(d.points)) cum[id] = (cum[id] ?? 0) + p;
    const sorted = Object.entries(cum).sort((a, b) => b[1] - a[1]);
    const top = sorted[0]?.[1] ?? 0;
    const tops = sorted.filter(([, v]) => v === top);
    leaders.push(top > 0 && tops.length === 1 ? tops[0][0] : null);
  }
  const champ = names.get(championId) ?? "The champion";
  if (leaders[leaders.length - 1] !== championId) {
    return `${champ} edged it on the tie-break. Nothing separated the top of the table at the end.`;
  }
  let first = leaders.length - 1;
  while (first > 0 && leaders[first - 1] === championId) first--;
  const dayIndex = finished[first].index;
  if (first === 0) return `${champ} led from the first day and never let go.`;
  if (dayIndex === 6) return `${champ} took the lead on the last day, Sunday.`;
  return `${champ} took the lead on ${titleDay(dayIndex)} and never lost it.`;
}

function gameWinners(core: WeekCore, ctx: R2Context, rankOf: Map<string, number>): { sentence: string; items: R2WeekGameWinner[] } {
  const byId = new Map(ctx.players.map((p) => [p.id, p]));
  const games = new Map<string, Map<string, number>>();
  for (const dg of core.daily) {
    if (dg.status !== "Qualified") continue;
    const tally = games.get(dg.gameSlug) ?? new Map<string, number>();
    for (const r of dg.rankings) if (r.placement === 1) tally.set(r.playerId, (tally.get(r.playerId) ?? 0) + 1);
    games.set(dg.gameSlug, tally);
  }
  const items: R2WeekGameWinner[] = [...games.entries()].map(([slug, tally]) => {
    const best = [...tally.entries()].sort((a, b) => b[1] - a[1] || (rankOf.get(a[0]) ?? 99) - (rankOf.get(b[0]) ?? 99))[0];
    const p = best ? byId.get(best[0]) : undefined;
    return { slug, name: GAMES[slug as keyof typeof GAMES]?.name ?? slug, winner: p ? refOf(p) : null, daysWon: best?.[1] ?? 0 };
  });
  items.sort((a, b) => b.daysWon - a.daysWon || a.name.localeCompare(b.name));
  const perPlayer = new Map<string, number>();
  for (const i of items) if (i.winner) perPlayer.set(i.winner.name, (perPlayer.get(i.winner.name) ?? 0) + 1);
  const ranked = [...perPlayer.entries()].sort((a, b) => b[1] - a[1]);
  let sentence = "";
  if (items.length && ranked[0]) {
    sentence = `${ranked[0][0]} owned ${plural(ranked[0][1], "game")}`;
    const star = items[0];
    if (star.winner && star.winner.name !== ranked[0][0]) sentence += `; ${star.winner.name} was strongest at ${star.name}`;
    sentence += ".";
  }
  return { sentence, items };
}

function records(core: WeekCore, ctx: R2Context): R2WeekRecord[] {
  const byId = new Map(ctx.players.map((p) => [p.id, p]));
  const out: R2WeekRecord[] = [];
  // Disabled games and custom results don't make records.
  const live = new Set(ctx.scope(core.end));
  const slugs = new Set(
    ctx.submissions
      .filter((s) => s.leagueDate >= core.monday && s.leagueDate <= core.end && s.gameSlug !== "custom" && live.has(s.gameSlug))
      .map((s) => s.gameSlug)
  );
  for (const slug of slugs) {
    const prior = ctx.submissions.filter((s) => s.gameSlug === slug && s.leagueDate < core.monday);
    if (prior.length < 3) continue; // not enough history to call anything a record
    const inWeek = ctx.submissions.filter((s) => s.gameSlug === slug && s.leagueDate >= core.monday && s.leagueDate <= core.end && !s.failed);
    if (!inWeek.length) continue;
    const best = (list: Submission[]) => [...list].sort(compareGameSubmissions)[0];
    const priorBest = best(prior.filter((s) => !s.failed) as Submission[]);
    const weekBest = best(inWeek);
    if (!priorBest || compareGameSubmissions(weekBest, priorBest) >= 0) continue;
    const p = byId.get(weekBest.playerId);
    if (!p) continue;
    const dow = (new Date(`${weekBest.leagueDate}T12:00:00Z`).getUTCDay() + 6) % 7;
    out.push({ slug, name: GAMES[slug]?.name ?? slug, result: weekBest.displayResult, who: refOf(p), day: DOW[dow][0] + DOW[dow].slice(1).toLowerCase() });
  }
  return out.slice(0, 3);
}

/** Overview of one week by id ("2026-W46") or Monday date. Null when the id can't be parsed or the week is in the future. */
export function buildWeek(ctx: R2Context, idOrDate: string): R2Week | null {
  const monday = mondayOfWeekId(idOrDate);
  if (!monday || monday > ctx.todayDate) return null;
  const core = computeWeek(ctx, monday);
  const meId = ctx.meId;
  const sunday = addDays(monday, 6);
  const joined = (id: string) => ctx.players.find((p) => p.id === id)?.joinedAt ?? "0000-00-00";
  // Late joiners who never played don't belong in an old table.
  const rows = standingRows(core.rows, { core, meId, filter: (r) => r.gamesPlayed > 0 || joined(r.player.id) <= sunday });
  const played = rows.filter((r) => r.points != null);
  const top = played[0];
  const champions: R2PlayerRef[] = top ? played.filter((r) => r.rank === top.rank).map((r) => r.player) : [];
  // Level on points (even when the engine split them on game wins) is worth saying out loud.
  const levelRows = top ? played.filter((r) => r.points === top.points) : [];
  const tie = levelRows.length > 1;
  const names = new Map(ctx.players.map((p) => [p.id, p.name]));
  const second = played.find((r) => r.points !== top?.points);
  let headline = "";
  if (top) {
    if (tie) {
      const shared = champions.length > 1;
      const wins = (id: string) => rows.find((r) => r.player.id === id)?.wins ?? 0;
      headline = shared
        ? `${peopleList(champions.map((c) => c.name))} finished level on ${top.points}.`
        : `${peopleList(levelRows.map((r) => r.player.name))} finished level on ${top.points}. ${top.player.name} takes it on game wins, ${wins(top.player.id)} to ${wins(levelRows[1].player.id)}.`;
    } else {
      const won = core.days.filter((d) => d.winners.includes(top.player.id)).length;
      const margin = second ? (top.points as number) - (second.points as number) : 0;
      headline = `${top.player.name} won${second ? ` by ${margin}` : ""} and took ${won} of 7 days.`;
    }
  }

  const gridRows = played.length ? played : rows;
  const grid: R2WeekGrid = {
    days: core.days.map((d) => ({ date: d.date, dow: DOW[d.index] })),
    rows: gridRows.map((r) => ({
      player: r.player,
      places: core.days.map((d) => (d.state === "future" ? null : d.places[r.player.id] ?? null)),
    })),
    sentence: "",
  };
  if (top) {
    const champId = top.player.id;
    const champDays = core.days.filter((d) => d.winners.includes(champId)).map((d) => d.index);
    const other = played.filter((r) => r.player.id !== champId).map((r) => ({ r, n: core.days.filter((d) => d.winners.includes(r.player.id)).length })).sort((a, b) => b.n - a.n)[0];
    const span = (idx: number[]) => {
      if (idx.length === 0) return "";
      const contiguous = idx.every((v, i) => i === 0 || v === idx[i - 1] + 1);
      if (idx.length === 1) return titleDay(idx[0]);
      return contiguous ? `${titleDay(idx[0])} to ${titleDay(idx[idx.length - 1])}` : `${idx.length} days`;
    };
    grid.sentence = champDays.length
      ? `${top.player.name} won ${span(champDays)}${other && other.n > 0 ? `; ${other.r.player.name} took ${plural(other.n, "day")}` : ""}.`
      : `${top.player.name} won the week without winning a day.`;
  }

  const rankOf = new Map(played.map((r) => [r.player.id, r.rank]));
  const gw = gameWinners(core, ctx, rankOf);

  // My week
  let mine: R2Week["mine"] = null;
  const myRow = meId ? played.find((r) => r.player.id === meId) : undefined;
  if (myRow) {
    const mineDays = core.days.filter((d) => d.state !== "future" && d.places[meId!] != null && d.points[meId!] !== undefined);
    const bestDay = [...mineDays].sort((a, b) => (a.places[meId!] ?? 9) - (b.places[meId!] ?? 9) || (b.points[meId!] ?? 0) - (a.points[meId!] ?? 0))[0];
    const wonBy = new Map<string, { wins: number; pts: number }>();
    for (const dg of core.daily) {
      if (dg.status !== "Qualified") continue;
      const r = dg.rankings.find((x) => x.playerId === meId);
      if (!r) continue;
      const e = wonBy.get(dg.gameSlug) ?? { wins: 0, pts: 0 };
      e.pts += r.leaguePoints;
      if (r.placement === 1) e.wins++;
      wonBy.set(dg.gameSlug, e);
    }
    const bestGame = [...wonBy.entries()].sort((a, b) => b[1].wins - a[1].wins || b[1].pts - a[1].pts)[0];
    const parts: string[] = [];
    if (bestDay) parts.push(`Best day ${titleDay(bestDay.index)}.`);
    if (bestGame) {
      const n = GAMES[bestGame[0] as keyof typeof GAMES]?.name ?? bestGame[0];
      parts.push(bestGame[1].wins > 0 ? `Best game ${n}, won ${bestGame[1].wins} ${bestGame[1].wins === 1 ? "time" : "times"}.` : `Best game ${n}, ${bestGame[1].pts} points.`);
    }
    mine = { place: myRow.rank, ordinal: ordinal(myRow.rank), text: parts.join(" ") };
  }

  // Neighbouring weeks (only weeks that have results)
  // Nearest finished week before / after this one, skipping weeks nobody played.
  const finished = ctx.leagues?.previous ?? [];
  const prev = finished.filter((w) => w.startDate < monday).sort((a, b) => (a.startDate < b.startDate ? 1 : -1))[0];
  const next = finished.filter((w) => w.startDate > monday).sort((a, b) => (a.startDate < b.startDate ? -1 : 1))[0];
  const currentMonday = mondayOf(ctx.todayDate);

  return {
    id: weekIdOf(monday),
    number: isoWeek(monday),
    startDate: monday,
    endDate: sunday,
    label: formatDateRangeLabel(monday, sunday),
    final: core.final,
    prevId: prev ? weekIdOf(prev.startDate) : null,
    nextId: next ? weekIdOf(next.startDate) : null,
    nextIsCurrent: !next && monday < currentMonday,
    standings: rows,
    champions,
    championPoints: top?.points ?? 0,
    tie,
    headline,
    grid,
    gameWinners: gw,
    turningPoint:
      top && !tie
        ? turningPoint(core, top.player.id, names)
        : top
          ? champions.length > 1
            ? `${peopleList(levelRows.map((r) => r.player.name))} were level at the top at the end.`
            : `${peopleList(levelRows.map((r) => r.player.name))} were level at the top at the end. ${top.player.name} won the tie-break on game wins.`
          : "",
    records: records(core, ctx),
    mine,
  };
}

export { daysWonOf, ordinalLower };
