import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

// In-memory stand-in for Netlify Blobs.
const blobs = new Map<string, unknown>();
vi.mock("@netlify/blobs", () => ({
  getStore: () => ({
    get: async (key: string) => (blobs.has(key) ? JSON.parse(JSON.stringify(blobs.get(key))) : null),
    setJSON: async (key: string, value: unknown, opts?: { onlyIfNew?: boolean }) => {
      if (opts?.onlyIfNew && blobs.has(key)) return { modified: false };
      blobs.set(key, JSON.parse(JSON.stringify(value)));
      return { modified: true };
    },
  }),
}));

process.env.NETLIFY = "1";
process.env.FATHERDLE_SEED = "none";
delete process.env.FATHERDLE_DEMO;
delete process.env.FATHERDLE_ALLOW_EMPTY_LEGACY;

const db = await import("../db");

const player = (id: string, name: string) => ({
  id, slug: name.toLowerCase(), name, color: "#fff", avatarInitials: name[0], joinedAt: "2026-11-01",
});
const sub = (id: string, playerId: string) => ({
  id, playerId, gameSlug: "wordle", leagueDate: "2026-11-10", puzzleId: "#1", rawText: id,
  primaryValue: 3, secondaryValue: null, tertiaryValue: null, displayResult: "3/6",
  failed: false, metadataJson: "{}", submittedAt: "2026-11-10T12:00:00Z", isLate: false, isCorrected: false,
});

beforeEach(() => {
  blobs.clear();
  db.resetRoomCaches();
});
afterAll(() => {
  delete process.env.NETLIFY;
});

describe("legacy room on Netlify", () => {
  it("never seeds when the legacy blob is missing: throws and writes nothing", async () => {
    await expect(db.getAllPlayers("DADS")).rejects.toThrow(/could not be found/);
    expect(blobs.size).toBe(0);
    db.resetRoomCaches();
    await expect(db.getRoomSettings("DADS")).rejects.toThrow();
    expect(blobs.size).toBe(0);
  });

  it("starts empty only when explicitly allowed", async () => {
    process.env.FATHERDLE_ALLOW_EMPTY_LEGACY = "1";
    try {
      expect(await db.getAllPlayers("DADS")).toEqual([]);
      expect(blobs.has("room/DADS")).toBe(true);
    } finally {
      delete process.env.FATHERDLE_ALLOW_EMPTY_LEGACY;
    }
  });

  it("does not reseed after every player is removed", async () => {
    blobs.set("league", { players: [player("p1", "Ann")], submissions: [sub("s1", "p1")] });
    expect(await db.getAllPlayers("DADS")).toHaveLength(1);
    await db.removePlayer("DADS", "p1");
    db.resetRoomCaches();
    expect(await db.getAllPlayers("DADS")).toEqual([]);
    expect(await db.getSubmissionsInRange("DADS", "2000-01-01", "2099-01-01")).toEqual([]);
  });

  it("resync adds only missing players/results, is idempotent, and never overwrites", async () => {
    blobs.set("league", {
      players: [player("p1", "Ann"), player("p2", "Bob")],
      submissions: [sub("s1", "p1"), sub("s2", "p2")],
    });
    await db.getAllPlayers("DADS"); // copies the legacy blob into room/DADS
    // the room diverges: Ann renamed, s1 edited, Bob's result removed, a new result added
    await db.updatePlayer("DADS", "p1", { name: "Annie" });
    await db.deleteSubmission("DADS", "s2");
    await db.upsertSubmission("DADS", { ...sub("x", "p1"), rawText: "new", puzzleId: "#9", gameSlug: "flagle" } as never);
    // the legacy blob gains a player and a result
    blobs.set("league", {
      players: [player("p1", "Ann"), player("p2", "Bob"), player("p3", "Cy")],
      submissions: [sub("s1", "p1"), sub("s2", "p2"), sub("s3", "p3"), sub("orphan", "ghost")],
    });
    const first = await db.resyncFromLegacy("DADS");
    expect(first).toEqual({ playersAdded: 1, submissionsAdded: 2 }); // Cy + s3, and s2 comes back; orphan skipped
    const players = await db.getAllPlayers("DADS");
    expect(players.map((p) => p.name).sort()).toEqual(["Annie", "Bob", "Cy"]); // rename kept
    const subs = await db.getSubmissionsInRange("DADS", "2000-01-01", "2099-01-01");
    expect(subs.map((s) => s.id).sort()).toEqual(["s1", "s2", "s3", "x"]);
    expect(await db.resyncFromLegacy("DADS")).toEqual({ playersAdded: 0, submissionsAdded: 0 });
    await expect(db.resyncFromLegacy("ABCD")).rejects.toThrow();
    const counts = await db.legacyCounts();
    expect(counts.legacyLeague).toEqual({ players: 3, submissions: 4 });
    expect(counts.legacyRoom).toMatchObject({ code: "DADS", players: 3 });
  });
});
