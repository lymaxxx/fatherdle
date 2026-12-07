import { describe, it, expect } from "vitest";
import type { GameSlug, Player, Submission } from "../types";
import { resolveDatePeriod } from "../analytics/dates";
import { buildR2 } from "../analytics/r2";
import { buildFeed, scoreFor } from "../analytics/r2/feed";
import type { R2Context, R2FeedResult } from "../analytics/r2/types";

const COLORS = ["#E6EB5E", "#FF8A3D", "#E3CDBE", "#6FA8DC"];
const NAMES = ["Chris", "Alex", "Maya", "Sam"];
const GAMES: GameSlug[] = ["wordle", "maptap", "connections"];

const players: Player[] = NAMES.map((name, i) => ({
  id: `p${i + 1}`,
  slug: name.toLowerCase(),
  name,
  color: COLORS[i],
  avatarInitials: name[0],
  joinedAt: "2026-10-01",
}));

let seq = 0;
function sub(playerId: string, gameSlug: GameSlug, leagueDate: string, primaryValue: number, at: string, extra: Partial<Submission> = {}): Submission {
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
    submittedAt: `${leagueDate}T${at}:00Z`,
    isLate: false,
    isCorrected: false,
    ...extra,
  };
}

function ctxOf(submissions: Submission[], todayDate: string, feed: R2Context["feed"], meId?: string): R2Context {
  return {
    todayDate,
    players,
    submissions,
    period: resolveDatePeriod("week", todayDate),
    scope: () => GAMES,
    activeGames: GAMES,
    meId,
    feed,
  };
}

const T = "2026-11-26";
const data: Submission[] = [
  // Wednesday: Alex wins maptap
  sub("p2", "maptap", "2026-11-25", 900, "09:00"),
  sub("p1", "maptap", "2026-11-25", 800, "10:00"),
  // Thursday, chronological: Chris maptap 700, Alex maptap 900 (takes lead), Sam wordle 3, Chris wordle 4
  sub("p1", "maptap", T, 700, "08:00"),
  sub("p2", "maptap", T, 900, "09:00"),
  sub("p4", "wordle", T, 3, "10:00", { displayResult: "3/6" }),
  sub("p1", "wordle", T, 4, "11:00", { displayResult: "4/6" }),
];

