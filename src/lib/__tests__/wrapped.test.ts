import { describe, it, expect } from "vitest";
import type { GameSlug, Player, Submission } from "../types";
import { resolveDatePeriod, listDatesInRange } from "../analytics/dates";
import { aceWeight, buildGroupWrapped, buildPersonalWrapped, buildWrapped, hasRealTime, wordleNumberOn } from "../analytics/wrapped";
import type { R2Context } from "../analytics/r2/types";

const NAMES = ["Maya", "Alex", "Sam", "Jo"];
const COLORS = ["#E6EB5E", "#FF8A3D", "#B79CF5", "#6FA8DC"];
const players: Player[] = NAMES.map((name, i) => ({ id: `p${i + 1}`, slug: name.toLowerCase(), name, color: COLORS[i], avatarInitials: name[0], joinedAt: "2026-10-01" }));
const ACTIVE: GameSlug[] = ["wordle", "maptap", "connections", "krillion"];
const TODAY = "2026-12-20";

let seq = 0;
function sub(playerId: string, gameSlug: GameSlug, leagueDate: string, primaryValue: number, extra: Partial<Submission> = {}): Submission {
  return {
    id: `s${seq++}`, playerId, gameSlug, leagueDate, puzzleId: null, rawText: `raw ${seq}`, primaryValue, secondaryValue: null, tertiaryValue: null,
    displayResult: String(primaryValue), failed: false, metadataJson: "{}", submittedAt: `${leagueDate}T20:00:00.000Z`, isLate: false, isCorrected: false, ...extra,
  };
}

/** Everyone plays wordle + maptap every day from 1 Nov to 18 Dec; p1 is best at maptap, p2 close behind. */
function fixture(opts: { skipP4Before?: string; placeholder?: boolean } = {}): Submission[] {
  const out: Submission[] = [];
  for (const d of listDatesInRange("2026-11-01", "2026-12-18")) {
    const ph = opts.placeholder ? { submittedAt: `${d}T12:00:00.000Z` } : {};
    players.forEach((p, i) => {
      if (p.id === "p4" && opts.skipP4Before && d < opts.skipP4Before) return;
      out.push(sub(p.id, "maptap", d, 900 - i * 40 - (Number(d.slice(8)) % 3), ph));
      out.push(sub(p.id, "wordle", d, 3 + (i % 3) + (Number(d.slice(8)) % 2), ph));
    });
  }
  return out;
}

function ctxOf(submissions: Submission[], playerId: string, extra: Partial<R2Context> = {}): R2Context {
  return {
    todayDate: TODAY, players, submissions, period: resolveDatePeriod("week", TODAY), scope: () => ACTIVE, activeGames: ACTIVE,
    meId: playerId, playerId, view: "wrapped", room: { name: "The Dads", code: "X" }, ...extra,
  };
}

describe("wrapped personal", () => {
  const subs = fixture();
  const w = buildPersonalWrapped(ctxOf(subs, "p1"), "p1")!;

  it("counts the basics and plays the full deck", () => {
    expect(w.mini).toBe(false);
    expect(w.p02!.results).toBe(w.p02!.daysPlayed * 2);
    expect(w.p01!.days).toBe(50);
    expect(w.p03!.cells).toHaveLength(61);
    expect(w.p03!.missed).toBe(2); // 19 and 20 Dec
    expect(w.p03!.cells.filter((c) => c.state === "future")).toHaveLength(11);
    expect(w.deck.slice(0, 5)).toEqual(["p01", "p02", "p03", "p04a", "p04b"]);
    expect(w.deck[w.deck.length - 1]).toBe("p18");
  });

  it("gates stories that have no data", () => {
    expect(w.p07).toBeNull(); // no aces
    expect(w.p13).toBeNull(); // no fails
    expect(w.p05).toBeNull(); // only two games
    expect(w.p08).toBeNull(); // fewer than 3 PBs
    expect(w.deck).not.toContain("p07");
    expect(w.deck).not.toContain("p13");
    expect(w.p10!.days).toBe(48);
  });

  it("ties the top game and joint wording is data driven", () => {
    expect([w.p04!.game.slug, ...w.p04!.tiedWith.map((g) => g.slug)].sort()).toEqual(["maptap", "wordle"]);
  });

  it("finds the nemesis and the trophy count", () => {
    expect(w.p12).toBeNull(); // nobody ever beat p1
    const last = buildPersonalWrapped(ctxOf(subs, "p4"), "p4")!;
    expect(last.p12!.nemesis.id).toBe("p1");
    expect(last.p12!.shared).toBeGreaterThanOrEqual(5);
    expect(last.p12!.victim).not.toBeNull();
    expect(w.p11!.weeksPlayed).toBeGreaterThan(0);
    expect(w.p16!.of).toBe(3);
  });

  it("skips Golden hour when every time is the 12:00 placeholder", () => {
    expect(w.p14).not.toBeNull(); // real times in this fixture
    const ph = buildPersonalWrapped(ctxOf(fixture({ placeholder: true }), "p1"), "p1")!;
    expect(ph.p14).toBeNull();
    expect(hasRealTime({ submittedAt: "2026-11-02T12:00:00.000Z" })).toBe(false);
    expect(hasRealTime({ submittedAt: "2026-11-02T12:00:01.000Z" })).toBe(true);
  });

  it("only counts a few real timestamps when too few remain", () => {
    const mixed = fixture({ placeholder: true });
    mixed.slice(0, 4).forEach((s, i) => (s.submittedAt = `${s.leagueDate}T0${i}:30:00.000Z`));
    expect(buildPersonalWrapped(ctxOf(mixed, mixed[0].playerId), mixed[0].playerId)!.p14).toBeNull();
  });
});

