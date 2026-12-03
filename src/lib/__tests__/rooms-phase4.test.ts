import { afterAll, beforeEach, describe, expect, it } from "vitest";
import fs from "fs";
import os from "os";
import path from "path";
import { NextRequest } from "next/server";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "fatherdle-p4-"));
process.env.FATHERDLE_DATA_DIR = tmp;
process.env.FATHERDLE_SEED = "none";
process.env.FATHERDLE_TODAY = "2026-11-12";
delete process.env.FATHERDLE_DEMO;
delete process.env.FATHERDLE_ADMIN_PASSWORD;

const db = await import("../db");
const { createAdminToken, adminCookieName } = await import("../admin-auth");
const { failedRoomLookups } = await import("../rate-limit");
const { roomFromRequest, RoomError } = await import("../room");
const { activeGamesFor, isGameEnabled } = await import("../constants");
const { addDays } = await import("../analytics/dates");
const league = await import("../../app/api/league/route");
const multi = await import("../../app/api/submit-multi/route");
const rooms = await import("../../app/api/rooms/route");
const admin = await import("../../app/api/admin/route");

beforeEach(() => {
  db.resetRoomCaches();
  failedRoomLookups.reset();
  fs.rmSync(path.join(tmp, "rooms"), { recursive: true, force: true });
});
afterAll(() => fs.rmSync(tmp, { recursive: true, force: true }));

const WORDLE = (n: number) => `Wordle 1,974 ${n}/6\n\n⬛⬛⬛⬛⬛\n🟩🟩🟩🟩🟩`;
const req = (url: string, init: { body?: unknown; room?: string; cookie?: string } = {}) =>
  new NextRequest(`http://x${url}`, {
    method: init.body ? "POST" : "GET",
    headers: {
      "content-type": "application/json",
      ...(init.room ? { "x-fatherdle-room": init.room } : {}),
      ...(init.cookie ? { cookie: init.cookie } : {}),
    },
    ...(init.body ? { body: JSON.stringify(init.body) } : {}),
  });

describe("secrets", () => {
  it("never appear in admin responses", async () => {
    const r = await db.createRoom("Secret", ["Ann", "Bob"]);
    const cookie = `${adminCookieName(r.code)}=${createAdminToken(r.code).value}`;
    const get = await (await admin.GET(req("/api/admin", { room: r.code, cookie }))).json();
    expect(get.authed).toBe(true);
    expect(get.room.name).toBe("Secret");
    const login = await (await admin.POST(req("/api/admin", { room: r.code, body: { action: "login", pin: r.pin } }))).json();
    const upd = await (await admin.POST(req("/api/admin", { room: r.code, cookie, body: { action: "update-room", name: "S2" } }))).json();
    for (const json of [get, login, upd]) {
      const text = JSON.stringify(json);
      expect(text).not.toContain("adminPinHash");
      expect(text).not.toContain("pinSalt");
    }
    const lg = JSON.stringify(await (await league.GET(req("/api/league", { room: r.code }))).json());
    expect(lg).not.toContain("adminPinHash");
    expect(lg).not.toContain("pinSalt");
    expect(JSON.stringify(db.publicRoomSettings(await db.getRoomSettings(r.code)))).not.toContain("Hash");
  });
});

describe("failed room lookups", () => {
  it("rate-limit roomFromRequest to 429 after repeated misses", async () => {
    const miss = () => roomFromRequest(req("/api/league", { room: "ZZZZ" }));
    for (let i = 0; i < 11; i++) await expect(miss()).rejects.toMatchObject({ kind: "unknown-room" });
    const err = await miss().catch((e) => e);
    expect(err).toBeInstanceOf(RoomError);
    expect(err.status).toBe(429);
    const res = await multi.POST(req("/api/submit-multi", { body: { rawText: WORDLE(3), targets: [{ room: "ZZZZ", playerId: "x" }] } }));
    expect(res.status).toBe(429);
  });
  it("submit-multi misses count too", async () => {
    for (let i = 0; i < 11; i++) {
      await multi.POST(req("/api/submit-multi", { body: { rawText: WORDLE(3), targets: [{ room: "ZZZZ", playerId: "x" }] } }));
    }
    await expect(roomFromRequest(req("/api/league", { room: "ZZZZ" }))).rejects.toMatchObject({ kind: "rate-limited" });
  });
});

