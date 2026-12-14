import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_COOKIE,
  adminCookieName,
  hasAdminSession,
  checkAdminPassword,
  createAdminToken,
  hasOwnerOverride,
} from "@/lib/admin-auth";
import { roomErrorResponse, roomFromRequest } from "@/lib/room";
import { clientIp, createLimiter } from "@/lib/rate-limit";
import {
  createPlayer,
  getAllPlayers,
  importChatResults,
  resultKeys,
  checkRoomPin,
  getRoomSettings,
  mergePlayers,
  publicRoomSettings,
  resyncFromLegacy,
  legacyRoomCode,
  resetRoomPin,
  updateRoomSettings,
  playerSubmissionCounts,
  removePlayer,
  updatePlayer,
} from "@/lib/db";
import { GAMES } from "@/lib/constants";
import { GameSlug } from "@/lib/types";

export const dynamic = "force-dynamic";

const isAdmin = (req: NextRequest, room: string) => hasAdminSession(req.cookies, room);

const failedLogins = createLimiter({ max: 10, windowMs: 10 * 60 * 1000 });

/** Room PIN, or the global password for rooms without a PIN (legacy) / the site-owner override. */
async function loginOk(room: string, secret: string): Promise<boolean> {
  if (await checkRoomPin(room, secret)) return true;
  const settings = await getRoomSettings(room);
  if (settings.adminPinHash === null || hasOwnerOverride()) return checkAdminPassword(secret);
  return false;
}

async function playersWithCounts(room: string) {
  const [players, counts] = await Promise.all([getAllPlayers(room), playerSubmissionCounts(room)]);
  return players.map((p) => ({ ...p, submissions: counts[p.id] || 0 }));
}

export async function GET(req: NextRequest) {
  try {
    const room = await roomFromRequest(req);
    if (!isAdmin(req, room)) return NextResponse.json({ authed: false });
    const withKeys = new URL(req.url).searchParams.get("keys") === "1";
    return NextResponse.json({
      authed: true,
      players: await playersWithCounts(room),
      room: publicRoomSettings(await getRoomSettings(room)),
      ...(withKeys ? { resultKeys: await resultKeys(room) } : {}),
    });
  } catch (err) {
    const mapped = roomErrorResponse(err);
    if (mapped) return mapped;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const room = await roomFromRequest(req);
    const body = await req.json();

    if (body.action === "login") {
      const ip = clientIp(req);
      if (failedLogins.isLimited(ip)) {
        return NextResponse.json({ error: "Too many attempts. Try again later." }, { status: 429 });
      }
      if (!(await loginOk(room, String(body.pin ?? body.password ?? "").trim()))) {
        failedLogins.record(ip);
        await new Promise((r) => setTimeout(r, 600)); // slow down guessing
        return NextResponse.json({ error: "Wrong PIN." }, { status: 401 });
      }
      const token = createAdminToken(room);
      const res = NextResponse.json({
        authed: true,
        players: await playersWithCounts(room),
        room: publicRoomSettings(await getRoomSettings(room)),
      });
      res.cookies.set(adminCookieName(room), token.value, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: token.maxAgeSeconds,
      });
      return res;
    }

    if (body.action === "logout") {
      const res = NextResponse.json({ authed: false });
      res.cookies.set(adminCookieName(room), "", { path: "/", maxAge: 0 });
      res.cookies.set(ADMIN_COOKIE, "", { path: "/", maxAge: 0 }); // old name
      return res;
    }

    if (!isAdmin(req, room)) {
      return NextResponse.json({ error: "Admin login required." }, { status: 401 });
    }

    let result: Record<string, unknown> = {};
    switch (body.action) {
      case "add":
        await createPlayer(room, String(body.name || ""), body.color);
        break;
      case "update":
        await updatePlayer(room, String(body.playerId), { name: body.name, color: body.color });
        break;
      case "remove":
        result = await removePlayer(room, String(body.playerId));
        break;
      case "import-results": {
        const entries = Array.isArray(body.entries) ? body.entries : [];
        result = {
          ...(await importChatResults(
            room,
            entries.map((e: { player?: unknown; date?: unknown; text?: unknown; sentAt?: unknown }) => ({
              player: String(e.player ?? ""),
              date: String(e.date ?? ""),
              text: String(e.text ?? ""),
              sentAt: typeof e.sentAt === "string" ? e.sentAt : undefined,
            })),
            Boolean(body.overwrite)
          )),
        };
        break;
      }
      case "merge":
        result = await mergePlayers(room, String(body.sourceId), String(body.targetId));
        break;
      case "update-room": {
        const patch: { name?: string; disabledGames?: { slug: GameSlug; from: string }[] } = {};
        if (body.name !== undefined) patch.name = String(body.name);
        if (Array.isArray(body.disabledGames)) {
          patch.disabledGames = body.disabledGames
            .filter(
              (d: { slug?: unknown; from?: unknown }) =>
                GAMES[d?.slug as GameSlug] && /^\d{4}-\d{2}-\d{2}$/.test(String(d?.from))
            )
            .map((d: { slug: GameSlug; from: string }) => ({ slug: d.slug, from: d.from }));
        }
        result = { room: publicRoomSettings(await updateRoomSettings(room, patch)) };
        break;
      }
      case "resync-legacy":
        if (room !== legacyRoomCode()) {
          return NextResponse.json({ error: "Resync only applies to the original league's room." }, { status: 400 });
        }
        result = await resyncFromLegacy(room);
        break;
      case "reset-pin":
        result = { pin: await resetRoomPin(room) };
        break;
      default:
        return NextResponse.json({ error: "Unknown action" }, { status: 400 });
    }
    return NextResponse.json({ ok: true, ...result, players: await playersWithCounts(room) });
  } catch (err) {
    const mapped = roomErrorResponse(err);
    if (mapped) return mapped;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 400 }
    );
  }
}
