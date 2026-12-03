import { afterAll, beforeEach, describe, expect, it } from "vitest";
import fs from "fs";
import os from "os";
import path from "path";
import { NextRequest } from "next/server";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "fatherdle-roomgames-"));
process.env.FATHERDLE_DATA_DIR = tmp;
process.env.FATHERDLE_SEED = "none";
process.env.FATHERDLE_TODAY = "2026-11-12";
delete process.env.FATHERDLE_DEMO;

const db = await import("../db");
const { activeGamesFor, isGameEnabled, ACTIVE_GAME_SLUGS } = await import("../constants");
const { computeSyncId } = await import("../sync");
const { calculateLeagueStandings } = await import("../analytics/engine");
const { resolveDatePeriod } = await import("../analytics/dates");
const league = await import("../../app/api/league/route");
const multi = await import("../../app/api/submit-multi/route");

beforeEach(() => {
  db.resetRoomCaches();
  fs.rmSync(path.join(tmp, "rooms"), { recursive: true, force: true });
});
afterAll(() => fs.rmSync(tmp, { recursive: true, force: true }));

const WORDLE = (n: number) => `Wordle 1,974 ${n}/6\n\n⬛⬛⬛⬛⬛\n🟩🟩🟩🟩🟩`;
const FLAGLE = `#Flagle #123 (2026-11-12) 3/6\n🟥🟥🟩`;

const post = (url: string, body: unknown, room?: string) =>
  new NextRequest(`http://x${url}`, {
    method: "POST",
    headers: { "content-type": "application/json", ...(room ? { "x-fatherdle-room": room } : {}) },
    body: JSON.stringify(body),
  });
const get = (url: string, room: string) =>
  new NextRequest(`http://x${url}`, { headers: { "x-fatherdle-room": room } });

async function mkRoom(name: string, names = ["Ann", "Bob", "Cy"]) {
  const r = await db.createRoom(name, names);
  const players = await db.getAllPlayers(r.code);
  return { code: r.code, players };
}
async function addWordle(room: string, playerId: string, date: string, guesses: number) {
  await db.upsertSubmission(room, {
    playerId, gameSlug: "wordle", leagueDate: date, puzzleId: "#1", rawText: `w${guesses}${playerId}${date}`,
    primaryValue: guesses, secondaryValue: null, tertiaryValue: null, displayResult: `${guesses}/6`,
    failed: false, metadataJson: "{}", isLate: false, isCorrected: false,
  });
}

describe("activeGamesFor / isGameEnabled", () => {
  it("removes games disabled on or before the date", () => {
    const s = { code: "X", name: "x", createdAt: "", adminPinHash: null, pinSalt: "", disabledGames: [{ slug: "wordle" as const, from: "2026-11-10" }] };
    expect(activeGamesFor(s, "2026-11-09")).toContain("wordle");
    expect(activeGamesFor(s, "2026-11-10")).not.toContain("wordle");
    expect(activeGamesFor(s, "2026-11-12")).toHaveLength(ACTIVE_GAME_SLUGS.length - 1);
    expect(activeGamesFor(undefined, "2026-11-12")).toEqual(ACTIVE_GAME_SLUGS);
    expect(isGameEnabled(s, "wordle", "2026-11-09")).toBe(true);
    expect(isGameEnabled(s, "wordle", "2026-11-11")).toBe(false);
    expect(isGameEnabled(s, "flagle", "2026-11-11")).toBe(true);
    expect(activeGamesFor(s)).not.toContain("wordle"); // no date = today (2026-11-12)
  });
});

describe("disabled-from scoring", () => {
  it("scores a game before day N and not from N (engine + league payload)", async () => {
    const { code, players } = await mkRoom("Scoring");
    for (const [i, p] of players.entries()) {
      await addWordle(code, p.id, "2026-11-09", i + 2);
      await addWordle(code, p.id, "2026-11-11", i + 2);
    }
    await db.updateRoomSettings(code, { disabledGames: [{ slug: "wordle", from: "2026-11-10" }] });
    const settings = await db.getRoomSettings(code);
    const subs = await db.getSubmissionsInRange(code, "2000-01-01", "2026-11-12");
    const scope = (d: string) => activeGamesFor(settings, d);
    const visible = subs.filter((s) => isGameEnabled(settings, s.gameSlug, s.leagueDate));
    const period = resolveDatePeriod("custom", "2026-11-12", "2026-11-09", "2026-11-12");
    const unscoped = calculateLeagueStandings(period, subs, players, "2026-11-12");
    const scoped = calculateLeagueStandings(period, visible, players, "2026-11-12", scope);
    expect(unscoped[0].totalPoints).toBe(scoped[0].totalPoints * 2);
    expect(scoped[0].gamesPlayed).toBe(1);

    const res = await league.GET(get("/api/league?preset=custom&start=2026-11-09&end=2026-11-12", code));
    const json = await res.json();
    expect(json.room.activeGames).not.toContain("wordle");
    expect(json.room.code).toBe(code);
    expect(json.room.disabledGames).toEqual([{ slug: "wordle", from: "2026-11-10" }]);
    expect(json.stats.standings[0].gamesPlayed).toBe(1);
    expect(json.stats.standings[0].totalPoints).toBe(scoped[0].totalPoints);
    // feed + group stats drop it after N, keep before
    const dates = json.feed.items.map((i: { leagueDate?: string; date?: string }) => i.leagueDate ?? i.date);
    expect(dates).not.toContain("2026-11-11");
    expect(dates).toContain("2026-11-09");
    expect(json.groupStats.mostPlayed.find((g: { slug: string }) => g.slug === "wordle")?.count).toBe(3);
    expect(json.games.some((g: { slug: string }) => g.slug === "wordle")).toBe(false);
    expect(json.today.games.some((g: { gameSlug: string }) => g.gameSlug === "wordle")).toBe(false);
  });
});

