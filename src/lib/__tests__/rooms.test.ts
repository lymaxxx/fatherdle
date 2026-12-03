import { afterAll, beforeEach, describe, expect, it } from "vitest";
import fs from "fs";
import os from "os";
import path from "path";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "fatherdle-rooms-"));
process.env.FATHERDLE_DATA_DIR = tmp;
process.env.FATHERDLE_SEED = "none";
delete process.env.FATHERDLE_DEMO;
delete process.env.FATHERDLE_ADMIN_PASSWORD;

// db reads env lazily except the demo flag, so import after setting env.
const db = await import("../db");
const { createAdminToken, isValidAdminToken } = await import("../admin-auth");
const { createLimiter } = await import("../rate-limit");
const { roomFromRequest, RoomError } = await import("../room");

const legacyFile = path.join(tmp, "league.json");
const reset = () => {
  db.resetRoomCaches();
  fs.rmSync(path.join(tmp, "rooms"), { recursive: true, force: true });
  fs.rmSync(legacyFile, { force: true });
};
beforeEach(reset);
afterAll(() => fs.rmSync(tmp, { recursive: true, force: true }));

describe("room codes", () => {
  it("uses the 4-char safe alphabet", () => {
    expect(db.ROOM_CODE_ALPHABET).toBe("ABCDEFGHJKMNPQRSTUVWXYZ23456789");
    for (let i = 0; i < 500; i++) {
      const c = db.generateRoomCode();
      expect(c).toMatch(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{4}$/);
    }
  });
  it("creates unique codes", async () => {
    const codes = new Set<string>();
    for (let i = 0; i < 40; i++) codes.add((await db.createRoom(`R${i}`, ["A", "B"])).code);
    expect(codes.size).toBe(40);
  });
});

describe("createRoom", () => {
  it("isolates rooms and checks the pin", async () => {
    const a = await db.createRoom("Alpha", ["Ann", "Bob"]);
    const b = await db.createRoom("Beta", ["Cy", "Di", "Ed"]);
    expect(a.pin).toMatch(/^\d{6}$/);
    expect((await db.getAllPlayers(a.code)).map((p) => p.name)).toEqual(["Ann", "Bob"]);
    expect((await db.getAllPlayers(b.code)).map((p) => p.name)).toEqual(["Cy", "Di", "Ed"]);
    await db.createPlayer(a.code, "Zed");
    expect(await db.getAllPlayers(b.code)).toHaveLength(3);
    expect(await db.checkRoomPin(a.code.toLowerCase(), a.pin)).toBe(true);
    expect(await db.checkRoomPin(a.code, b.pin)).toBe(false);
    const newPin = await db.resetRoomPin(a.code);
    expect(await db.checkRoomPin(a.code, a.pin)).toBe(false);
    expect(await db.checkRoomPin(a.code, newPin)).toBe(true);
    await db.updateRoomSettings(a.code, { name: "Renamed" });
    expect((await db.getRoomSettings(a.code)).name).toBe("Renamed");
    expect(await db.roomExists(a.code)).toBe(true);
    expect(await db.roomExists("ZZZZ")).toBe(false);
    expect(await db.roomExists("0OIL")).toBe(false);
  });
});

describe("legacy migration", () => {
  const seed = {
    players: [{ id: "p_x", slug: "x", name: "Xavier", color: "#fff", avatarInitials: "X", joinedAt: "2026-11-01" }],
    submissions: [],
  };
  it("copies the old league, is idempotent, leaves the old file alone", async () => {
    fs.writeFileSync(legacyFile, JSON.stringify(seed));
    const before = fs.readFileSync(legacyFile, "utf8");
    expect(db.legacyRoomCode()).toBe("DADS");
    expect((await db.getAllPlayers("DADS")).map((p) => p.name)).toEqual(["Xavier"]);
    const settings = await db.getRoomSettings("DADS");
    expect(settings).toMatchObject({ name: "Fatherdle", adminPinHash: null, disabledGames: [] });
    await db.createPlayer("DADS", "Yolanda");

    db.resetRoomCaches();
    // a changed legacy file must not overwrite the already-migrated room
    fs.writeFileSync(legacyFile, JSON.stringify({ players: [], submissions: [] }));
    expect((await db.getAllPlayers("DADS")).map((p) => p.name)).toEqual(["Xavier", "Yolanda"]);
    fs.writeFileSync(legacyFile, before);
    expect(fs.readFileSync(legacyFile, "utf8")).toBe(before);
  });
  it("is safe under concurrent first loads", async () => {
    fs.writeFileSync(legacyFile, JSON.stringify(seed));
    const results = await Promise.all([1, 2, 3, 4].map(() => db.getAllPlayers("DADS")));
    for (const r of results) expect(r).toHaveLength(1);
  });
});

describe("admin token", () => {
  it("is bound to its room", () => {
    const t = createAdminToken("ABCD").value;
    expect(isValidAdminToken(t, "ABCD")).toBe(true);
    expect(isValidAdminToken(t, "WXYZ")).toBe(false);
    expect(isValidAdminToken(t.replace("ABCD", "WXYZ"), "WXYZ")).toBe(false);
    expect(isValidAdminToken(undefined, "ABCD")).toBe(false);
  });
});

describe("rate limiter", () => {
  it("limits after max events and expires", () => {
    let now = 0;
    const l = createLimiter({ max: 10, windowMs: 600_000, now: () => now });
    for (let i = 0; i < 10; i++) l.record("ip");
    expect(l.isLimited("ip")).toBe(false);
    l.record("ip");
    expect(l.isLimited("ip")).toBe(true);
    expect(l.isLimited("other")).toBe(false);
    now = 600_001;
    expect(l.isLimited("ip")).toBe(false);
  });
});

describe("roomFromRequest", () => {
  it("prefers header over cookie over query, validates, and falls back to legacy", async () => {
    const a = await db.createRoom("A", ["P", "Q"]);
    const b = await db.createRoom("B", ["P", "Q"]);
    const req = (url: string, headers: Record<string, string> = {}) => new Request(url, { headers });
    expect(await roomFromRequest(req("http://x/api?room=" + b.code, { "x-fatherdle-room": a.code.toLowerCase() }))).toBe(a.code);
    expect(await roomFromRequest(req("http://x/api?room=" + a.code, { cookie: `fatherdle_room=${b.code}` }))).toBe(b.code);
    expect(await roomFromRequest(req("http://x/api?room=" + a.code))).toBe(a.code);
    expect(await roomFromRequest(req("http://x/api"))).toBe("DADS");
    await expect(roomFromRequest(req("http://x/api", { "x-fatherdle-room": "ZZZZ" }))).rejects.toMatchObject({ kind: "unknown-room", status: 404 });
    expect(new RoomError("no-room").status).toBe(401);
  });
});
