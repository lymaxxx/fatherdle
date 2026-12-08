import { describe, expect, it } from "vitest";
import { buildTargets, joinList, otherRoomsFor, perRoomOutcome, summarise, type MultiResult } from "@/lib/client/paste";
import { roomSetupError, typeIntoCode } from "@/lib/client/gate";
import { gameTracking, nextDisabledGames, offSinceLabel } from "@/lib/client/admin";
import type { Membership } from "@/lib/client/rooms";

const m = (code: string, playerId = "p"): Membership => ({ code, roomName: code + " room", playerId, playerName: "", joinedAt: "" });
const res = (room: string, status: MultiResult["status"], gameName = "Wordle"): MultiResult => ({ room, roomName: room, game: "wordle", gameName, status });

describe("paste helpers", () => {
  it("joins lists", () => {
    expect(joinList([])).toBe("");
    expect(joinList(["A"])).toBe("A");
    expect(joinList(["A", "B", "C"])).toBe("A, B and C");
  });
  it("summarises multi-room saves, skips and duplicates", () => {
    const s = summarise([res("Dads", "saved"), res("Work", "saved"), res("Work", "game-off", "Flagle"), res("Dads", "duplicate", "MapTap")], true);
    expect(s.saved).toBe(2);
    expect(s.savedRooms).toEqual(["Dads", "Work"]);
    expect(s.text).toBe("Saved to Dads and Work · Flagle skipped in Work (not tracked) · MapTap already saved in Dads");
  });
  it("flags game-off everywhere", () => {
    const s = summarise([res("Dads", "game-off")], false);
    expect(s.saved).toBe(0);
    expect(s.gameOffEverywhere).toBe(true);
    expect(s.text).toContain("Nothing new saved");
  });
  it("offers other rooms only for your own player, and only rooms with a player", () => {
    const list = [m("AAAA"), m("BBBB"), m("CCCC", "")];
    expect(otherRoomsFor(list, "AAAA", true).map((x) => x.code)).toEqual(["BBBB"]);
    expect(otherRoomsFor(list, "AAAA", false)).toEqual([]);
  });
  it("builds targets without the skipped rooms", () => {
    const others = [m("BBBB", "pb"), m("CCCC", "pc")];
    expect(buildTargets("AAAA", "pa", others, ["CCCC"])).toEqual([
      { room: "AAAA", playerId: "pa" },
      { room: "BBBB", playerId: "pb" },
    ]);
  });
  it("groups the outcome per room", () => {
    const o = perRoomOutcome([res("A", "saved"), res("A", "saved"), res("B", "game-off")]);
    expect(o).toEqual([
      { room: "A", name: "A", saved: 2, skipped: 0, duplicate: 0, problem: false },
      { room: "B", name: "B", saved: 0, skipped: 1, duplicate: 0, problem: false },
    ]);
  });
});

describe("gate helpers", () => {
  it("types a character and moves on", () => {
    expect(typeIntoCode("", 0, "k")).toEqual({ code: "K", focus: 1 });
    expect(typeIntoCode("K7", 2, "q")).toEqual({ code: "K7Q", focus: 3 });
  });
  it("ignores look-alikes and deletes on empty", () => {
    expect(typeIntoCode("K", 1, "0")).toBeNull();
    expect(typeIntoCode("K7Q", 1, "")).toEqual({ code: "KQ", focus: 1 });
  });
  it("accepts a pasted code", () => {
    expect(typeIntoCode("", 0, "k7qx")).toEqual({ code: "K7QX", focus: 3 });
  });
  it("validates room setup", () => {
    expect(roomSetupError("", ["a", "b"])).toBe("Give the room a name.");
    expect(roomSetupError("Dads", ["a", ""])).toBe("Add at least 2 players.");
    expect(roomSetupError("Dads", ["a", "A"])).toBe("Player names must be different.");
    expect(roomSetupError("Dads", ["a", "b", ""])).toBe("");
  });
});

describe("admin game switches", () => {
  const today = "2026-11-19";
  it("reads tracking state", () => {
    expect(gameTracking([], "wordle", today).shownOff).toBe(false);
    expect(gameTracking([{ slug: "wordle", from: "2026-11-01" }], "wordle", today)).toMatchObject({ off: true, shownOff: true, since: "2026-11-01" });
    expect(gameTracking([{ slug: "wordle", from: "2026-11-20" }], "wordle", today)).toMatchObject({ off: false, stopsSoon: true, shownOff: true });
  });
  it("labels off-since", () => {
    expect(offSinceLabel("1970-01-01")).toBe("Off from the start");
    expect(offSinceLabel("2026-11-01")).toBe("Off since 2026-11-01");
  });
  it("turns a game off from tomorrow and back on", () => {
    const off = nextDisabledGames([], "wordle", today, false);
    expect(off).toEqual([{ slug: "wordle", from: "2026-11-20" }]);
    expect(nextDisabledGames(off, "wordle", today, true)).toEqual([]);
  });
});
