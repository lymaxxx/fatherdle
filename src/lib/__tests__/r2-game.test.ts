import { describe, it, expect } from "vitest";
import type { GameSlug, Player, Submission } from "../types";
import { resolveDatePeriod } from "../analytics/dates";
import { buildR2 } from "../analytics/r2";
import { buildGame } from "../analytics/r2/game";
import type { R2Context } from "../analytics/r2/types";

const COLORS = ["#E6EB5E", "#FF8A3D", "#E3CDBE", "#6FA8DC", "#8A8C45"];
const NAMES = ["Chris", "Alex", "Maya", "Sam", "Jo"];

const players: Player[] = NAMES.map((name, i) => ({
  id: `p${i + 1}`,
  slug: name.toLowerCase(),
  name,
  color: COLORS[i],
  avatarInitials: name[0],
  joinedAt: "2026-10-01",
}));

let seq = 0;
function sub(playerId: string, gameSlug: GameSlug, leagueDate: string, primaryValue: number, extra: Partial<Submission> = {}): Submission {
  return {
    id: `s${seq++}`,
    playerId,
    gameSlug,
    leagueDate,
    puzzleId: null,
    rawText: `raw ${seq}`,
    primaryValue,
    secondaryValue: null,
    tertiaryValue: null,
    displayResult: String(primaryValue),
    failed: false,
    metadataJson: "{}",
    submittedAt: `${leagueDate}T09:00:00Z`,
    isLate: false,
    isCorrected: false,
    ...extra,
  };
}

const T = "2026-11-19";
const ACTIVE: GameSlug[] = ["maptap", "wordle", "connections", "krillion", "geoguessr"];

function ctxOf(submissions: Submission[], view: string | undefined, gameSlug: GameSlug | string | undefined, extra: Partial<R2Context> = {}): R2Context {
  return {
    todayDate: T,
    players,
    submissions,
    period: resolveDatePeriod("month", T),
    scope: () => ACTIVE,
    activeGames: ACTIVE,
    meId: "p2",
    view,
    gameSlug: gameSlug as GameSlug,
    ...extra,
  };
}

const day = (n: number) => `2026-11-${String(n).padStart(2, "0")}`;
const rounds = (a: number[]) => JSON.stringify({ rounds: a.map((score) => ({ score })) });

/** MapTap on 11-10 .. 11-18: Alex wins, except Chris wins on the 14th and 16th. Sam plays on three days only. Today Chris 918, Alex 874, Maya 802. */
function maptapData(): Submission[] {
  const out: Submission[] = [];
  for (let d = 10; d <= 18; d++) {
    const chrisWins = d === 14 || d === 16;
    out.push(sub("p1", "maptap", day(d), chrisWins ? 950 : 800, { metadataJson: rounds([90, 90, 80, 80, 60]) }));
    out.push(sub("p2", "maptap", day(d), chrisWins ? 880 : 900, { metadataJson: rounds([100, 90, 80, 80, 70]) }));
    out.push(sub("p3", "maptap", day(d), 700, { metadataJson: rounds([80, 80, 70, 70, 50]) }));
    if (d >= 16) out.push(sub("p4", "maptap", day(d), 600));
  }
  out.push(sub("p1", "maptap", T, 918, { metadataJson: rounds([95, 95, 90, 90, 70]) }));
  out.push(sub("p2", "maptap", T, 874));
  out.push(sub("p3", "maptap", T, 802));
  return out;
}

