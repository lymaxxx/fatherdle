import { describe, it, expect } from "vitest";
import { buildLeagueCardOps, buildMonthCardOps } from "../share/cards";
import type { LeagueCard, LeagueRow, MonthCard } from "../analytics/cards";
import type { Op } from "../share/render";

type TextOp = Extract<Op, { t: "text" }>;
const texts = (ops: Op[]) => ops.filter((o): o is TextOp => o.t === "text").map((o) => o.text);
const bottoms = (ops: Op[]) =>
  ops.map((o) =>
    o.t === "rect" ? o.y + o.h : o.t === "circle" ? o.y + o.d : o.t === "text" ? o.top + o.lh : o.t === "path" ? Math.max(...o.points.map((p) => p[1])) : 0,
  );
const rightEdges = (ops: Op[]) => ops.map((o) => (o.t === "rect" ? o.x + o.w : o.t === "circle" ? o.x + o.d : 0));

const calendar = (n = 22): NonNullable<MonthCard["calendar"]> => ({
  monthLabel: "NOVEMBER",
  firstWeekday: 0,
  days: Array.from({ length: n }, (_, i) => ({ date: i + 1, place: ([1, 2, 3, 4, "missed", null] as const)[i % 6] })),
  counts: { first: 4, second: 4, third: 4, fourthPlus: 4 },
});

const month: MonthCard = {
  kind: "month", period: "month", metaLeft: "FATHERDLE", metaRight: "NOVEMBER", state: "final", isLive: false, tied: false,
  playerId: "p_alex", name: "Alex", playerColor: "#B79CF5", persona: { lines: ["THE", "CLOSER"] },
  sentence: "Won 1 of 4 weeks and made the podium in the other 3.", pb: { text: "NEW BEST · GEOGUESSR 24,610" },
  calendar: calendar(), trophies: null,
  rival: { playerId: "p_maya", name: "Maya", color: "#F2A7C3", initial: "M", won: 7, lost: 5, shared: 12 },
  weeksWon: 1, weeksPlayed: 4,
};

describe("Month / All-time card ops", () => {
  it("lays out inside the card with a calendar, rival and persona badge", () => {
    const ops = buildMonthCardOps(month);
    expect(texts(ops)).toContain("NOVEMBER BY PLACE");
    expect(texts(ops)).toContain("THE RIVAL");
    expect(Math.max(...bottoms(ops))).toBeLessThanOrEqual(1350.5);
    expect(Math.max(...rightEdges(ops))).toBeLessThanOrEqual(1080.5);
    expect(ops.filter((o) => o.t === "path" && !o.stroke).length).toBe(1);
  });
  it("never shows a league place", () => {
    const t = texts(buildMonthCardOps(month)).join(" ");
    expect(t).not.toMatch(/\b(LEAGUE|RANK|POSITION)\b/i);
    const all = buildMonthCardOps({ ...month, period: "all", metaRight: "ALL TIME", calendar: null, trophies: [{ weekLabel: "W46", place: 1 }, { weekLabel: "W47", place: null }] });
    expect(texts(all)).toContain("WEEKS BY FINISH");
    expect(texts(all).join(" ")).not.toMatch(/\b(LEAGUE|RANK|POSITION)\b/i);
  });
  it("rival gate: without a rival the calendar panel widens to the full column", () => {
    const panelW = (o: Op[]) => Math.max(...o.filter((x) => x.t === "rect" && x.fill === "#121212" && x.r === 52).map((x) => (x as { w: number }).w));
    expect(panelW(buildMonthCardOps(month))).toBe(312 * 2);
    const without = buildMonthCardOps({ ...month, rival: null });
    expect(panelW(without)).toBe(484 * 2);
    expect(texts(without)).not.toContain("THE RIVAL");
  });
  it("gates: no persona, no PB, low state", () => {
    const bare = buildMonthCardOps({ ...month, persona: null, pb: null });
    expect(bare.filter((o) => o.t === "path").length).toBe(0);
    expect(texts(bare).some((t) => t.startsWith("NEW BEST"))).toBe(false);
    const low = buildMonthCardOps({ ...month, state: "low", calendar: null, rival: null, persona: null, pb: null, sentence: "2 days played so far." });
    expect(texts(low)).not.toContain("THE RIVAL");
    expect(Math.max(...bottoms(low))).toBeLessThanOrEqual(1350.5);
  });
  it("a six-row calendar and a long name still fit", () => {
    const ops = buildMonthCardOps({ ...month, name: "Maximilian", calendar: { ...calendar(30), firstWeekday: 6 } });
    expect(Math.max(...bottoms(ops))).toBeLessThanOrEqual(1350.5);
  });
});

