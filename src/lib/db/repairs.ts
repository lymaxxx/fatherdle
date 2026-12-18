import type { LeagueData } from "../types";

const DAY = 86400000;
const shift = (iso: string, days: number) => new Date(new Date(`${iso}T12:00:00Z`).getTime() + days * DAY).toISOString().slice(0, 10);

/**
 * GeoGuessr Daily shares carry the date in the sharer's locale, and older imports always read it as
 * day/month: a US "12/03/2026" (3 Dec) was stored as 12 Mar. Moves GeoGuessr results dated well before
 * the room's first result of any other game to the month/day reading, when that is a real date that
 * is not in the future. A result that would then clash with one already on that day is dropped.
 * Returns how many results changed.
 */
export function repairSwappedGeoguessrDates(data: LeagueData, today: string): number {
  const others = data.submissions.filter((s) => s.gameSlug !== "geoguessr").map((s) => s.leagueDate).sort();
  if (others.length === 0) return 0;
  const floor = shift(others[0], -14);
  let changed = 0;
  const drop = new Set<string>();
  for (const s of data.submissions) {
    if (s.gameSlug !== "geoguessr" || s.leagueDate >= floor) continue;
    const [y, m, d] = s.leagueDate.split("-");
    if (parseInt(d, 10) > 12) continue;
    const swapped = `${y}-${d}-${m}`;
    const check = new Date(`${swapped}T12:00:00Z`);
    if (Number.isNaN(check.getTime()) || check.toISOString().slice(0, 10) !== swapped) continue;
    if (swapped > today || swapped < floor) continue;
    const clash = data.submissions.some(
      (x) => x !== s && x.gameSlug === "geoguessr" && x.playerId === s.playerId && x.leagueDate === swapped
    );
    if (clash) drop.add(s.id);
    else {
      if (s.submittedAt.startsWith(s.leagueDate)) s.submittedAt = swapped + s.submittedAt.slice(10);
      s.leagueDate = swapped;
    }
    changed++;
  }
  if (drop.size) data.submissions = data.submissions.filter((s) => !drop.has(s.id));
  return changed;
}

/**
 * Chat imports used to read ambiguous WhatsApp dates as day/month, but the exports are month/day, so
 * some imported results sit on swapped days (5 Nov stored as 11 May). Imported results are the ones
 * stamped with the placeholder time 12:00:00.000Z. One is moved only when its stored day is outside
 * the league's life (before `start` or after `today`) and the swapped day is inside it, so results
 * that were read correctly are never touched. A move that would clash with a result already on that
 * day for the same player and game drops the misdated copy instead. Returns how many changed.
 */
export function repairSwappedImportDates(data: LeagueData, start: string, today: string): number {
  let changed = 0;
  const drop = new Set<string>();
  for (const s of data.submissions) {
    if (!s.submittedAt.endsWith("T12:00:00.000Z")) continue;
    if (s.leagueDate >= start && s.leagueDate <= today) continue;
    const [y, m, d] = s.leagueDate.split("-");
    if (parseInt(d, 10) > 12) continue;
    const swapped = `${y}-${d}-${m}`;
    const check = new Date(`${swapped}T12:00:00Z`);
    if (Number.isNaN(check.getTime()) || check.toISOString().slice(0, 10) !== swapped) continue;
    if (swapped < start || swapped > today) continue;
    const clash = data.submissions.some(
      (x) => x !== s && !drop.has(x.id) && x.gameSlug === s.gameSlug && x.playerId === s.playerId && x.leagueDate === swapped
    );
    if (clash) drop.add(s.id);
    else {
      s.leagueDate = swapped;
      s.submittedAt = `${swapped}T12:00:00.000Z`;
      delete s.syncId;
    }
    changed++;
  }
  if (drop.size) data.submissions = data.submissions.filter((s) => !drop.has(s.id));
  return changed;
}

/**
 * MapTap shares only say "December 5": the old import took the year from the (misread) send date and,
 * when that looked more than six months early, used the year before, so results landed in Dec 2025.
 * Imported MapTap results dated before `start` move to the same day one year later when that falls
 * inside the league's life. A clash with a result already there drops the misdated copy.
 */
export function repairLastYearMaptap(data: LeagueData, start: string, today: string): number {
  let changed = 0;
  const drop = new Set<string>();
  for (const s of data.submissions) {
    // MapTap is the known case; any other imported result a year early is just as impossible.
    if (!s.submittedAt.endsWith("T12:00:00.000Z") || s.leagueDate >= start) continue;
    const next = `${parseInt(s.leagueDate.slice(0, 4), 10) + 1}${s.leagueDate.slice(4)}`;
    if (next < start || next > today) continue;
    const clash = data.submissions.some(
      (x) => x !== s && !drop.has(x.id) && x.gameSlug === s.gameSlug && x.playerId === s.playerId && x.leagueDate === next
    );
    if (clash) drop.add(s.id);
    else {
      s.leagueDate = next;
      s.submittedAt = `${next}T12:00:00.000Z`;
      delete s.syncId;
    }
    changed++;
  }
  if (drop.size) data.submissions = data.submissions.filter((s) => !drop.has(s.id));
  return changed;
}