describe("disabling a game from tomorrow", () => {
  it("keeps today's standings and activeGames today", async () => {
    const r = await db.createRoom("Tmrw", ["Ann", "Bob"]);
    const players = await db.getAllPlayers(r.code);
    for (const [i, p] of players.entries()) {
      await db.upsertSubmission(r.code, {
        playerId: p.id, gameSlug: "wordle", leagueDate: "2026-11-12", puzzleId: "#1", rawText: `w${p.id}`,
        primaryValue: i + 2, secondaryValue: null, tertiaryValue: null, displayResult: `${i + 2}/6`,
        failed: false, metadataJson: "{}", isLate: false, isCorrected: false,
      });
    }
    const url = "/api/league?preset=custom&start=2026-11-12&end=2026-11-12";
    const before = await (await league.GET(req(url, { room: r.code }))).json();
    const tomorrow = addDays("2026-11-12", 1);
    await db.updateRoomSettings(r.code, { disabledGames: [{ slug: "wordle", from: tomorrow }] });
    const after = await (await league.GET(req(url, { room: r.code }))).json();
    expect(after.stats.standings.map((s: { totalPoints: number }) => s.totalPoints)).toEqual(
      before.stats.standings.map((s: { totalPoints: number }) => s.totalPoints)
    );
    expect(after.room.activeGames).toContain("wordle");
    const s = await db.getRoomSettings(r.code);
    expect(isGameEnabled(s, "wordle", tomorrow)).toBe(false);
    expect(activeGamesFor(s, tomorrow)).not.toContain("wordle");
  });
});

describe("paste with a foreign player", () => {
  it("is a 400 for /api/league paste and submit-multi", async () => {
    const a = await db.createRoom("A", ["Ann", "Bob"]);
    const b = await db.createRoom("B", ["Cy", "Di"]);
    const foreign = (await db.getAllPlayers(b.code))[0].id;
    const res = await league.POST(req("/api/league", { room: a.code, body: { action: "paste", playerId: foreign, rawPaste: WORDLE(3) } }));
    expect(res.status).toBe(400);
    const m = await multi.POST(req("/api/submit-multi", { body: { rawText: WORDLE(3), targets: [{ room: a.code, playerId: foreign }] } }));
    expect(m.status).toBe(400);
    expect(await db.getSubmissionsInRange(a.code, "2000-01-01", "2099-01-01")).toHaveLength(0);
    const own = (await db.getAllPlayers(a.code))[0].id;
    const ok = await league.POST(req("/api/league", { room: a.code, body: { action: "paste", playerId: own, rawPaste: WORDLE(3) } }));
    expect(ok.status).toBe(200);
  });
});

describe("create with disabledGames", () => {
  it("writes them into the new room in one call", async () => {
    const res = await rooms.POST(req("/api/rooms", { body: { action: "create", name: "Pick", players: ["Ann", "Bob"], disabledGames: ["wordle", "flagle", "nope", "constructor"] } }));
    expect(res.status).toBe(200);
    const json = await res.json();
    const s = await db.getRoomSettings(json.code);
    expect(s.disabledGames.map((d) => d.slug).sort()).toEqual(["flagle", "wordle"]);
    expect(isGameEnabled(s, "wordle", "2026-11-12")).toBe(false);
    expect(res.headers.get("set-cookie")).toContain(`fatherdle_admin_${json.code}=`);
    const info = await (await rooms.GET(req(`/api/rooms?code=${json.code}`))).json();
    expect(info.activeGames).not.toContain("wordle");
    expect(info.activeGames).toContain("huedle");
    const legacy = await (await rooms.GET(req("/api/rooms?legacy=1"))).json();
    expect(legacy).toEqual({ code: "DADS" });
  });
});