describe("r2 feed", () => {
  it("is only built when the request asks for it", () => {
    expect(buildR2(ctxOf(data, T, undefined)).feed).toBeUndefined();
    expect(buildR2(ctxOf(data, T, {})).feed?.date).toBe(T);
  });

  it("lists the day newest first with place text and a fixed-max bar", () => {
    const f = buildFeed(ctxOf(data, T, {}, "p1"));
    expect(f.today).toBe(true);
    expect(f.heading).toBe("TODAY");
    expect(f.subline).toBe("Thursday 26 Nov · 4 results so far");
    const results = f.items.filter((i): i is R2FeedResult => i.kind === "result");
    expect(results.map((r) => r.player.name)).toEqual(["Chris", "Sam", "Alex", "Chris"]);
    expect(results[0].mine).toBe(true);
    expect(results[1].mine).toBe(false);
    const alex = results[2];
    expect(alex.game.slug).toBe("maptap");
    expect(alex.score).toBe("900");
    expect(alex.place).toBe("1st of 2 so far");
    expect(alex.bar).toEqual({ fill: 0.9, label: "of 1,000" });
    expect(alex.syncId).toMatch(/^[0-9a-f]{64}$/);
    expect(results[0].bar?.label).toBe("out of 6 guesses");
    expect(results[0].module.data.kind).toBe("wordle");
  });

  it("puts a lead-change strip next to the result that caused it", () => {
    const f = buildFeed(ctxOf(data, T, {}));
    // chronological: only the maptap result by Alex flips the leader (Chris was alone, then Alex is ahead)
    const idx = f.items.findIndex((i) => i.kind === "lead");
    expect(idx).toBeGreaterThan(0);
    const lead = f.items[idx];
    const cause = f.items[idx - 1];
    expect(lead.kind === "lead" && lead.text).toMatch(/takes the lead$/);
    expect(cause.kind).toBe("result");
    expect(cause.at).toBe(lead.at);
  });

  it("builds the rail, filters and day leader", () => {
    const f = buildFeed(ctxOf(data, T, {}));
    expect(f.days.map((d) => d.date)).toEqual([T, "2026-11-25"]);
    expect(f.days[0]).toMatchObject({ dow: "Today", day: 26, month: "NOVEMBER", count: 4 });
    expect(f.days[1]).toMatchObject({ dow: "WED", count: 2 });
    expect(f.days[1].leader?.name).toBe("Alex");
    expect(f.games.map((g) => [g.slug, g.count])).toEqual([["maptap", 2], ["wordle", 2]]);
    expect(f.players.map((p) => p.name)).toContain("Sam");
    expect(f.leader?.title).toMatch(/leads the day|are level/);
    expect(f.standings).toHaveLength(4);
    expect(f.standings.find((r) => r.player.name === "Maya")?.points).toBeNull();
  });

  it("shows an empty past day and includes it in the rail", () => {
    const f = buildFeed(ctxOf(data, T, { date: "2026-11-24" }));
    expect(f.today).toBe(false);
    expect(f.heading).toBe("TUE 24 NOV");
    expect(f.subline).toBe("Tuesday 24 Nov · no results");
    expect(f.items).toEqual([]);
    expect(f.leader).toBeNull();
    expect(f.days.map((d) => d.date)).toEqual([T, "2026-11-25", "2026-11-24"]);
  });

  it("clamps future dates to today and drops 'so far' on past days", () => {
    expect(buildFeed(ctxOf(data, T, { date: "2027-01-01" })).date).toBe(T);
    const past = buildFeed(ctxOf(data, T, { date: "2026-11-25" }));
    const r = past.items.find((i): i is R2FeedResult => i.kind === "result")!;
    expect(r.place).toMatch(/^\d(st|nd|rd|th) of 2$/);
    expect(past.leader?.title).toMatch(/won the day/);
  });

  it("caps items with the limit", () => {
    expect(buildFeed(ctxOf(data, T, { limit: 2 })).items).toHaveLength(2);
  });

  it("scores games against their fixed maximum", () => {
    const mk = (slug: GameSlug, v: number, meta: object = {}, extra: Partial<Submission> = {}) =>
      sub("p1", slug, T, v, "08:00", { metadataJson: JSON.stringify(meta), displayResult: String(v), ...extra });
    expect(scoreFor(mk("geoguessr", 21300)).bar).toEqual({ fill: 0.852, label: "of 25,000" });
    expect(scoreFor(mk("geoguessr", 21300)).score).toBe("21,300");
    expect(scoreFor(mk("whenography", 2500, { outOf: 5000 })).bar?.fill).toBe(0.5);
    expect(scoreFor(mk("whenography", 2500)).bar?.label).toBe("of 5,000");
    expect(scoreFor(mk("catfishing", 7, { maxScore: 10 }))).toMatchObject({ score: "7/10", bar: { fill: 0.7 } });
    expect(scoreFor(mk("wordle", 4, {}, { displayResult: "4/6" }))).toMatchObject({ score: "4/6", bar: { fill: 0.5 } });
    expect(scoreFor(mk("wordle", 7, {}, { displayResult: "X/6", failed: true })).bar?.fill).toBe(0);
    expect(scoreFor(mk("connections", 1, { mistakes: 1 }))).toMatchObject({ score: "1", unit: "mistake", bar: null });
    expect(scoreFor(mk("connections", 0, { mistakes: 0 }))).toMatchObject({ score: "0", unit: "mistakes" });
    expect(scoreFor(mk("krillion", 12, {}, { displayResult: "12" })).bar).toBeNull();
  });
});
