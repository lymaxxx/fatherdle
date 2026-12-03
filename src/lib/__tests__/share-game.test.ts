import { describe, expect, it } from "vitest";
import type { GameCard, GameSpecial } from "../analytics/cards";
import { layoutGameCard } from "../share/cards";
import type { Op } from "../share/render";

const base: GameCard = {
  kind: "game", metaLeft: "FATHERDLE", metaRight: "MAPTAP · WEEK 47", period: "week", slug: "maptap", name: "MapTap", short: "MapTap",
  state: "final", isLive: false, tied: false, sentence: "Nobody else won it more than once this week.",
  winner: { playerId: "a", name: "Alex", color: "#6FA8DC", won: 4, played: 6 },
  rest: [
    { playerId: "m", name: "Maya", color: "#F2A7C3", initial: "M", won: 1 },
    { playerId: "p", name: "Peter", color: "#FF8A3D", initial: "P", won: 1 },
    { playerId: "j", name: "Jo", color: "#B79CF5", initial: "J", won: 0 },
  ],
  daysTotal: 6, results: 30, special: null, record: { lines: ["BEST", "ROUND", "998"] },
};

const rings3: GameSpecial = { kind: "maptapRings", rings: [{ label: "EASY r1-2", pct: 93 }, { label: "MEDIUM r3-4", pct: 84 }, { label: "HARD r5", pct: 63 }], weakest: 2 };
const rings5: GameSpecial = { kind: "roundRings", rings: [91, 88, 54, 77, 80].map((pct, i) => ({ label: `R${i + 1}`, pct })), weakest: 2 };
const dist: GameSpecial = { kind: "distribution", title: "Taps", bars: [{ label: "0", count: 3 }, { label: "1", count: 6 }], topIndex: 1, unsolved: 1 };
const texts = (ops: Op[]) => ops.flatMap((o) => (o.t === "text" ? [o.text] : []));
const overlaps = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe("Game card", () => {
  it("draws at most one star, and none without a record", () => {
    for (const special of [null, rings3, rings5, dist]) {
      const withRecord = layoutGameCard({ ...base, special });
      expect(withRecord.stars).toBe(1);
      expect(withRecord.ops.filter((o) => o.t === "path" && !o.stroke).length).toBe(1);
      const without = layoutGameCard({ ...base, special, record: null });
      expect(without.stars).toBe(0);
      expect(without.ops.some((o) => o.t === "path")).toBe(false);
    }
  });

  it("removes the special slot when it is null", () => {
    const withSlot = layoutGameCard({ ...base, special: rings3, record: null });
    const without = layoutGameCard({ ...base, special: null, record: null });
    expect(withSlot.slot).not.toBeNull();
    expect(without.slot).toBeNull();
    expect(texts(withSlot.ops)).toContain("ACCURACY BY DIFFICULTY · GROUP AVG % OF MAX");
    expect(texts(without.ops).some((t) => /ACCURACY/.test(t))).toBe(false);
  });

  it("keeps the record burst off the ring, the slot data and the card edges", () => {
    for (const special of [null, rings3, rings5, dist]) {
      for (const name of ["MapTap", "GeoGuessr", "Flagcognito", "Wordishingrilliontapdle"]) {
        const l = layoutGameCard({ ...base, special, name, short: name.slice(0, 8) });
        expect(l.burst).not.toBeNull();
        if (l.ring) expect(overlaps(l.burst!, l.ring)).toBe(false);
        // rings never share space with a beside-the-slot burst
        if (l.slot && special?.kind === "maptapRings") {
          const ringsBox = { ...l.slot, w: l.slot.w * 0.75 };
          expect(overlaps(l.burst!, ringsBox)).toBe(false);
        }
        expect(l.burst!.x + l.burst!.w).toBeLessThanOrEqual(540);
        expect(l.burst!.y + l.burst!.h).toBeLessThanOrEqual(675);
      }
    }
  });

  it("omits the ring and lets the sentence span when nobody won", () => {
    const l = layoutGameCard({ ...base, winner: null, rest: [], daysTotal: 0, record: null });
    expect(l.ring).toBeNull();
    expect(texts(l.ops).some((t) => t.startsWith("won "))).toBe(false);
  });

  it("uses the short name when the full title would drop under 48", () => {
    const l = layoutGameCard({ ...base, name: "Wordishingrilliontapdle", short: "Wordish", record: null });
    expect(texts(l.ops)).toContain("WORDISH");
  });
});
