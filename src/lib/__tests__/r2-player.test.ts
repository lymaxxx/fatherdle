import { describe, it, expect } from "vitest";
import type { GameSlug, Player, Submission } from "../types";
import { resolveDatePeriod } from "../analytics/dates";
import { buildR2 } from "../analytics/r2";
import { bestGames, buildPlayer, placeLabel, runsOf, specialistOf, streakOf } from "../analytics/r2/player";
import type { R2Context } from "../analytics/r2/types";

const COLORS = ["#E6EB5E", "#FF8A3D", "#E3CDBE", "#6FA8DC", "#8A8C45", "#B79CF5"];
const NAMES = ["Chris", "Alex", "Maya", "Sam", "Jo", "Dan"];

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
const day = (n: number) => `2026-11-${String(n).padStart(2, "0")}`;

function ctxOf(submissions: Submission[], playerId: string | undefined, extra: Partial<R2Context> = {}): R2Context {
  return {
    todayDate: T,
    players,
    submissions,
    period: resolveDatePeriod("month", T),
    scope: () => ACTIVE,
    activeGames: ACTIVE,
    meId: "p2",
    view: "player",
    playerId,
    ...extra,
  };
}

/** Days 1..19: p1..p4 post MapTap and Wordle every day (p1 best, p4 worst); p5 posts only MapTap on some days. */
function room(): Submission[] {
  const out: Submission[] = [];
  for (let d = 1; d <= 19; d++) {
    [900, 850, 800, 700].forEach((v, i) => {
      out.push(sub(`p${i + 1}`, "maptap", day(d), v - (d % 3) * 3));
      out.push(sub(`p${i + 1}`, "wordle", day(d), 3 + i));
    });
    if (d % 4 === 0) out.push(sub("p5", "maptap", day(d), 600));
  }
  return out;
}

describe("r2 player helpers", () => {
  it("streakOf counts back from today, or from yesterday while today is open", () => {
    expect(streakOf([day(19), day(18), day(17), day(15)], T)).toBe(3);
    expect(streakOf([day(18), day(17), day(16), day(15)], T)).toBe(4);
    expect(streakOf([day(17)], T)).toBe(0);
    expect(streakOf([], T)).toBe(0);
  });

  it("bestGames orders by wins, then mean finish, then results, and needs a win and a metric", () => {
    const rank = bestGames([
      { slug: "wordle", metric: 0.8, wins: 2, results: 10 },
      { slug: "maptap", metric: 0.9, wins: 1, results: 5 },
      { slug: "krillion", metric: null, wins: 9, results: 30 },
      { slug: "connections", metric: 0.8, wins: 4, results: 6 },
      { slug: "strands", metric: 0.99, wins: 0, results: 50 },
    ]);
    expect(rank).toEqual(["connections", "wordle", "maptap"]);
    expect(bestGames([{ slug: "a", metric: null, wins: 1, results: 1 }])).toEqual([]);
    expect(bestGames([{ slug: "a", metric: 0.9, wins: 0, results: 9 }])).toEqual([]);
  });

  it("placeLabel marks shared places with =", () => {
    expect(placeLabel(2, false)).toBe("2ND");
    expect(placeLabel(1, true)).toBe("=1ST");
    expect(placeLabel(3, true)).toBe("=3RD");
  });

  it("runsOf merges played days into runs and gaps", () => {
    expect(runsOf([true, true, false, false, false, true])).toEqual([
      { kind: "on", n: 2 },
      { kind: "off", n: 3 },
      { kind: "on", n: 1 },
    ]);
  });
});

