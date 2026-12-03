import { beforeEach, describe, expect, it } from "vitest";

class MemStorage {
  private m = new Map<string, string>();
  getItem(k: string) {
    return this.m.has(k) ? this.m.get(k)! : null;
  }
  setItem(k: string, v: string) {
    this.m.set(k, String(v));
  }
  removeItem(k: string) {
    this.m.delete(k);
  }
}

const w = globalThis as unknown as { window?: unknown };
w.window = { localStorage: new MemStorage(), dispatchEvent: () => true };

import {
  getActiveRoom,
  getMembership,
  getMemberships,
  inviteLink,
  isCompleteCode,
  removeMembership,
  sanitizeCodeInput,
  setActiveRoom,
  setMembershipPlayer,
  upsertMembership,
} from "@/lib/client/rooms";

beforeEach(() => {
  (w.window as { localStorage: MemStorage }).localStorage = new MemStorage();
});

describe("sanitizeCodeInput", () => {
  it("uppercases and keeps valid characters", () => {
    expect(sanitizeCodeInput("k7qx")).toBe("K7QX");
  });
  it("drops look-alike and invalid characters", () => {
    expect(sanitizeCodeInput("0O1IL")).toBe("");
    expect(sanitizeCodeInput("k-7 q!x")).toBe("K7QX");
  });
  it("accepts a pasted whole code with whitespace and caps at 4", () => {
    expect(sanitizeCodeInput("  dads \n")).toBe("DADS");
    expect(sanitizeCodeInput("ABCDEFG")).toBe("ABCD");
  });
  it("validates completeness", () => {
    expect(isCompleteCode("K7QX")).toBe(true);
    expect(isCompleteCode("K7Q")).toBe(false);
    expect(isCompleteCode("K7Q0")).toBe(false);
  });
});

describe("memberships store", () => {
  it("adds, updates and removes", () => {
    upsertMembership({ code: "AAAA", roomName: "Dads" });
    upsertMembership({ code: "BBBB", roomName: "Work" });
    expect(getMemberships().map((m) => m.code)).toEqual(["BBBB", "AAAA"]);
    setMembershipPlayer("AAAA", "p1", "Max");
    expect(getMembership("AAAA")?.playerName).toBe("Max");
    upsertMembership({ code: "AAAA", roomName: "Dads 2" });
    expect(getMembership("AAAA")).toMatchObject({ roomName: "Dads 2", playerId: "p1" });
    removeMembership("AAAA");
    expect(getMemberships().map((m) => m.code)).toEqual(["BBBB"]);
  });
  it("caps at 10", () => {
    for (let i = 0; i < 12; i++) upsertMembership({ code: `R${String(i).padStart(3, "2")}`, roomName: `r${i}` });
    expect(getMemberships()).toHaveLength(10);
  });
  it("moves the active room when the active one is removed", () => {
    upsertMembership({ code: "AAAA", roomName: "A" });
    upsertMembership({ code: "BBBB", roomName: "B" });
    setActiveRoom("BBBB");
    removeMembership("BBBB");
    expect(getActiveRoom()).toBe("AAAA");
    removeMembership("AAAA");
    expect(getActiveRoom()).toBe("");
  });
  it("ignores corrupt storage", () => {
    (w.window as { localStorage: MemStorage }).localStorage.setItem("fatherdle.memberships", "{nope");
    expect(getMemberships()).toEqual([]);
  });
  it("builds invite links", () => {
    expect(inviteLink("K7QX", "https://x.test")).toBe("https://x.test/?room=K7QX");
  });
});
