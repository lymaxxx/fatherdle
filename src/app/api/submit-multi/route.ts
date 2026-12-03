import { NextRequest, NextResponse } from "next/server";
import {
  deleteSubmissionBySyncId,
  getAllPlayers,
  getRoomSettings,
  getTodayDate,
  isValidRoomCodeFormat,
  legacyRoomCode,
  normalizeRoomCode,
  roomExists,
  upsertSubmissionIfNew,
} from "@/lib/db";
import { isGameEnabled, gameOf } from "@/lib/constants";
import { parseMultiGamePaste } from "@/lib/parsers";
import { clientIp, createLimiter, failedRoomLookups } from "@/lib/rate-limit";
import { submissionInputFrom, syncIdOf } from "@/lib/sync";

export const dynamic = "force-dynamic";

const MAX_TARGETS = 10;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const calls = createLimiter({ max: 30, windowMs: 60 * 1000 });

class TooManyLookups extends Error {}

export type MultiStatus = "saved" | "duplicate" | "game-off" | "unknown-player" | "unknown-room";

interface Target {
  room: string;
  playerId: string;
}

function parseTargets(raw: unknown): Target[] | string {
  if (!Array.isArray(raw) || raw.length === 0) return "Choose at least one room.";
  if (raw.length > MAX_TARGETS) return `At most ${MAX_TARGETS} rooms at once.`;
  const seen = new Set<string>();
  const out: Target[] = [];
  for (const t of raw) {
    const room = normalizeRoomCode(String(t?.room ?? ""));
    const playerId = String(t?.playerId ?? "");
    if (seen.has(room)) continue; // one target per room
    seen.add(room);
    out.push({ room, playerId });
  }
  return out;
}

async function resolveRoom(code: string, ip: string) {
  if (failedRoomLookups.isLimited(ip)) throw new TooManyLookups();
  if (!(isValidRoomCodeFormat(code) || code === legacyRoomCode()) || !(await roomExists(code))) {
    failedRoomLookups.record(ip);
    return null;
  }
  return { code, settings: await getRoomSettings(code), players: await getAllPlayers(code) };
}

/**
 * POST /api/submit-multi
 *   { rawText, targets:[{room, playerId}], leagueDate?, isLate? }  parse once, save to every room
 *   { action:"delete-sync", syncId, targets }                       remove that result in every room
 */
export async function POST(req: NextRequest) {
  try {
    const ip = clientIp(req);
    calls.record(ip);
    if (calls.isLimited(ip)) {
      return NextResponse.json({ error: "Too many requests. Try again in a minute." }, { status: 429 });
    }
    const body = await req.json();
    const targets = parseTargets(body.targets);
    if (typeof targets === "string") return NextResponse.json({ error: targets }, { status: 400 });

    if (body.action === "delete-sync") {
      const syncId = String(body.syncId || "");
      if (!/^[0-9a-f]{64}$/.test(syncId)) return NextResponse.json({ error: "syncId is required." }, { status: 400 });
      const results = [];
      for (const t of targets) {
        const r = await resolveRoom(t.room, ip);
        if (!r) {
          results.push({ room: t.room, status: "unknown-room" });
          continue;
        }
        if (!r.players.some((p) => p.id === t.playerId)) {
          results.push({ room: t.room, roomName: r.settings.name, status: "unknown-player" });
          continue;
        }
        const removed = await deleteSubmissionBySyncId(t.room, syncId, t.playerId);
        results.push({ room: t.room, roomName: r.settings.name, status: removed ? "deleted" : "not-found" });
      }
      return NextResponse.json({ results });
    }

    const rawText = String(body.rawText ?? "");
    const { parsed, unrecognisedBlocks } = parseMultiGamePaste(rawText);
    if (parsed.length === 0) {
      return NextResponse.json(
        { error: "Could not recognise any supported game results.", unrecognisedBlocks },
        { status: 400 }
      );
    }
    const requestedDate = String(body.leagueDate || "");
    const date = DATE_RE.test(requestedDate) ? requestedDate : getTodayDate();
    const isLate = Boolean(body.isLate);

    const results: Array<{
      room: string;
      roomName?: string;
      game: string;
      gameName: string;
      status: MultiStatus;
      syncId?: string;
    }> = [];
    for (const t of targets) {
      const r = await resolveRoom(t.room, ip);
      for (const item of parsed) {
        const base = { room: t.room, game: item.gameSlug, gameName: gameOf(item.gameSlug).name };
        if (!r) {
          results.push({ ...base, status: "unknown-room" });
          continue;
        }
        const named = { ...base, roomName: r.settings.name };
        if (!r.players.some((p) => p.id === t.playerId)) {
          results.push({ ...named, status: "unknown-player" });
          continue;
        }
        if (!isGameEnabled(r.settings, item.gameSlug, date)) {
          results.push({ ...named, status: "game-off" });
          continue;
        }
        const out = await upsertSubmissionIfNew(t.room, submissionInputFrom(t.playerId, item, date, isLate));
        results.push({ ...named, status: out.status, syncId: syncIdOf(out.submission) });
      }
    }
    if (results.length > 0 && results.every((r) => r.status === "unknown-player")) {
      return NextResponse.json({ error: "That player doesn't belong to the chosen room.", results }, { status: 400 });
    }
    return NextResponse.json({ results, unrecognisedBlocks });
  } catch (err: unknown) {
    if (err instanceof TooManyLookups) {
      return NextResponse.json({ error: "Too many attempts. Try again later." }, { status: 429 });
    }
    console.error("Error in POST /api/submit-multi:", err);
    return NextResponse.json({ error: err instanceof Error ? err.message : "Internal server error" }, { status: 500 });
  }
}
