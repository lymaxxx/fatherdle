// Pure helpers for pasting results (shared by the v1 and r2 paste modals).
import type { Membership } from "@/lib/client/rooms";

export interface MultiResult {
  room: string;
  roomName?: string;
  game: string;
  gameName: string;
  status: "saved" | "duplicate" | "game-off" | "unknown-player" | "unknown-room";
}

/** "A", "A and B", "A, B and C". */
export const joinList = (xs: string[]) =>
  xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`;

export interface PasteSummary {
  saved: number;
  /** Rooms that got at least one new result, in order. */
  savedRooms: string[];
  notes: string[];
  problems: string[];
  text: string;
  gameOffEverywhere: boolean;
}

/** "Saved to Dads and Work · Flagle skipped in Work (not tracked)" */
export function summarise(results: MultiResult[], multi: boolean): PasteSummary {
  const savedRooms: string[] = [];
  let saved = 0;
  const skipped = new Map<string, string[]>(); // room -> game names
  const dupes = new Map<string, string[]>();
  const problems: string[] = [];
  for (const r of results) {
    const room = r.roomName ?? r.room;
    if (r.status === "saved") {
      saved++;
      if (!savedRooms.includes(room)) savedRooms.push(room);
    } else if (r.status === "duplicate") dupes.set(room, [...(dupes.get(room) ?? []), r.gameName]);
    else if (r.status === "game-off") skipped.set(room, [...(skipped.get(room) ?? []), r.gameName]);
    else problems.push(`${room}: couldn't find your player`);
  }
  const notes: string[] = [];
  skipped.forEach((games, room) => notes.push(`${joinList(games)} skipped in ${room} (not tracked)`));
  dupes.forEach((games, room) => notes.push(`${joinList(games)} already saved in ${room}`));
  const head = saved
    ? multi
      ? `Saved to ${joinList(savedRooms)}`
      : `Saved ${saved} ${saved === 1 ? "result" : "results"}`
    : "Nothing new saved";
  const gameOffEverywhere = saved === 0 && skipped.size > 0 && dupes.size === 0 && problems.length === 0;
  return { saved, savedRooms, notes, problems, text: [head, ...notes, ...problems].join(" · "), gameOffEverywhere };
}

/** Other rooms a paste can also go to: only when pasting as your own player, and only rooms with a player picked. */
export function otherRoomsFor(
  memberships: Membership[],
  activeRoom: string,
  isOwn: boolean
): Membership[] {
  return isOwn ? memberships.filter((m) => m.code !== activeRoom && m.playerId) : [];
}

export interface PasteTarget {
  room: string;
  playerId: string;
}

/** The /api/submit-multi targets: the active room first, then each other room that isn't switched off. */
export function buildTargets(
  activeRoom: string,
  selectedPlayerId: string,
  otherRooms: Membership[],
  skipRooms: string[]
): PasteTarget[] {
  return [
    { room: activeRoom, playerId: selectedPlayerId },
    ...otherRooms.filter((m) => !skipRooms.includes(m.code)).map((m) => ({ room: m.code, playerId: m.playerId })),
  ];
}

/** Per room: how many of this paste's results were saved, skipped (game off) or already there. */
export function perRoomOutcome(results: MultiResult[]): Array<{ room: string; name: string; saved: number; skipped: number; duplicate: number; problem: boolean }> {
  const out = new Map<string, { room: string; name: string; saved: number; skipped: number; duplicate: number; problem: boolean }>();
  for (const r of results) {
    const row = out.get(r.room) ?? { room: r.room, name: r.roomName ?? r.room, saved: 0, skipped: 0, duplicate: 0, problem: false };
    if (r.status === "saved") row.saved++;
    else if (r.status === "game-off") row.skipped++;
    else if (r.status === "duplicate") row.duplicate++;
    else row.problem = true;
    out.set(r.room, row);
  }
  return [...out.values()];
}
