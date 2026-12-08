import type { DailyGameStanding, Player, PlayerStandingRow, Submission } from "@/lib/types";
import { addDays, listDatesInRange, mondayOf, resolveDatePeriod } from "../dates";
import { calculateAllDailyStandings, calculateLeagueStandings } from "../engine";
import type { R2Context, R2PlayerRef, R2StandingRow } from "./types";

export const DOW = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];
export const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export function initialsOf(p: Pick<Player, "name" | "avatarInitials">): string {
  return (p.avatarInitials || p.name.slice(0, 1)).toUpperCase();
}

export function refOf(p: Player): R2PlayerRef {
  return { id: p.id, name: p.name, initials: initialsOf(p), color: p.color };
}

export function nameList(names: string[]): string {
  return names.length <= 1 ? names[0] ?? "" : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/** Player names for a sentence: up to `cap` (2) read out, the rest become "and N others" ("Alex, Maya and 3 others"). */
export function peopleList(names: string[], cap = 2): string {
  if (names.length <= cap) return nameList(names);
  const rest = names.length - cap;
  return `${names.slice(0, cap).join(", ")} and ${rest} ${rest === 1 ? "other" : "others"}`;
}

const NUM_WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
/** "five" for 0-10, digits above. */
export function numWord(n: number): string {
  return n >= 0 && n <= 10 ? NUM_WORDS[n] : String(n);
}

/**
 * Names for a tie: up to `cap` (2) names read out ("Alex and Maya"); more than that become a count ("Five players").
 * `joint` tells the caller whether the subject is plural, so it can pick "has" / "have each".
 */
export function tieNames(names: string[], cap = 2): { text: string; plural: boolean } {
  if (names.length <= cap) return { text: nameList(names), plural: names.length > 1 };
  const w = numWord(names.length);
  return { text: `${w.charAt(0).toUpperCase()}${w.slice(1)} players`, plural: true };
}

/** A place with the tie mark: "=1" when shared, "1" when not. */
export const placeMark = (place: number, tied: boolean): string => (tied ? `=${place}` : String(place));

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

export function ordinalLower(n: number): string {
  const v = n % 100;
  const suffix = v >= 11 && v <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th";
  return `${n}${suffix}`;
}

export interface DayCell {
  date: string;
  /** 0 = Monday */
  index: number;
  state: "past" | "today" | "future";
  /** Points per player id (counted games only). */
  points: Record<string, number>;
  /** Day place per player who posted anything that day (competition ranking on points). */
  places: Record<string, number>;
  /** Players who posted something that day. */
  played: string[];
  /** Day winners: place 1 with points > 0. */
  winners: string[];
  /** Counted games per player that day. */
  counted: Record<string, number>;
}

export interface WeekCore {
  monday: string;
  sunday: string;
  /** Last day included in the standings (the Sunday for finished weeks, today otherwise). */
  end: string;
  final: boolean;
  days: DayCell[];
  rows: PlayerStandingRow[];
  daily: DailyGameStanding[];
}

/** Everything the league and week blocks need about one Monday-to-Sunday week. */
export function computeWeek(ctx: Pick<R2Context, "todayDate" | "players" | "submissions" | "scope">, monday: string): WeekCore {
  const sunday = addDays(monday, 6);
  const final = sunday < ctx.todayDate;
  const end = final ? sunday : ctx.todayDate < monday ? monday : ctx.todayDate;
  const period = resolveDatePeriod("custom", ctx.todayDate, monday, end);
  const rows = calculateLeagueStandings(period, ctx.submissions, ctx.players, ctx.todayDate, ctx.scope);
  const daily = calculateAllDailyStandings(monday, end, ctx.submissions, ctx.players, ctx.todayDate, ctx.scope);
  const playerIds = new Set(ctx.players.map((p) => p.id));

  const days: DayCell[] = listDatesInRange(monday, sunday).map((date, index) => {
    const state: DayCell["state"] = date < ctx.todayDate ? "past" : date === ctx.todayDate ? "today" : "future";
    const points: Record<string, number> = {};
    const counted: Record<string, number> = {};
    const playedSet = new Set<string>();
    for (const dg of daily) {
      if (dg.leagueDate !== date) continue;
      for (const r of dg.rankings) {
        playedSet.add(r.playerId);
        if (dg.status === "Qualified") {
          points[r.playerId] = (points[r.playerId] ?? 0) + r.leaguePoints;
          counted[r.playerId] = (counted[r.playerId] ?? 0) + 1;
        }
      }
    }
    for (const s of ctx.submissions) if (s.leagueDate === date && playerIds.has(s.playerId)) playedSet.add(s.playerId);
    const played = [...playedSet];
    const sorted = [...played].sort((a, b) => (points[b] ?? 0) - (points[a] ?? 0));
    const places: Record<string, number> = {};
    sorted.forEach((id, i) => {
      places[id] = i > 0 && (points[id] ?? 0) === (points[sorted[i - 1]] ?? 0) ? places[sorted[i - 1]] : i + 1;
    });
    const top = sorted.length ? points[sorted[0]] ?? 0 : 0;
    const winners = top > 0 ? sorted.filter((id) => (points[id] ?? 0) === top) : [];
    return { date, index, state, points, places, played, winners, counted };
  });

  return { monday, sunday, end, final, days, rows, daily };
}

/** Days won (Monday to Sunday), counting finished days only. */
export function daysWonOf(core: WeekCore, playerId: string): boolean[] {
  return core.days.map((d) => d.state === "past" && d.winners.includes(playerId));
}

export function standingRows(
  rows: PlayerStandingRow[],
  opts: { core?: WeekCore; meId?: string; filter?: (r: PlayerStandingRow) => boolean }
): R2StandingRow[] {
  const list = opts.filter ? rows.filter(opts.filter) : rows;
  return list.map((r) => {
    const played = r.gamesPlayed > 0;
    const days = opts.core ? daysWonOf(opts.core, r.player.id) : [];
    return {
      player: refOf(r.player),
      rank: r.rank,
      tied: played && list.some((o) => o !== r && o.gamesPlayed > 0 && o.rank === r.rank),
      points: played ? r.totalPoints : null,
      counted: r.qualifiedGamesPlayed,
      wins: r.firstPlaces,
      days,
      daysWon: days.filter(Boolean).length,
      you: r.player.id === opts.meId,
    };
  });
}

export { addDays, mondayOf };
export type { Submission };
