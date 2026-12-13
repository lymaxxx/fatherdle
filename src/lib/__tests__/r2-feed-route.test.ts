import { afterAll, beforeEach, describe, expect, it } from "vitest";
import fs from "fs";
import os from "os";
import path from "path";
import { NextRequest } from "next/server";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "fatherdle-r2feed-"));
process.env.FATHERDLE_DATA_DIR = tmp;
process.env.FATHERDLE_SEED = "none";
process.env.FATHERDLE_TODAY = "2026-11-12";
delete process.env.FATHERDLE_DEMO;
delete process.env.FATHERDLE_ADMIN_PASSWORD;

const db = await import("../db");
const league = await import("../../app/api/league/route");

beforeEach(() => {
  db.resetRoomCaches();
  fs.rmSync(path.join(tmp, "rooms"), { recursive: true, force: true });
});
afterAll(() => fs.rmSync(tmp, { recursive: true, force: true }));

const get = (url: string, room: string) => new NextRequest(`http://x${url}`, { headers: { "x-fatherdle-room": room } });

describe("/api/league?v=2&view=feed", () => {
  it("returns only the feed block, today, the room and the players", async () => {
    const r = await db.createRoom("Lean", ["Ann", "Bob"]);
    const lean = await (await league.GET(get("/api/league?v=2&view=feed", r.code))).json();
    expect(Object.keys(lean).sort()).toEqual(["players", "r2", "room", "todayDate"]);
    expect(Object.keys(lean.r2)).toEqual(["feed"]);
    expect(lean.todayDate).toBe("2026-11-12");
    expect(lean.room).toMatchObject({ name: "Lean", code: r.code });
    expect(lean.room.activeGames.length).toBeGreaterThan(0);
    expect(lean.players).toHaveLength(2);
    expect(lean.r2.feed.date).toBe("2026-11-12");
  });

  it("leaves the v1 payload and the league view alone", async () => {
    const r = await db.createRoom("Full", ["Ann", "Bob"]);
    const v1 = await (await league.GET(get("/api/league", r.code))).json();
    expect(v1.r2).toBeUndefined();
    expect(v1.today).toBeDefined();
    expect(v1.stats).toBeDefined();
    const v2 = await (await league.GET(get("/api/league?v=2", r.code))).json();
    expect(v2.r2.league).toBeDefined();
    expect(v2.r2.feed).toBeUndefined();
    expect(v2.today).toBeDefined();
  });
});

describe("r2Only games stay off the old site", () => {
  it("v1 /api/league has no r2Only slug, v2 keeps them", async () => {
    const r = await db.createRoom("Hide", ["Ann", "Bob"]);
    const players = await db.getAllPlayers(r.code);
    const { parseSingleGameText } = await import("../parsers");
    const { submissionInputFrom } = await import("../sync");
    const texts = [
      "Chainle #116 · 3,875 🔗\nBeat 86% of players\n🟨🟨🟨🟧🟩\nhttps://chainle.io",
      "PaintSwirl #17 — 249/300 · Top 35%\n🟩 87   🟩 83   🟩 79",
    ];
    for (const t of texts) await db.upsertSubmissionIfNew(r.code, submissionInputFrom(players[0].id, parseSingleGameText(t)!, "2026-11-12"));
    const v1 = await (await league.GET(get("/api/league", r.code))).json();
    const blob = JSON.stringify(v1);
    for (const slug of ["chainle", "geocrumble", "paintswirl", "langle"]) expect(blob).not.toContain(slug);
    const v2 = await (await league.GET(get("/api/league?v=2&view=feed", r.code))).json();
    expect(JSON.stringify(v2)).toContain("chainle");
  });
});