describe("buildPlayer", () => {
  it("is only built for view=player and carries the lean fields", () => {
    expect(buildR2(ctxOf(room(), "p2", { view: "feed" })).player).toBeUndefined();
    const out = buildR2(ctxOf(room(), "p2")).player!;
    expect(out.id).toBe("p2");
    expect(out.rail).toHaveLength(6);
  });

  it("unknown id returns the rail and nothing else", () => {
    const p = buildPlayer(ctxOf(room(), "nobody"));
    expect(p.state).toBe("unknown");
    expect(p.hero).toBeNull();
    expect(p.games).toBeNull();
    expect(p.rail.length).toBe(6);
  });

  it("accepts the slug as well as the id", () => {
    expect(buildPlayer(ctxOf(room(), "alex")).hero?.player.id).toBe("p2");
  });

  it("full page: streak, this week's finish, best-3 ordering and MapTap out of 1,000", () => {
    const p = buildPlayer(ctxOf(room(), "p1"));
    expect(p.state).toBe("ok");
    expect(p.hero!.streak).toBe(19);
    expect(p.hero!.days).toHaveLength(14);
    expect(p.hero!.places.every((x) => x === 1)).toBe(true);
    expect(p.hero!.week.place).toBe("1ST");
    expect(p.hero!.tied.every((x) => !x)).toBe(true);
    expect(p.hero!.strengths).toContain("Never misses a day");
    const cards = p.games!.cards;
    expect(cards.map((c) => c.slug).sort()).toEqual(["maptap", "wordle"]);
    expect(cards.every((c) => c.best)).toBe(true);
    const maptap = cards.find((c) => c.slug === "maptap")!;
    expect(maptap.unit).toBe("avg of 1,000");
    expect(Number(maptap.big.replace(",", ""))).toBeGreaterThan(880);
    expect(maptap.wins).toBe(19);
    expect(maptap.visual?.kind).toBe("curve");
    expect(cards.find((c) => c.slug === "wordle")!.visual?.kind).toBe("bins");
    expect(p.games!.sentence).toMatch(/best at .*(MapTap|Wordle)/);
    expect(p.games!.unplayed).toMatch(/Connections|Krillion|GeoGuessr/);
  });

  it("a player at the bottom has no wins chip and no top-2 note", () => {
    const p = buildPlayer(ctxOf(room(), "p4"));
    const wordle = p.games!.cards.find((c) => c.slug === "wordle")!;
    expect(wordle.wins).toBe(0);
    expect(wordle.note).not.toMatch(/Top 2/);
  });

  it("ties share a place: =1ST this week", () => {
    const subs: Submission[] = [];
    for (let d = 15; d <= 19; d++) for (const id of ["p1", "p2", "p3"]) {
      subs.push(sub(id, "maptap", day(d), 800));
      subs.push(sub(id, "wordle", day(d), 3));
    }
    const p = buildPlayer(ctxOf(subs, "p1"));
    expect(p.hero!.week.place).toBe("=1ST");
    expect(p.hero!.tied.slice(-5).every(Boolean)).toBe(true);
    expect(p.hero!.tied.slice(0, 5).every((x) => !x)).toBe(true);
  });

  it("the streak is a win streak on Qualified days, not a posting streak", () => {
    // p2 posts every day but finishes 2nd; p1 wins every day.
    expect(buildPlayer(ctxOf(room(), "p2")).hero!.streak).toBe(0);
    // p3 wins days 17-19 (the others only post other games), so the streak is 3.
    const subs = room().filter((s) => !(["p1", "p2"].includes(s.playerId) && s.leagueDate >= day(17)));
    const p = buildPlayer(ctxOf(subs, "p3"));
    expect(p.hero!.streak).toBe(3);
  });

  it("a specialist is the room's leader in that game's wins (needs 3), a tie between two shares it", () => {
    const p1 = buildPlayer(ctxOf(room(), "p1"));
    expect(p1.hero!.strengths).toContain("MapTap specialist");
    expect(buildPlayer(ctxOf(room(), "p2")).hero!.strengths.some((x) => /specialist/.test(x))).toBe(false);
    const fakeStanding = (slug: string, date: string, order: string[]) =>
      ({ gameSlug: slug, leagueDate: date, status: "Qualified", rankings: order.map((id, i) => ({ playerId: id, placement: i === 1 && order.length === 4 ? 1 : i + 1, leaguePoints: 1 })) }) as never;
    const st = [1, 2, 3].flatMap((d) => [fakeStanding("wordle", day(d), ["a", "b", "c"]), fakeStanding("wordle", day(d + 3), ["c", "a", "b"])]);
    // a and c each won 3 days: both lead (a tie of two), b has none.
    expect(specialistOf(st, "a")).toBe("wordle");
    expect(specialistOf(st, "c")).toBe("wordle");
    expect(specialistOf(st, "b")).toBeNull();
    // Three leaders: nobody.
    expect(specialistOf([...st, ...[1, 2, 3].map((d) => fakeStanding("wordle", day(d + 6), ["b", "a", "c"]))], "a")).toBeNull();
  });

  it("a player who never wins is not 'best at' anything", () => {
    const p = buildPlayer(ctxOf(room(), "p4"));
    expect(p.games!.cards.some((c) => c.best)).toBe(false);
    expect(p.games!.sentence).not.toMatch(/best at/);
  });

  it("finish by week needs two finished weeks and always has a sentence", () => {
    const p = buildPlayer(ctxOf(room(), "p1"));
    // Weeks of 26 Oct, 2 Nov, 9 Nov are finished (the player started on 1 Nov), 16 Nov is live.
    expect(p.finish).not.toBeNull();
    expect(p.finish!.sentence).toBeTruthy();
    expect(p.finish!.columns.at(-1)!.live).toBe(true);
    expect(p.finish!.columns.every((c) => typeof c.tied === "boolean")).toBe(true);
    // One finished week plus the live one: no block.
    const few = [...Array(5)].flatMap((_, i) => ["p1", "p2", "p3"].map((id) => sub(id, "maptap", day(12 + i), 800 - (id === "p2" ? 50 : 0))));
    const q = buildPlayer(ctxOf(few, "p1"));
    expect(q.state).toBe("ok");
    expect(q.finish).toBeNull();
  });

  it("new player: friendly low-data state with one tile per game, no averages", () => {
    const subs = [...room(), sub("p6", "maptap", day(18), 720), sub("p6", "wordle", day(18), 4, { displayResult: "4/6" })];
    const p = buildPlayer(ctxOf(subs, "p6"));
    expect(p.state).toBe("new");
    expect(p.games).toBeNull();
    expect(p.finish).toBeNull();
    expect(p.showing).toBeNull();
    expect(p.hero!.strengths).toEqual([]);
    expect(p.hero!.results).toBe(2);
    expect(p.low!.title).toBe("Dan has posted 2 results.");
    expect(p.low!.text).toMatch(/after 5 results/);
    expect(p.low!.cards.map((c) => c.name).sort()).toEqual(["MapTap", "Wordle"]);
    expect(p.low!.cards[0].note).toBe("1 result · no averages yet");
  });

  it("a player with nothing posted gets the empty low state", () => {
    const p = buildPlayer(ctxOf(room(), "p6"));
    expect(p.state).toBe("new");
    expect(p.low!.title).toBe("Dan hasn't posted yet.");
    expect(p.low!.cards).toEqual([]);
    expect(p.hero!.week.place).toBeNull();
  });

  it("small rooms never claim top 2 or best-at (fewer than 3 or 4 players)", () => {
    const two = room().filter((s) => s.playerId === "p1" || s.playerId === "p2");
    const p = buildPlayer(ctxOf(two, "p1", { players: players.slice(0, 2) }));
    expect(p.state).toBe("ok");
    expect(p.games!.cards.some((c) => c.best)).toBe(false);
    expect(p.games!.sentence).not.toMatch(/best at/);
    expect(p.games!.cards.every((c) => !/Top 2/.test(c.note))).toBe(true);
    expect(p.hero!.strengths).not.toContain("MapTap specialist");
  });

  it("days that did not count are dimmed, not numbered", () => {
    // Day 19: p1 posts a game nobody else plays (needs half of the posters), so nothing counts.
    const subs = room().filter((s) => !(s.leagueDate === day(19) && s.playerId === "p1"));
    subs.push(sub("p1", "krillion", day(19), 2000));
    for (const id of ["p2", "p3", "p4"]) subs.push(sub(id, "geoguessr", day(19), 1000));
    const p = buildPlayer(ctxOf(subs.filter((s) => !(s.leagueDate === day(19) && (s.gameSlug === "maptap" || s.gameSlug === "wordle"))), "p1"));
    const last = p.hero!.days.length - 1;
    expect(p.hero!.dim[last]).toBe(true);
    expect(p.hero!.places[last]).toBeNull();
  });

  it("showing up lists runs and gaps, with the latest run counting", () => {
    const subs: Submission[] = [];
    for (const d of [1, 2, 3, 4, 5, 6, 7, 8, 9, 12, 13, 14, 15, 16, 18, 19]) for (const id of ["p1", "p2", "p3"]) subs.push(sub(id, "maptap", day(d), 800));
    const p = buildPlayer(ctxOf(subs, "p1"));
    const s = p.showing!;
    expect(s.runs).toEqual([
      { kind: "on", n: 9 },
      { kind: "off", n: 2 },
      { kind: "on", n: 5 },
      { kind: "off", n: 1 },
      { kind: "on", n: 2 },
    ]);
    expect(s.summary[s.summary.length - 1].live).toBe(true);
    expect(s.sentence).toBe("Played 16 of 19 days since 1 Nov.");
  });
});