describe("wrapped aces, fails and PBs", () => {
  it("detects the ace per game", () => {
    expect(aceWeight(sub("p1", "wordle", "2026-11-02", 2))).toBeGreaterThan(0);
    expect(aceWeight(sub("p1", "wordle", "2026-11-02", 3))).toBe(0);
    expect(aceWeight(sub("p1", "connections", "2026-11-02", 0, { metadataJson: JSON.stringify({ mistakes: 0 }) }))).toBeGreaterThan(0);
    expect(aceWeight(sub("p1", "chainle", "2026-11-02", 5000, { metadataJson: JSON.stringify({ colours: "🟩🟩🟩🟩🟩" }) }))).toBeGreaterThan(0);
    expect(aceWeight(sub("p1", "paintswirl", "2026-11-02", 250, { metadataJson: JSON.stringify({ best: 96 }) }))).toBeGreaterThan(0);
    expect(aceWeight(sub("p1", "wordle", "2026-11-02", 1, { failed: true }))).toBe(0);
  });

  it("builds ace, fail and PB stories from real results", () => {
    const subs = fixture();
    subs.push(sub("p1", "wordle", "2026-12-19", 2));
    subs.push(sub("p1", "krillion", "2026-12-19", 800));
    subs.push(sub("p1", "krillion", "2026-12-18", 600));
    subs.push(sub("p1", "wordle", "2026-12-17", 6, { failed: true }));
    const w = buildPersonalWrapped(ctxOf(subs, "p1"), "p1")!;
    expect(w.p07!.total).toBeGreaterThanOrEqual(1);
    expect(w.p07!.best.game.slug).toBe("wordle");
    expect(w.p13!.fails).toBe(1);
    expect(w.p13!.wordle).toBe(1);
    expect(w.p05!.rows.length).toBe(3);
    expect(w.p08!.items.length).toBe(3);
  });
});

describe("wrapped empty player and mini deck", () => {
  it("gives an empty player intro, big number and outro", () => {
    const w = buildPersonalWrapped(ctxOf(fixture().filter((s) => s.playerId !== "p4"), "p4"), "p4")!;
    expect(w.mini).toBe(true);
    expect(w.p02!.results).toBe(0);
    expect(w.p09).toBeNull();
    expect(w.deck).toEqual(["p01", "p02", "p18"]);
    expect(w.p16).toBeNull();
  });

  it("gives a sparse player the 4-story mini deck with the best day", () => {
    const subs = [sub("p3", "wordle", "2026-12-10", 3), sub("p3", "maptap", "2026-12-10", 800), sub("p1", "wordle", "2026-12-10", 4), sub("p1", "maptap", "2026-12-10", 700)];
    const w = buildPersonalWrapped(ctxOf(subs, "p3"), "p3")!;
    expect(w.mini).toBe(true);
    expect(w.deck).toEqual(["p01", "p02", "p09", "p18"]);
    expect(w.p09!.date).toBe("2026-12-10");
  });

  it("returns null for an unknown player", () => {
    expect(buildPersonalWrapped(ctxOf([], "p1"), "nobody")).toBeNull();
  });
});

describe("wrapped late joiner", () => {
  it("counts days from the first result, not 1 Nov", () => {
    const subs = fixture({ skipP4Before: "2026-11-18" });
    const w = buildPersonalWrapped(ctxOf(subs, "p4", { players: players.map((p) => (p.id === "p4" ? { ...p, joinedAt: "2026-11-18" } : p)) }), "p4")!;
    expect(w.since).toBe("2026-11-18");
    expect(w.p01!.since).toBe("2026-11-18");
    expect(w.p01!.days).toBe(33);
    expect(w.p03!.cells.filter((c) => c.state === "before")).toHaveLength(17);
    expect(w.p03!.missed).toBe(2); // 19 and 20 Dec
  });
});

describe("wrapped group", () => {
  const subs = fixture();
  const g = buildGroupWrapped(ctxOf(subs, "p1"));

  it("totals and the game of the year tie", () => {
    expect(g.g01!.results).toBe(subs.length);
    expect(g.g01!.games).toBe(2);
    expect(g.g02!.tiedWith).toHaveLength(1);
    expect(g.g02!.untouched!.slug).toBe("connections");
  });

  it("names the champion by weeks won, ties are joint", () => {
    expect(g.g03!.champions.length).toBeGreaterThanOrEqual(1);
    expect(g.g03!.rows[0].weeksWon).toBe(g.g03!.weeks);
  });

  it("gives everyone exactly one award", () => {
    expect(g.g08!.awards).toHaveLength(4);
    expect(new Set(g.g08!.awards.map((a) => a.player.id)).size).toBe(4);
    expect(new Set(g.g08!.awards.map((a) => a.title)).size).toBe(4);
  });

  it("builds the rest", () => {
    expect(g.g05).not.toBeNull();
    expect(g.g06).not.toBeNull();
    expect(g.g07!.shared).toBeGreaterThanOrEqual(5);
    expect(g.deck).toHaveLength(9);
  });

  it("skips everything for an empty room", () => {
    const e = buildGroupWrapped(ctxOf([], "p1"));
    expect(e.deck).toEqual([]);
  });

  it("buildWrapped marks viewing someone else", () => {
    const own = buildWrapped(ctxOf(subs, "p1"))!;
    expect(own.me).toBe(true);
    const other = buildWrapped(ctxOf(subs, "p2", { meId: "p1" }))!;
    expect(other.me).toBe(false);
    expect(other.personal.player.name).toBe("Alex");
  });

  it("numbers Wordle for 1 Jan 2027", () => {
    expect(wordleNumberOn("2026-01-01")).toBe(1657);
    expect(wordleNumberOn("2027-01-01")).toBe(2022);
  });
});