describe("r2 game", () => {
  it("is only built for the game view", () => {
    const data = maptapData();
    expect(buildR2(ctxOf(data, undefined, "maptap")).game).toBeUndefined();
    expect(buildR2(ctxOf(data, "feed", "maptap")).game).toBeUndefined();
    expect(buildR2(ctxOf(data, "game", "maptap")).game?.slug).toBe("maptap");
  });

  it("builds the rail from the active games with today's status and your place", () => {
    const g = buildGame(ctxOf(maptapData(), "game", "maptap"));
    expect(g.rail.active.map((r) => r.slug)).toEqual(["maptap", "wordle", "krillion", "connections", "geoguessr"]);
    expect(g.rail.active[0]).toMatchObject({ slug: "maptap", sub: "counts · you 2nd", counts: true });
    expect(g.rail.active.find((r) => r.slug === "wordle")?.sub).toBe("no results yet");
    // catalogue games the room doesn't track sit under Not tracked
    expect(g.rail.off.some((r) => r.slug === "flagle")).toBe(true);
    expect(g.rail.off[0].sub).toBe("");
  });

  it("writes the hero: sentence from the last six counted days, status chip, scoring note and the win ring", () => {
    const g = buildGame(ctxOf(maptapData(), "game", "maptap"));
    expect(g.state).toBe("ok");
    expect(g.color).toBe("#FF8A3D");
    expect(g.hero.sentence).toBe("Alex has won 4 of the last 6.");
    expect(g.hero.status).toEqual({ tone: "counts", label: "COUNTS TODAY · 3/5" });
    expect(g.hero.meta).toBe("5 rounds · max 1,000");
    // 9 finished days: Alex 7 wins, Chris 2 -> 78%
    expect(g.hero.ring?.centre).toBe("78%");
    expect(g.hero.ring?.caption).toBe("Alex's wins");
    expect(g.hero.ring?.segments.map((s) => s.label)).toEqual(["Alex", "Chris"]);
  });

  it("lists today's top three with a note about everyone else", () => {
    const data = maptapData();
    data.push(sub("p4", "maptap", T, 700));
    const g = buildGame(ctxOf(data, "game", "maptap"));
    expect(g.today?.panels.map((p) => [p.player.name, p.score, p.place])).toEqual([
      ["Chris", "918", "1st today"],
      ["Alex", "874", "2nd today"],
      ["Maya", "802", "3rd today"],
    ]);
    expect(g.today?.panels[1].you).toBe(true);
    expect(g.today?.note).toBe("Sam posted too · Jo still to play");
  });

  it("averages per player over 30 days against the fixed max and drops players with fewer than 3 results", () => {
    const data = maptapData();
    data.push(sub("p5", "maptap", day(18), 990)); // one result: no average
    const g = buildGame(ctxOf(data, "game", "maptap"));
    expect(g.average?.maxLabel).toBe("1,000");
    expect(g.average?.rows.map((r) => r.player.name)).toEqual(["Alex", "Chris", "Maya", "Sam"]);
    const alex = g.average!.rows[0];
    // Alex: 7 x 900, 2 x 880, today 874 -> 893.4
    expect(alex.label).toBe("893");
    expect(alex.fill).toBeCloseTo(0.893, 2);
    expect(g.average?.rows.some((r) => r.player.name === "Jo")).toBe(false);
  });

  it("draws the out-of-max plot on a zoomed fixed axis with the group average of all results", () => {
    const g = buildGame(ctxOf(maptapData(), "game", "maptap"));
    const o = g.outOfMax!;
    expect(o.title).toBe("OUT OF 1,000");
    expect(o.ticks[o.ticks.length - 1]).toMatchObject({ value: 1000, pct: 1 });
    expect(o.ticks[0].value).toBeLessThan(700);
    expect(o.dots).toHaveLength(4);
    expect(o.dots.every((d) => d.pct > 0 && d.pct < 1)).toBe(true);
    // not an average of averages: mean of every result
    const all = maptapData().map((s) => s.primaryValue);
    expect(o.group.label).toBe(String(Math.round(all.reduce((a, b) => a + b, 0) / all.length)));
    expect(o.sentence).toContain("Alex averages highest");
  });

  it("splits MapTap into Easy / Medium / Hard rounds out of 100 (not 200)", () => {
    const r = buildGame(ctxOf(maptapData(), "game", "maptap")).rounds!;
    expect(r.rows.map((x) => x.label)).toEqual(["Easy r1–2", "Medium r3–4", "Hard r5"]);
    for (const row of r.rows) expect(Number(row.display)).toBeLessThanOrEqual(100);
    expect(r.caption).toMatch(/out of 100/);
    expect(r.rows[0].fill).toBeGreaterThan(r.rows[2].fill);
  });

  it("falls back to the round scores in older share texts", () => {
    const data = [...maptapData()].map((s) => (s.gameSlug === "maptap" && s.playerId === "p4" ? { ...s, metadataJson: "{}", rawText: "www.maptap.gg\n92🏆 80👏 83🌟 91👑 0🪿" } : s));
    expect(buildGame(ctxOf(data, "game", "maptap")).rounds).not.toBeNull();
  });

  it("builds the last 14 days place strip, oldest first, empty days as null", () => {
    const g = buildGame(ctxOf(maptapData(), "game", "maptap"));
    const h = g.history!;
    expect(h.days).toHaveLength(14);
    expect(h.days[13]).toBe(T);
    expect(h.days[0]).toBe(day(6));
    const alex = h.rows.find((r) => r.player.name === "Alex")!;
    expect(alex.places[13]).toBe(2); // today: 2nd
    expect(alex.places[0]).toBeNull(); // 6 Nov: nobody played
    expect(alex.places[4]).toBe(1); // 10 Nov
    expect(h.sentence).toBe("Alex finished top 2 on 9 of 9 days.");
    expect(h.rows[0].player.name).toBe("Alex");
  });

  it("states records with holder and date, ties as +N more, and the best round", () => {
    const g = buildGame(ctxOf(maptapData(), "game", "maptap"));
    expect(g.records?.[0]).toMatchObject({ label: "Best ever", value: "950", date: "14 Nov", extra: "+1 more", fresh: false });
    expect(g.records?.[0].who.name).toBe("Chris");
    const round = g.records?.find((r) => r.label === "Best round");
    // a perfect round shared by more than three results says nothing: left out
    expect(round).toBeUndefined();
    const data = maptapData();
    data.push(sub("p3", "maptap", day(18), 650, { metadataJson: rounds([100, 100, 100, 100, 100]) }));
    const g2 = buildGame(ctxOf(data.filter((s) => !(s.playerId === "p2" && s.leagueDate < T)), "game", "maptap"));
    expect(g2.records?.find((r) => r.label === "Best round")).toBeUndefined();
    const only = maptapData().map((s) => (s.metadataJson.includes("100") ? { ...s, metadataJson: rounds([99, 90, 80, 80, 70]) } : s));
    only[0] = { ...only[0], metadataJson: rounds([100, 90, 80, 80, 70]) };
    const g3 = buildGame(ctxOf(only, "game", "maptap"));
    expect(g3.records?.find((r) => r.label === "Best round")).toMatchObject({ value: "100" });
  });

  it("flags a record set this week (needs history)", () => {
    const data = maptapData();
    data.push(sub("p3", "maptap", T, 999));
    const g = buildGame(ctxOf(data, "game", "maptap"));
    expect(g.records?.[0]).toMatchObject({ value: "999", fresh: true });
  });

  it("shows the low-data state below five days of results", () => {
    const data = maptapData().filter((s) => s.leagueDate >= day(16));
    const g = buildGame(ctxOf(data, "game", "maptap"));
    expect(g.state).toBe("low");
    expect(g.lowText).toMatch(/unlock after 5 days/);
    expect(g.average).toBeNull();
    expect(g.outOfMax).toBeNull();
    expect(g.history).toBeNull();
    expect(g.records).toBeNull();
    expect(g.hero.ring).toBeNull();
    expect(g.hero.sentence).toMatch(/Waiting for more/);
    expect(g.today?.panels.length).toBeGreaterThan(0);
  });

  it("says nobody has played a game with no results", () => {
    const g = buildGame(ctxOf(maptapData(), "game", "krillion"));
    expect(g.state).toBe("low");
    expect(g.hero.sentence).toBe("Nobody has played it yet.");
    expect(g.hero.status.tone).toBe("quiet");
  });

  it("marks a game the room no longer tracks, keeps its past history and drops today", () => {
    const data = maptapData();
    const g = buildGame(ctxOf(data, "game", "maptap", { activeGames: ACTIVE.filter((s) => s !== "maptap"), scope: () => ACTIVE.filter((s) => s !== "maptap") }));
    expect(g.state).toBe("off");
    expect(g.banner?.title).toBe("This room doesn't track MapTap");
    expect(g.hero.status.tone).toBe("off");
    expect(g.today).toBeNull();
    expect(g.rail.off.map((r) => r.slug)).toContain("maptap");
    expect(g.history).not.toBeNull();
    expect(g.records).not.toBeNull();
    expect(g.average).toBeNull();
  });

  it("returns an unknown state (and the rail) for a slug that is not a game", () => {
    const g = buildGame(ctxOf(maptapData(), "game", "nope"));
    expect(g.state).toBe("unknown");
    expect(g.rail.active.length).toBeGreaterThan(0);
  });

  it("guess games: distribution with the peak, flipped average bars and a flipped axis (better on the right)", () => {
    const data: Submission[] = [];
    const guesses: Record<string, number[]> = { p1: [3, 4, 4, 5, 3, 4, 4, 3], p2: [4, 4, 5, 4, 3, 4, 7, 4], p3: [5, 5, 6, 4, 5, 5, 4, 5] };
    for (const [pid, list] of Object.entries(guesses)) list.forEach((g, i) => data.push(sub(pid, "wordle", day(10 + i), g, { failed: g === 7, displayResult: g === 7 ? "X/6" : `${g}/6` })));
    const g = buildGame(ctxOf(data, "game", "wordle"));
    expect(g.special?.kind).toBe("distribution");
    if (g.special?.kind === "distribution") {
      expect(g.special.bins.map((b) => b.label)).toEqual(["1", "2", "3", "4", "5", "6", "X"]);
      expect(g.special.bins.find((b) => b.highlight)?.label).toBe("4");
      expect(g.special.bins[6].count).toBe(1);
      expect(g.special.sentence).toMatch(/Most solves take 4 guesses/);
    }
    // lower is better: Chris (3.75) leads
    expect(g.average?.rows[0].player.name).toBe("Chris");
    expect(g.average!.rows[0].fill).toBeGreaterThan(g.average!.rows[2].fill);
    const o = g.outOfMax!;
    expect(o.title).toBe("OUT OF 6 GUESSES");
    expect(o.ticks[o.ticks.length - 1].value).toBe(1);
    expect(o.ticks[0].value).toBeGreaterThan(o.ticks[o.ticks.length - 1].value);
    const chris = o.dots.find((d) => d.player.name === "Chris")!;
    const maya = o.dots.find((d) => d.player.name === "Maya")!;
    expect(chris.pct).toBeGreaterThan(maya.pct);
  });

  it("Connections: mistakes bins, solve order and purple first", () => {
    const data: Submission[] = [];
    const grid = (rows: string[]) => ["Connections", "Puzzle #1", ...rows].join("\n");
    const perfect = grid(["🟪🟪🟪🟪", "🟦🟦🟦🟦", "🟩🟩🟩🟩", "🟨🟨🟨🟨"]);
    const normal = grid(["🟨🟨🟨🟨", "🟩🟩🟩🟩", "🟦🟦🟦🟦", "🟪🟪🟪🟪"]);
    for (let i = 0; i < 6; i++) {
      data.push(sub("p1", "connections", day(10 + i), 0, { rawText: perfect, metadataJson: JSON.stringify({ mistakes: 0 }) }));
      data.push(sub("p2", "connections", day(10 + i), i % 2, { rawText: normal, metadataJson: JSON.stringify({ mistakes: i % 2 }) }));
      data.push(sub("p3", "connections", day(10 + i), 2, { rawText: normal, failed: i === 5, metadataJson: JSON.stringify({ mistakes: 2 }) }));
    }
    const g = buildGame(ctxOf(data, "game", "connections"));
    expect(g.special?.kind).toBe("connections");
    if (g.special?.kind === "connections") {
      expect(g.special.mistakes.map((b) => b.label)).toEqual(["0", "1", "2", "3", "X"]);
      expect(g.special.mistakes[4].count).toBe(1);
      expect(g.special.sentence).toBe("Purple goes first in 33% of solves, most often for Chris.");
      expect(g.special.order.map((o) => o.colour)).toEqual(["yellow", "green", "blue", "purple"]);
    }
    // records: the longest perfect run instead of "best ever"
    expect(g.records?.[0]).toMatchObject({ label: "Longest perfect run", value: "6 days" });
    expect(g.outOfMax).toBeNull();
  });

  it("open-ended games: personal-best ladder, bars compare with the best average", () => {
    const data: Submission[] = [];
    const vals: Record<string, number[]> = { p1: [500, 440, 430, 520, 480, 510], p2: [400, 380, 450, 420, 410, 390], p3: [300, 320, 280, 310, 290, 330] };
    for (const [pid, list] of Object.entries(vals)) list.forEach((v, i) => data.push(sub(pid, "krillion", day(10 + i), v)));
    const g = buildGame(ctxOf(data, "game", "krillion"));
    expect(g.special?.kind).toBe("ladder");
    if (g.special?.kind === "ladder") {
      expect(g.special.rows.map((r) => r.player.name)).toEqual(["Chris", "Alex", "Maya"]);
      expect(g.special.sentence).toBe("Chris holds the best mark: 520.");
    }
    expect(g.average?.maxLabel).toBeNull();
    expect(g.average?.rows[0].fill).toBe(1);
    expect(g.outOfMax).toBeNull();
  });

  it("Catfishing: score distribution out of ten", () => {
    const data: Submission[] = [];
    [7, 8, 8, 6, 10, 8, 9].forEach((v, i) => data.push(sub("p1", "catfishing", day(10 + i), v)));
    const g = buildGame(ctxOf(data, "game", "catfishing", { activeGames: [...ACTIVE, "catfishing"] }));
    expect(g.special?.kind).toBe("distribution");
    if (g.special?.kind === "distribution") {
      expect(g.special.bins).toHaveLength(11);
      expect(g.special.sentence).toBe("The typical score is 8/10, with 1 perfect ten.");
    }
  });

  it("stays small", () => {
    const g = buildGame(ctxOf(maptapData(), "game", "maptap"));
    expect(JSON.stringify(g).length).toBeLessThan(12000);
  });
});