const rows = (names: string[], pts: number[], ranks?: number[]): LeagueRow[] =>
  names.map((n, i) => ({ rank: ranks?.[i] ?? i + 1, playerId: `p${i}`, name: n, initial: n[0], color: "#6FA8DC", points: pts[i], daysWon: Math.max(0, 3 - i), daysTotal: 7 }));

const league: LeagueCard = {
  kind: "league", metaLeft: "FATHERDLE", metaRight: "WEEK 47 · FINAL", weekNumber: 47, weekStart: "2026-11-16", weekEnd: "2026-11-22",
  state: "final", isLive: false, tied: false, title: "CHAMPION", name: "Maya", names: ["Maya"], playerColor: "#F2A7C3",
  verdict: ["3 PTS", "CLEAR"], sentence: "Decided Saturday on MapTap, with 3 lead changes along the way.",
  rows: rows(["Maya", "Alex", "Peter", "Jo", "Sam"], [62, 59, 51, 38, 22]), daysElapsed: 7, leadChanges: 3, decidedDay: "2026-11-21", decidedGame: "maptap",
};

describe("League card ops", () => {
  it("fits 8 rows inside 1350 without touching the sentence", () => {
    const eight = rows(["Maya", "Alex", "Peter", "Jo", "Sam", "Duncan", "Lochy", "Adam"], [62, 59, 51, 38, 22, 20, 14, 9]);
    const ops = buildLeagueCardOps({ ...league, rows: eight });
    expect(Math.max(...bottoms(ops))).toBeLessThanOrEqual(1350.5);
    expect(texts(ops).filter((t) => /^[1-8]$/.test(t)).length).toBe(8);
    const sentenceBottom = Math.max(...ops.filter((o): o is TextOp => o.t === "text" && o.font === "spline" && o.weight === 500).map((o) => o.top + o.lh));
    const headerTop = (ops.find((o): o is TextOp => o.t === "text" && o.text === "DAYS WON") as TextOp).top;
    expect(sentenceBottom).toBeLessThanOrEqual(headerTop);
  });
  it("shared rank on ties: two leader pills with rank 1, next rank 3", () => {
    const tied = rows(["Maya", "Alex", "Peter"], [62, 62, 51], [1, 1, 3]);
    const ops = buildLeagueCardOps({ ...league, tied: true, title: "CHAMPIONS", name: "Maya & Alex", names: ["Maya", "Alex"], verdict: ["JOINT"], rows: tied });
    const rankTexts = ops.filter((o): o is TextOp => o.t === "text" && /^\d$/.test(o.text) && o.font === "anton" && o.x === 2 * (28 + 18)).map((o) => o.text);
    expect(rankTexts).toEqual(["1", "1", "3"]);
    expect(ops.filter((o) => o.t === "rect" && o.fill === "#121212" && o.h > 70 && o.h < 110).length).toBe(2);
    expect(texts(ops)).toContain("MAYA");
    expect(texts(ops)).toContain("ALEX");
  });
  it("live prefix, no trophy on live cards and the verdict badge", () => {
    const ops = buildLeagueCardOps({ ...league, isLive: true, state: "live", title: "LEADER", metaRight: "WEEK 47 · THU SO FAR" });
    expect(texts(ops)).toContain("LIVE · WEEK 47 · THU SO FAR");
    expect(ops.some((o) => o.t === "icon")).toBe(false);
    expect(buildLeagueCardOps(league).some((o) => o.t === "icon")).toBe(true);
    expect(ops.filter((o) => o.t === "path" && !o.stroke).length).toBe(1);
  });
  it("empty weeks have no table", () => {
    const ops = buildLeagueCardOps({ ...league, state: "empty", title: "QUIET WEEK", rows: [], verdict: null, name: "Nobody yet", names: [], sentence: "No results this week." });
    expect(texts(ops)).not.toContain("DAYS WON");
  });
});
