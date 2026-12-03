import { NextRequest, NextResponse } from "next/server";
import { adminCookieName, createAdminToken } from "@/lib/admin-auth";
import {
  createRoom,
  getAllPlayers,
  getRoomSettings,
  getTodayDate,
  isValidRoomCodeFormat,
  legacyRoomCode,
  normalizeRoomCode,
  roomExists,
} from "@/lib/db";
import { ACTIVE_GAME_SLUGS, activeGamesFor } from "@/lib/constants";
import { GameSlug } from "@/lib/types";
import { clientIp, createLimiter, failedRoomLookups as failedJoins } from "@/lib/rate-limit";
import { ROOM_COOKIE } from "@/lib/room";

export const dynamic = "force-dynamic";

const createdRooms = createLimiter({ max: 5, windowMs: 60 * 60 * 1000 });

const cookieOpts = (maxAge: number, httpOnly: boolean) => ({
  httpOnly,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge,
});

async function preview(code: string) {
  const [settings, players] = await Promise.all([getRoomSettings(code), getAllPlayers(code)]);
  return {
    code,
    name: settings.name,
    players: players.map((p) => ({ id: p.id, name: p.name, color: p.color })),
    activeGames: activeGamesFor(settings, getTodayDate()),
  };
}

function lookupCode(raw: unknown): string | null {
  const code = normalizeRoomCode(String(raw ?? ""));
  return isValidRoomCodeFormat(code) || code === legacyRoomCode() ? code : null;
}

export async function GET(req: NextRequest) {
  try {
    // The server decides which code is the original league's, so clients never hardcode it.
    if (new URL(req.url).searchParams.get("legacy") === "1") return NextResponse.json({ code: legacyRoomCode() });
    const ip = clientIp(req);
    if (failedJoins.isLimited(ip)) return NextResponse.json({ error: "Too many attempts. Try again later." }, { status: 429 });
    const code = lookupCode(new URL(req.url).searchParams.get("code"));
    if (!code || !(await roomExists(code))) {
      failedJoins.record(ip);
      return NextResponse.json({ error: "unknown-room" }, { status: 404 });
    }
    return NextResponse.json(await preview(code));
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const ip = clientIp(req);

    if (body.action === "join") {
      if (failedJoins.isLimited(ip)) {
        return NextResponse.json({ error: "Too many attempts. Try again later." }, { status: 429 });
      }
      const code = lookupCode(body.code);
      if (!code || !(await roomExists(code))) {
        failedJoins.record(ip);
        return NextResponse.json({ error: "unknown-room" }, { status: 404 });
      }
      const res = NextResponse.json(await preview(code));
      res.cookies.set(ROOM_COOKIE, code, cookieOpts(365 * 24 * 60 * 60, false));
      return res;
    }

    if (body.action === "create") {
      if (createdRooms.isLimited(ip)) {
        return NextResponse.json({ error: "Too many rooms created. Try again later." }, { status: 429 });
      }
      const name = String(body.name ?? "").trim();
      if (name.length < 1 || name.length > 40) {
        return NextResponse.json({ error: "Room name must be 1 to 40 characters." }, { status: 400 });
      }
      const names: string[] = Array.isArray(body.players) ? body.players.map((n: unknown) => String(n ?? "").trim()) : [];
      if (names.length < 2 || names.length > 12) {
        return NextResponse.json({ error: "Add between 2 and 12 players." }, { status: 400 });
      }
      if (names.some((n) => n.length < 1 || n.length > 40)) {
        return NextResponse.json({ error: "Player names must be 1 to 40 characters." }, { status: 400 });
      }
      if (new Set(names.map((n) => n.toLowerCase())).size !== names.length) {
        return NextResponse.json({ error: "Player names must be different." }, { status: 400 });
      }
      const disabledSlugs: GameSlug[] = Array.isArray(body.disabledGames)
        ? body.disabledGames.map((g: unknown) => String(g)).filter((g: string) => ACTIVE_GAME_SLUGS.includes(g as GameSlug))
        : [];
      createdRooms.record(ip);
      const { code, pin } = await createRoom(name, names, disabledSlugs);
      const players = (await getAllPlayers(code)).map((p) => ({ id: p.id, name: p.name, color: p.color }));
      const token = createAdminToken(code);
      const res = NextResponse.json({ code, pin, room: { name, players } });
      res.cookies.set(ROOM_COOKIE, code, cookieOpts(365 * 24 * 60 * 60, false));
      res.cookies.set(adminCookieName(code), token.value, cookieOpts(token.maxAgeSeconds, true));
      return res;
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Server error" }, { status: 500 });
  }
}
