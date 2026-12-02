import { describe, it, expect } from "vitest";
import { buildTodayCardOps } from "../share/cards";
import type { TodayCard } from "../analytics/cards";
import type { Op } from "../share-scene";

const base: TodayCard = {
  kind: "today", scope: "player", date: "2026-11-22", metaLeft: "FATHERDLE", metaRight: "SUN 22 NOV",
  state: "final", isLive: false, tied: false, name: "Maya", names: ["Maya"], playerId: "p_maya", playerColor: "#F2A7C3",
  verdict: ["WON", "THE DAY"], sentence: "Took 4 of 9 games and finished 12 clear of Alex.", place: 1, points: 20, gamesWon: 4, gamesCounted: 9,
  byPlace: [
    { place: 1, label: "1ST", games: ["wordle", "maptap", "connections", "geoguessr"].map((s) => ({ slug: s as never, short: s })) },
    { place: 2, label: "2ND", games: ["krillion", "flagle", "catfishing"].map((s) => ({ slug: s as never, short: s })) },
    { place: 3, label: "3RD", games: [{ slug: "huedle" as never, short: "Huedle" }] },
    { place: 5, label: "5TH", games: [{ slug: "strands" as never, short: "Strands" }] },
  ],
  modules: [
    { slug: "wordle", short: "Wordle", label: "WORDLE · 3/6", tag: "NEW BEST", place: 1, data: { kind: "wordle", rows: ["xyxxy", "yggxy", "ggggg"].map((r) => r.replace(/g/g, "g")), solved: true, guesses: 3 } },
    { slug: "maptap", short: "MapTap", label: "MAPTAP · 872 / 1000", place: 1, data: { kind: "maptap", rounds: [90, 84, 91, 60, 70], total: 872 } },
    { slug: "connections", short: "Connections", label: "CONNECTIONS · 0 MISTAKES", place: 1, data: { kind: "connections", solveOrder: ["yellow", "green", "blue", "purple"], mistakes: 0, groups: 4, purpleFirst: false } },
  ],
  moreCount: 2, table: [], openGames: [],
};

const bounds = (op: Op): [number, number, number, number] => {
  switch (op.t) {
    case "rect": return [op.x, op.y, op.x + op.w, op.y + op.h];
    case "circle": return [op.x, op.y, op.x + op.d, op.y + op.d];
    case "path": { const xs = op.points.map((p) => p[0]); const ys = op.points.map((p) => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; }
    case "arc": return [op.cx - op.r, op.cy - op.r, op.cx + op.r, op.cy + op.r];
    case "text": {
      const w = op.w ?? op.text.length * op.size * 0.42;
      return op.align === "center" ? [op.x, op.top, op.x + w, op.top + op.lh] : op.align === "right" ? [op.x, op.top, op.x + w, op.top + op.lh] : [op.x, op.top, op.x + w, op.top + op.lh];
    }
    default: return [0, 0, 0, 0];
  }
};

const inside = (ops: Op[]) => {
  for (const op of ops) {
    const [x0, y0, x1, y1] = bounds(op);
    // badge/rect pivots rotate by <10 degrees; allow the tilt
    expect(x0).toBeGreaterThanOrEqual(-0.5);
    expect(y0).toBeGreaterThanOrEqual(-0.5);
    expect(x1).toBeLessThanOrEqual(1080.5);
    expect(y1).toBeLessThanOrEqual(1350.5);
  }
};

const fills = (ops: Op[]) => ops.filter((o) => o.t === "path" && !o.stroke).length;
const spline = (ops: Op[]) => ops.filter((o) => o.t === "text" && o.font === "spline" && o.weight === 500);

describe("Today card ops", () => {
  const variants: Record<string, TodayCard> = {
    player: base,
    longName: { ...base, name: "Maximilian", names: ["Maximilian"] },
    longSentence: { ...base, sentence: "Took 4 of 9 games and finished twelve points clear of Alexander the Great, who somehow still managed second." },
    group: { ...base, scope: "group", byPlace: [], modules: [], table: [
      { rank: 1, playerId: "a", name: "Duncan", initial: "D", color: "#6FA8DC", points: 4, gamesWon: 1 },
      { rank: 2, playerId: "b", name: "Lochy", initial: "L", color: "#8A8C45", points: 3, gamesWon: 1 },
    ], state: "live", isLive: true },
    empty: { ...base, state: "empty", verdict: null, byPlace: [], modules: [], moreCount: 0, openGames: ["wordle", "maptap", "krillion"].map((s) => ({ slug: s as never, short: s })), sentence: "9 games open · first result takes the lead." },
    low: { ...base, state: "low", modules: base.modules.slice(0, 1), moreCount: 0 },
  };
  for (const [name, model] of Object.entries(variants)) {
    it(`${name}: one badge, sentence <= 2 lines, inside the card`, () => {
      const ops = buildTodayCardOps(model);
      expect(fills(ops)).toBeLessThanOrEqual(1);
      expect(spline(ops).length).toBeLessThanOrEqual(2);
      inside(ops);
    });
  }
  it("closes up when byPlace is removed", () => {
    const withRows = buildTodayCardOps(base);
    const without = buildTodayCardOps({ ...base, byPlace: [] });
    const panelTop = (o: Op[]) => Math.min(...o.filter((x) => x.t === "rect" && x.r === 52 && x.fill === "#121212").map((x) => (x as { y: number }).y));
    expect(panelTop(without)).toBeLessThan(panelTop(withRows));
  });
});
