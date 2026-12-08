// Pure helpers for the room gate (join by code / create a room), shared by the v1 and r2 gates.
import { ROOM_CODE_LENGTH, sanitizeCodeInput } from "@/lib/client/rooms";

export const MAX_PLAYERS = 12;
export const MIN_PLAYERS = 2;

/**
 * What typing `raw` into box `i` does to the 4-box room code: the new code and the box to focus next.
 * Empty `raw` deletes box i; look-alike or invalid characters are ignored; a pasted run fills several boxes.
 */
export function typeIntoCode(value: string, i: number, raw: string): { code: string; focus: number } | null {
  if (raw === "") return { code: value.slice(0, i) + value.slice(i + 1), focus: i };
  const chars = sanitizeCodeInput(raw.length > 2 ? raw : raw.slice(-1));
  if (!chars) return null;
  const code = sanitizeCodeInput(value.slice(0, i) + chars + value.slice(i + 1));
  return { code, focus: Math.min(i + chars.length, ROOM_CODE_LENGTH - 1) };
}

/** The first problem with the "name and players" step of the create wizard, or "". */
export function roomSetupError(roomName: string, names: string[]): string {
  const filled = names.map((n) => n.trim()).filter(Boolean);
  const dupe = new Set(filled.map((n) => n.toLowerCase())).size !== filled.length;
  if (!roomName.trim()) return "Give the room a name.";
  if (filled.length < MIN_PLAYERS) return "Add at least 2 players.";
  if (dupe) return "Player names must be different.";
  return "";
}