describe("paste rejection", () => {
  it("rejects a disabled game with a clear error", async () => {
    const { code, players } = await mkRoom("Strict");
    await db.updateRoomSettings(code, { disabledGames: [{ slug: "wordle", from: "2026-11-01" }] });
    const res = await league.POST(post("/api/league", { action: "paste", playerId: players[0].id, rawPaste: WORDLE(3) }, code));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe("This room doesn't track Wordle");
    expect(await db.getSubmissionsInRange(code, "2000-01-01", "2099-01-01")).toHaveLength(0);
    // the same room still accepts other games
    const ok = await league.POST(post("/api/league", { action: "paste", playerId: players[0].id, rawPaste: FLAGLE }, code));
    expect(ok.status).toBe(200);
  });
});

describe("submit-multi", () => {
  it("saves to two rooms, game-off in a third, duplicates, delete-sync, unknown player", async () => {
    const a = await mkRoom("Alpha");
    const b = await mkRoom("Beta", ["Di", "Ed"]);
    const c = await mkRoom("Gamma", ["Fi", "Gus"]);
    await db.updateRoomSettings(c.code, { disabledGames: [{ slug: "wordle", from: "2026-11-01" }] });
    const targets = [
      { room: a.code, playerId: a.players[0].id },
      { room: b.code, playerId: b.players[1].id },
      { room: c.code, playerId: c.players[0].id },
    ];
    const first = await (await multi.POST(post("/api/submit-multi", { rawText: WORDLE(4), targets }))).json();
    const status = (r: { results: { room: string; status: string }[] }, code: string) => r.results.find((x) => x.room === code)?.status;
    expect(status(first, a.code)).toBe("saved");
    expect(status(first, b.code)).toBe("saved");
    expect(status(first, c.code)).toBe("game-off");
    expect(first.results[0]).toMatchObject({ roomName: "Alpha", game: "wordle" });
    expect(await db.getSubmissionsInRange(a.code, "2000-01-01", "2099-01-01")).toHaveLength(1);
    expect(await db.getSubmissionsInRange(c.code, "2000-01-01", "2099-01-01")).toHaveLength(0);

    const again = await (await multi.POST(post("/api/submit-multi", { rawText: WORDLE(4), targets }))).json();
    expect(status(again, a.code)).toBe("duplicate");
    expect(status(again, b.code)).toBe("duplicate");
    expect(status(again, c.code)).toBe("game-off");
    expect((await db.getSubmissionsInRange(a.code, "2000-01-01", "2099-01-01"))).toHaveLength(1);

    const syncId = computeSyncId(WORDLE(4), "2026-11-12", "wordle");
    expect(first.results[0].syncId).toBe(syncId);
    const stored = await db.getSubmissionsInRange(b.code, "2000-01-01", "2099-01-01");
    expect(stored[0].syncId).toBe(syncId);

    const bad = await (await multi.POST(post("/api/submit-multi", {
      rawText: WORDLE(2),
      targets: [{ room: a.code, playerId: "nope" }, { room: "ZZZZ", playerId: "x" }],
    }))).json();
    expect(bad.results.map((r: { status: string }) => r.status)).toEqual(["unknown-player", "unknown-room"]);

    const del = await (await multi.POST(post("/api/submit-multi", { action: "delete-sync", syncId: computeSyncId(WORDLE(4), "2026-11-12", "wordle"), targets }))).json();
    expect(del.results.map((r: { status: string }) => r.status)).toEqual(["deleted", "deleted", "not-found"]);
    expect(await db.getSubmissionsInRange(a.code, "2000-01-01", "2099-01-01")).toHaveLength(0);
    expect(await db.getSubmissionsInRange(b.code, "2000-01-01", "2099-01-01")).toHaveLength(0);

    const tooMany = await multi.POST(post("/api/submit-multi", { rawText: WORDLE(4), targets: Array.from({ length: 11 }, () => ({ room: a.code, playerId: "x" })) }));
    expect(tooMany.status).toBe(400);
  });

  it("matches legacy results (no stored syncId) lazily on duplicate and delete", async () => {
    const a = await mkRoom("Old");
    const p = a.players[0];
    await db.upsertSubmission(a.code, {
      playerId: p.id, gameSlug: "wordle", leagueDate: "2026-11-12", puzzleId: "#1", rawText: WORDLE(4),
      primaryValue: 4, secondaryValue: null, tertiaryValue: null, displayResult: "4/6",
      failed: false, metadataJson: "{}", isLate: false, isCorrected: false,
    });
    const targets = [{ room: a.code, playerId: p.id }];
    const r = await (await multi.POST(post("/api/submit-multi", { rawText: WORDLE(4), targets }))).json();
    expect(r.results[0].status).toBe("duplicate");
  });
});
