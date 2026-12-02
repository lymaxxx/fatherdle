import { describe, it, expect } from "vitest";
import { fitSize, formatNumber, stack, stackLayout, placeSticker, heroName, gameTitle } from "../share/layout";

describe("fitSize", () => {
  it("matches handover examples", () => {
    expect(fitSize("MAYA", 484, 180)).toBe(180);
    expect(fitSize("DUNCAN", 484, 180)).toBe(155);
    expect(fitSize("FLAGCOGNITO", 386, 112)).toBe(67);
  });
  it("respects min", () => {
    expect(fitSize("WORDISHINGRILLIONTAPDLE", 386, 112, 48)).toBe(48);
  });
});

describe("formatNumber", () => {
  it("full uses separators", () => {
    expect(formatNumber(1234567, "full")).toBe("1,234,567");
  });
  it("tight abbreviates from 10,000", () => {
    expect(formatNumber(9999, "tight")).toBe("9,999");
    expect(formatNumber(21300, "tight")).toBe("21.3K");
  });
  it("round abbreviates from 1,000", () => {
    expect(formatNumber(999, "round")).toBe("999");
    expect(formatNumber(4800, "round")).toBe("4.8k");
  });
});

describe("stack", () => {
  it("spacer absorbs leftover", () => {
    const r = stackLayout([{ h: 100 }, { spacer: true }, { h: 50 }], { top: 60, bottom: 600, gap: 10 });
    expect(r.y).toEqual([60, 170, 550]);
    expect(r.h[1]).toBe(370);
  });
  it("closes up when an item is removed", () => {
    expect(stack([{ h: 100 }, { h: 50 }], { top: 60, bottom: 600, gap: 10 })).toEqual([60, 170]);
  });
  it("flex gets min when there is no room", () => {
    const r = stackLayout([{ h: 500 }, { flex: true, min: 80 }], { top: 60, bottom: 600, gap: 10 });
    expect(r.h[1]).toBe(80);
  });
});

describe("placeSticker / heroName / gameTitle", () => {
  it("clamps sticker x and offsets y", () => {
    expect(placeSticker(28, 200, 40)).toEqual({ cx: 380, cy: 192 });
    expect(placeSticker(28, 200, 1000)).toEqual({ cx: 452, cy: 192 });
    expect(placeSticker(28, 200, 400)).toEqual({ cx: 428, cy: 192 });
  });
  it("heroName falls back below 48px", () => {
    expect(heroName("Maya", undefined, 484, 180)).toEqual({ text: "MAYA", size: 180 });
    const long = heroName("Bartholomew Featherstonehaugh", "Barty", 330, 168);
    expect(long.text).toBe("BARTY");
    expect(heroName("Bartholomew Featherstonehaugh", undefined, 330, 168).text).toBe("BARTHOLOMEW F.");
  });
  it("gameTitle uses shortName when too long", () => {
    expect(gameTitle("Flagcognito", "Flagcognito").size).toBe(67);
    expect(gameTitle("Wordishingrilliontapdle", "Wordishing").text).toBe("WORDISHING");
  });
});
