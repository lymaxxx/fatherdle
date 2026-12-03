import { NextResponse } from "next/server";
import { isValidRoomCodeFormat, legacyRoomCode, normalizeRoomCode, roomExists } from "@/lib/db";
import { clientIp, failedRoomLookups } from "@/lib/rate-limit";

export const ROOM_HEADER = "x-fatherdle-room";
export const ROOM_COOKIE = "fatherdle_room";

export class RoomError extends Error {
  constructor(public kind: "no-room" | "unknown-room" | "rate-limited") {
    super(kind);
    this.name = "RoomError";
  }
  get status(): number {
    return this.kind === "no-room" ? 401 : this.kind === "rate-limited" ? 429 : 404;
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
 * legacy room so the pre-rooms client keeps working. Throws RoomError (401 no-room / 404 unknown-room / 429 too many failed lookups).
 */
export async function roomFromRequest(req: Request): Promise<string> {
  const code = requestedRoom(req);
  if (!code) return legacyRoomCode();
  const ip = clientIp(req);
  if (failedRoomLookups.isLimited(ip)) throw new RoomError("rate-limited");
  if ((!isValidRoomCodeFormat(code) && code !== legacyRoomCode()) || !(await roomExists(code))) {
    failedRoomLookups.record(ip);
    throw new RoomError("unknown-room");
  }
  return code;
}

/** Maps a RoomError to its JSON response, or null for any other error. */
export function roomErrorResponse(err: unknown): NextResponse | null {
  if (err instanceof RoomError) return NextResponse.json({ error: err.kind }, { status: err.status });
  return null;
}
