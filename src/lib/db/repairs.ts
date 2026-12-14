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
