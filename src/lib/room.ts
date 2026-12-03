import { NextResponse } from "next/server";
import { isValidRoomCodeFormat, legacyRoomCode, normalizeRoomCode, roomExists } from "@/lib/db";

export const ROOM_HEADER = "x-fatherdle-room";
export const ROOM_COOKIE = "fatherdle_room";

export class RoomError extends Error {
  constructor(public kind: "no-room" | "unknown-room") {
    super(kind);
    this.name = "RoomError";
  }
  get status(): number {
    return this.kind === "no-room" ? 401 : 404;
  }
}

function cookieValue(header: string | null, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return undefined;
}

/** The room code a request names (header, then cookie, then ?room=), uppercased; undefined if none. */
export function requestedRoom(req: Request): string | undefined {
  let url: URL | null = null;
  try {
    url = new URL(req.url);
  } catch {
    /* ignore */
  }
  const raw =
    req.headers.get(ROOM_HEADER) ||
    cookieValue(req.headers.get("cookie"), ROOM_COOKIE) ||
    url?.searchParams.get("room") ||
    "";
  const code = normalizeRoomCode(raw);
  return code || undefined;
}

/**
 * Resolves and validates the room for a request. With no room named at all it falls back to the
 * legacy room so the pre-rooms client keeps working. Throws RoomError (401 no-room / 404 unknown-room).
 */
export async function roomFromRequest(req: Request): Promise<string> {
  const code = requestedRoom(req);
  if (!code) return legacyRoomCode();
  if (!isValidRoomCodeFormat(code) && code !== legacyRoomCode()) throw new RoomError("unknown-room");
  if (!(await roomExists(code))) throw new RoomError("unknown-room");
  return code;
}

/** Maps a RoomError to its JSON response, or null for any other error. */
export function roomErrorResponse(err: unknown): NextResponse | null {
  if (err instanceof RoomError) return NextResponse.json({ error: err.kind }, { status: err.status });
  return null;
}
