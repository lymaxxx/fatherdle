import { describe, it, expect } from "vitest";
import type { GameSlug, Player, Submission } from "../types";
import { buildLeagues } from "../analytics/feed";
import { resolveDatePeriod } from "../analytics/dates";
import { buildR2 } from "../analytics/r2";
import { buildLeague, leaderLine, previousSentence } from "../analytics/r2/league";
import { buildWeek, turningPoint } from "../analytics/r2/week";
import { computeWeek } from "../analytics/r2/common";
import { mondayOfWeekId, weekIdOf } from "../analytics/r2/weekid";
import type { R2Context, R2StandingRow } from "../analytics/r2/types";

const COLORS = ["#E6EB5E", "#FF8A3D", "#E3CDBE", "#6FA8DC", "#8A8C45", "#B79CF5", "#F2A7C3", "#5CC8B0"];
const NAMES = ["Chris", "Alex", "Maya", "Sam", "Jo", "Dan", "Bo", "Max", "Theo", "Raj", "Ollie", "Kim", "Lee", "Nina"];
const GAMES: GameSlug[] = ["wordle", "maptap", "krillion"];

function mkPlayers(n: number, joinedAt = "2026-10-01"): Player[] {
  return NAMES.slice(0, n).map((name, i) => ({
    id: `p${i + 1}`,
    slug: name.toLowerCase(),
    name,
    color: COLORS[i % COLORS.length],
    avatarInitials: name[0],
    joinedAt,
  }));
}

let seq = 0;
function sub(playerId: string, gameSlug: GameSlug, leagueDate: string, primaryValue: number, extra: Partial<Submission> = {}): Submission {
  return {
    id: `s${seq++}`,
    playerId,
    gameSlug,
    leagueDate,
    puzzleId: null,
    rawText: "x",
    primaryValue,
    secondaryValue: null,
    tertiaryValue: null,
    displayResult: String(primaryValue),
    failed: false,
    metadataJson: "{}",
    submittedAt: `${leagueDate}T12:00:00Z`,
    isLate: false,
    isCorrected: false,
    ...extra,
  };
}

/** wordle: lower is better, maptap: higher is better. `order` lists player ids best first. */
function game(date: string, slug: GameSlug, order: string[]): Submission[] {
  return order.map((id, i) => sub(id, slug, date, slug === "maptap" ? 1000 - i * 10 : 2 + i));
}

function ctxOf(players: Player[], submissions: Submission[], todayDate: string, meId?: string, week?: string, games: GameSlug[] = GAMES): R2Context {
  const scope = () => games;
  return {
    todayDate,
    players,
    submissions,
    period: resolveDatePeriod("week", todayDate),
    scope,
    activeGames: games,
    meId,
    week,
    room: { name: "Dads", code: "DADS" },
    leagues: buildLeagues(todayDate, submissions, players, scope),
  };
}

/**
 * Week of Mon 16 Nov 2026 (ISO W47): Chris wins Mon+Tue, Alex Wed (tie broken by game), Maya Thu... final: Chris champion.
 * Week of Mon 23 Nov (W48) is live on Thu 26 Nov.
 */
function scenario() {
  const players = mkPlayers(3);
  const subs: Submission[] = [];
  const day = (date: string, w: string[], m: string[]) => subs.push(...game(date, "wordle", w), ...game(date, "maptap", m));
  // week 46 (Nov 9-15): Alex champion
  day("2026-11-09", ["p2", "p1", "p3"], ["p2", "p3", "p1"]);
  day("2026-11-10", ["p2", "p3", "p1"], ["p2", "p1", "p3"]);
  // week 47 (Nov 16-22): Chris
  day("2026-11-16", ["p1", "p2", "p3"], ["p1", "p3", "p2"]);
  day("2026-11-17", ["p1", "p3", "p2"], ["p1", "p2", "p3"]);
  day("2026-11-18", ["p2", "p1", "p3"], ["p2", "p1", "p3"]);
  day("2026-11-19", ["p3", "p1", "p2"], ["p1", "p3", "p2"]);
  day("2026-11-20", ["p1", "p2", "p3"], ["p1", "p2", "p3"]);
  // week 48 (Nov 23-): Mon Chris, Tue Alex, Wed tie (Chris wordle, Alex maptap), Thu live
  day("2026-11-23", ["p1", "p2", "p3"], ["p1", "p2", "p3"]);
  day("2026-11-24", ["p2", "p1", "p3"], ["p2", "p3", "p1"]);
  day("2026-11-25", ["p1", "p2", "p3"], ["p2", "p1", "p3"]);
  // Thu: wordle 3 players, maptap only Alex (pending), krillion none (quiet)
  subs.push(...game("2026-11-26", "wordle", ["p1", "p2", "p3"]), ...game("2026-11-26", "maptap", ["p2"]));
  return { players, subs };
}

describe("week ids", () => {
  it("round-trips year-safe ids and accepts dates", () => {
    expect(weekIdOf("2026-11-16")).toBe("2026-W47");
    expect(mondayOfWeekId("2026-W47")).toBe("2026-11-16");
    expect(mondayOfWeekId("2026-11-19")).toBe("2026-11-16");
    expect(mondayOfWeekId("2026-W01")).toBe("2025-12-29");
    expect(weekIdOf("2025-12-29")).toBe("2026-W01");
    expect(weekIdOf("2021-01-03")).toBe("2020-W53");
    expect(mondayOfWeekId("2020-W53")).toBe("2020-12-28");
    expect(mondayOfWeekId("nope")).toBeNull();
    expect(mondayOfWeekId("2026-W60")).toBeNull();
  });
});

describe("league block", () => {
  const { players, subs } = scenario();
  const L = buildLeague(ctxOf(players, subs, "2026-11-26", "p2"));

  it("header model", () => {
    expect(L.weekId).toBe("2026-W48");
    expect(L.weekNumber).toBe(48);
    expect(L.dayName).toBe("Thursday");
    expect(L.daysToPlay).toBe(3);
    expect(L.subline).toBe("Week 48 · Thursday · 3 days to play");
    expect(L.empty).toBe(false);
  });

  it("week timeline: past winners, tied day, today summary, future", () => {
    const t = L.timeline.days;
    expect(t.map((d) => d.state)).toEqual(["past", "past", "past", "today", "future", "future", "future"]);
    expect(t[0].winners.map((w) => w.name)).toEqual(["Chris"]);
    expect(t[1].winners.map((w) => w.name)).toEqual(["Alex"]);
    expect(t[2].tied).toBe(true);
    expect(t[2].winners.map((w) => w.name).sort()).toEqual(["Alex", "Chris"]);
    expect(t[4].winners).toEqual([]);
    expect(t[3].dow).toBe("THU");
    // 1 counted game today (wordle); maptap is pending. Alex (me) posted wordle: 2nd today on points? p2 has 2 wordle + maptap pending
    expect(L.timeline.todayText).toBe("1 of 1 counted · you're 2nd today");
  });

  it("days won per player Monday to Sunday", () => {
    const chris = L.week.standings.find((r) => r.player.name === "Chris")!;
    const alex = L.week.standings.find((r) => r.player.name === "Alex")!;
    expect(chris.days).toEqual([true, false, true, false, false, false, false]);
    expect(alex.days).toEqual([false, true, true, false, false, false, false]);
    expect(chris.daysWon).toBe(2);
  });

  it("standings: ranks, 'you', pending", () => {
    const rows = L.week.standings;
    expect(rows[0].rank).toBe(1);
    expect(rows.find((r) => r.player.id === "p2")!.you).toBe(true);
    expect(rows.every((r) => r.points != null)).toBe(true);
    expect(L.today.standings[0].days).toEqual([]);
  });

  it("leader sentence uses points per win and tie wording", () => {
    const row = (name: string, points: number | null, rank: number): R2StandingRow => ({
      player: { id: name, name, initials: name[0], color: "#fff" },
      rank,
      tied: false,
      points,
      counted: 0,
      wins: 0,
      days: [],
      daysWon: 0,
      you: false,
    });
    expect(leaderLine([row("Chris", 62, 1), row("Alex", 59, 2), row("Dan", null, 3)], "week", 5, 6)).toBe(
      "Chris leads by 3. Alex needs one more game win, with 6 games still open today."
    );
    expect(leaderLine([row("Chris", 62, 1), row("Alex", 50, 2), row("Maya", 20, 3)], "week", 5, 0)).toBe("Chris leads by 12.");
    expect(leaderLine([row("Chris", 62, 1), row("Alex", 53, 2), row("Maya", 9, 3)], "week", 5, 2)).toBe(
      "Chris leads by 9. Alex needs two more game wins, with 2 games still open today."
    );
    expect(leaderLine([row("Chris", 62, 1), row("Alex", 62, 1), row("Maya", 10, 3)], "week", 5, 1)).toBe(
      "Chris and Alex are level at the top on 62. 1 game still open today."
    );
    expect(leaderLine([row("Chris", 62, 1), row("Alex", 59, 2)], "week", 5, 0)).toBe("Chris leads Alex by 3. It's a two-horse race.");
    expect(leaderLine([row("Chris", null, 1)], "week", 5, 1)).toMatch(/No points yet this week/);
    expect(leaderLine([row("Chris", null, 1)], "today", 5, 1)).toMatch(/No points yet today/);
  });

  it("today view standings and games board", () => {
    expect(L.today.standings[0].player.name).toBe("Chris");
    expect(L.today.subline).toMatch(/1 of 3 games count/);
    const g = L.games;
    expect(g.total).toBe(3);
    expect(g.counted).toBe(1);
    const wordle = g.tiles.find((t) => t.slug === "wordle")!;
    expect(wordle.counts).toBe(true);
    expect(wordle.loggers.map((l) => l.player.name)).toEqual(["Chris", "Alex", "Maya"]); // finishing order
    expect(wordle.loggers[0].first).toBe(true);
    expect(wordle.loggers[1].first).toBe(false);
    expect(wordle.loggers.find((l) => l.you)!.player.name).toBe("Alex");
    const maptap = g.tiles.find((t) => t.slug === "maptap")!;
    expect(maptap.counts).toBe(false); // 1 of 3 posted, needs 2
    expect(maptap.nonPlayers).toBe(2);
    expect(maptap.loggers[0].first).toBe(false); // lone logger is not "1st"
    expect(g.tiles[0].slug).toBe("wordle"); // counted games first
    expect(g.quiet.map((q) => q.slug)).toEqual(["krillion"]);
  });

  it("previous leagues, record and sentence", () => {
    expect(L.previous.map((p) => p.id)).toEqual(["2026-W47", "2026-W46"]);
    const w47 = L.previous[0];
    expect(w47.winners.map((w) => w.name)).toEqual(["Chris"]);
    expect(w47.runnersUp).toHaveLength(2);
    expect(w47.myPlace).toBeGreaterThan(1);
    expect(L.previous[1].winners[0].name).toBe("Alex");
    expect(L.previous[1].myPlace).toBe(1);
    expect(L.previousSentence).toBe("2 different winners in the last 2.");
    expect(L.record!.wins).toBe(1);
    expect(L.record!.podiums).toBe(2);
    expect(L.record!.finishes.map((f) => f.number)).toEqual([46, 47, 48]);
    expect(L.record!.finishes[2].live).toBe(true);
  });

  it("no recap except on Monday", () => {
    expect(L.recap).toBeNull();
  });

  it("previousSentence variants", () => {
    const w = (n: string) => ({ winners: [{ id: n, name: n, initials: n[0], color: "#fff" }] }) as never;
    expect(previousSentence([w("Chris"), w("Alex"), w("Chris"), w("Maya")])).toBe("Chris has won 2 of the last 4.");
    expect(previousSentence([])).toBe("");
  });

  it("works without me", () => {
    const l = buildLeague(ctxOf(players, subs, "2026-11-26"));
    expect(l.record).toBeNull();
    expect(l.week.standings.some((r) => r.you)).toBe(false);
    expect(l.timeline.todayText).toBe("1 counted today");
  });
});

describe("Monday recap", () => {
  const { players, subs } = scenario();
  it("shows last week's champion on Monday only", () => {
    const l = buildLeague(ctxOf(players, subs, "2026-11-30", "p2"));
    expect(l.recap).not.toBeNull();
    expect(l.recap!.number).toBe(48);
    expect(l.recap!.champions.map((c) => c.name)).toEqual(["Chris"]);
    expect(l.recap!.points).toBeGreaterThan(0);
    expect(l.recap!.daysWon).toBeGreaterThanOrEqual(1);
    expect(l.recap!.runnersUp).toHaveLength(2);
    expect(l.daysToPlay).toBe(6);
    // Tuesday: gone
    expect(buildLeague(ctxOf(players, subs, "2026-12-01", "p2")).recap).toBeNull();
  });

  it("Sunday says last day", () => {
    expect(buildLeague(ctxOf(players, subs, "2026-11-29", "p2")).subline).toBe("Week 48 · Sunday · last day");
  });
});

describe("week overview", () => {
  const { players, subs } = scenario();
  const ctx = ctxOf(players, subs, "2026-11-26", "p2");
  const W = buildWeek(ctx, "2026-W47")!;

  it("final standings, header and navigation", () => {
    expect(W.number).toBe(47);
    expect(W.label).toBe("16–22 Nov");
    expect(W.final).toBe(true);
    expect(W.standings[0].player.name).toBe("Chris");
    expect(W.champions.map((c) => c.name)).toEqual(["Chris"]);
    expect(W.prevId).toBe("2026-W46");
    expect(W.nextId).toBeNull();
    expect(W.nextIsCurrent).toBe(true);
    expect(W.tie).toBe(false);
    expect(W.headline).toMatch(/^Chris won by \d+ and took \d of 7 days\.$/);
  });

  it("accepts a Monday date and rejects the future", () => {
    expect(buildWeek(ctx, "2026-11-16")!.id).toBe("2026-W47");
    expect(buildWeek(ctx, "2026-W49")).toBeNull();
    expect(buildWeek(ctx, "junk")).toBeNull();
  });

  it("day by day grid has places per player per day", () => {
    expect(W.grid.days).toHaveLength(7);
    const chris = W.grid.rows.find((r) => r.player.name === "Chris")!;
    expect(chris.places[0]).toBe(1);
    expect(chris.places[1]).toBe(1);
    expect(chris.places[5]).toBeNull(); // Saturday: nobody played
    expect(W.grid.sentence).toMatch(/^Chris won /);
  });

  it("game winners with days won", () => {
    expect(W.gameWinners.items.map((i) => i.slug).sort()).toEqual(["maptap", "wordle"]);
    const wordle = W.gameWinners.items.find((i) => i.slug === "wordle")!;
    expect(wordle.winner!.name).toBe("Chris");
    expect(wordle.daysWon).toBe(3);
    expect(W.gameWinners.sentence).toMatch(/Chris owned/);
  });

  it("turning point sentence", () => {
    expect(W.turningPoint).toMatch(/Chris (led from the first day|took the lead on \w+)/);
    const core = computeWeek(ctx, "2026-11-16");
    const names = new Map(players.map((p) => [p.id, p.name]));
    expect(turningPoint(core, "p1", names)).toBe("Chris led from the first day and never let go.");
    // Alex's week-46 (Alex won both days)
    const w46 = computeWeek(ctx, "2026-11-09");
    expect(turningPoint(w46, "p2", names)).toBe("Alex led from the first day and never let go.");
    // pretend Maya was champion of W47: she never led until the end -> tie-break wording
    expect(turningPoint(core, "p3", names)).toMatch(/edged it on the tie-break/);
  });

  it("turning point: lead taken mid-week", () => {
    const pl = mkPlayers(2);
    const s: Submission[] = [
      ...game("2026-11-16", "wordle", ["p2", "p1"]),
      ...game("2026-11-17", "wordle", ["p1", "p2"]),
      ...game("2026-11-18", "wordle", ["p1", "p2"]),
      ...game("2026-11-19", "wordle", ["p1", "p2"]),
    ];
    const c = ctxOf(pl, s, "2026-11-24", "p1");
    const w = buildWeek(c, "2026-W47")!;
    expect(w.turningPoint).toBe("Chris took the lead on Wednesday and never lost it.");
  });

  it("my week summary", () => {
    expect(W.mine).not.toBeNull();
    expect(W.mine!.ordinal).toMatch(/^\d(ST|ND|RD|TH)$/);
    expect(W.mine!.text).toMatch(/Best day \w+day\. Best game /);
  });

  it("records only when a result beats all earlier ones", () => {
    const pl = mkPlayers(3);
    const s = [
      ...game("2026-11-02", "wordle", ["p1", "p2", "p3"]),
      ...game("2026-11-03", "wordle", ["p1", "p2", "p3"]),
      ...game("2026-11-04", "wordle", ["p1", "p2", "p3"]),
      sub("p2", "wordle", "2026-11-17", 1, { displayResult: "1/6" }),
      sub("p1", "wordle", "2026-11-17", 3),
    ];
    const w = buildWeek(ctxOf(pl, s, "2026-11-24", "p1"), "2026-W47")!;
    expect(w.records).toHaveLength(1);
    expect(w.records[0]).toMatchObject({ slug: "wordle", result: "1/6", day: "Tue" });
    expect(W.records).toEqual([]);
  });

  it("buildR2 only builds the week when asked", () => {
    expect(buildR2(ctxOf(players, subs, "2026-11-26")).week).toBeUndefined();
    expect(buildR2(ctxOf(players, subs, "2026-11-26", "p2", "2026-W47")).week!.id).toBe("2026-W47");
  });
});

describe("ties", () => {
  it("level on points and game wins shares the title", () => {
    const pl = mkPlayers(2);
    const s = [...game("2026-11-16", "wordle", ["p1", "p2"]), ...game("2026-11-17", "wordle", ["p2", "p1"])];
    const w = buildWeek(ctxOf(pl, s, "2026-11-24", "p1"), "2026-W47")!;
    expect(w.tie).toBe(true);
    expect(w.champions.map((c) => c.name).sort()).toEqual(["Alex", "Chris"]);
    expect(w.standings[0].tied).toBe(true);
    expect(w.standings[0].rank).toBe(1);
    expect(w.headline).toBe("Alex and Chris finished level on 3.");
    expect(w.turningPoint).toMatch(/level at the top/);
    const l = buildLeague(ctxOf(pl, s, "2026-11-24", "p1"));
    expect(l.previous[0].winners).toHaveLength(2);
    expect(l.previous[0].runnersUp).toEqual([]);
  });

  it("three-way level on points: champions are the ones level on wins too", () => {
    const pl = mkPlayers(3);
    // Chris: 1st in wordle (3) + 3rd in maptap (1) = 4 ; Alex: 2nd + 2nd = 4 ; Chris has 1 win, Alex 0
    const s = [...game("2026-11-16", "wordle", ["p1", "p2", "p3"]), ...game("2026-11-16", "maptap", ["p3", "p2", "p1"])];
    const w = buildWeek(ctxOf(pl, s, "2026-11-24"), "2026-W47")!;
    expect(w.tie).toBe(true);
    // Chris and Maya share rank 1 (same points and wins); Alex is level on points but behind on wins
    expect(w.headline).toBe("Chris and Maya finished level on 4.");
    expect(w.champions.map((c) => c.name)).toEqual(["Chris", "Maya"]);
  });
});

describe("room sizes", () => {
  it("empty room", () => {
    const l = buildLeague(ctxOf(mkPlayers(3), [], "2026-11-23", "p1"));
    expect(l.empty).toBe(true);
    expect(l.subline).toBe("Week 48 · Monday · new room");
    expect(l.week.standings.every((r) => r.points === null)).toBe(true);
    expect(l.room).toMatchObject({ name: "Dads", code: "DADS", playerCount: 3, gameCount: 3 });
    expect(l.week.leaderLine).toMatch(/No points yet/);
    expect(l.previous).toEqual([]);
    expect(l.record).toBeNull();
    expect(l.recap).toBeNull();
    expect(l.games.tiles).toEqual([]);
    expect(l.games.quiet).toHaveLength(3);
    expect(l.timeline.todayText).toBe("No game counted yet");
  });

  it("no players at all", () => {
    const l = buildLeague(ctxOf([], [], "2026-11-23"));
    expect(l.empty).toBe(true);
    expect(l.week.standings).toEqual([]);
  });

  it("2 players", () => {
    const pl = mkPlayers(2);
    const s = [...game("2026-11-23", "wordle", ["p1", "p2"]), ...game("2026-11-24", "wordle", ["p2", "p1"]), ...game("2026-11-24", "maptap", ["p2", "p1"])];
    const l = buildLeague(ctxOf(pl, s, "2026-11-25", "p1"));
    expect(l.week.standings).toHaveLength(2);
    expect(l.week.standings[0].player.name).toBe("Alex");
    expect(l.week.leaderLine).toBe("Alex leads Chris by 1. It's a two-horse race. 3 games still open today.");
  });

  it("14 players: pending rows, 'leads N players'", () => {
    const pl = mkPlayers(14);
    const ids = pl.map((p) => p.id);
    const s = [
      ...game("2026-11-23", "wordle", ids.slice(0, 13)),
      ...game("2026-11-23", "maptap", ids.slice(0, 13).reverse()),
      ...game("2026-11-23", "krillion", ids.slice(0, 13)),
    ];
    const l = buildLeague(ctxOf(pl, s, "2026-11-23", "p2"));
    expect(l.week.standings).toHaveLength(14);
    expect(l.week.standings[13].points).toBeNull(); // Nina posted nothing
    expect(l.week.standings[13].player.name).toBe("Nina");
    expect(l.week.leaderLine).toMatch(/^\w+ leads 13 players by/);
    expect(l.games.tiles.length).toBeGreaterThan(0);
    expect(l.games.tiles[0].nonPlayers).toBe(1);
  });
});

describe("review fixes", () => {
  const row = (name: string, points: number | null, rank: number): R2StandingRow => ({
    player: { id: name, name, initials: name[0], color: "#fff" },
    rank,
    tied: false,
    points,
    counted: 0,
    wins: 0,
    days: [],
    daysWon: 0,
    you: false,
  });

  it("no posts today: a gap of 1 still needs one game win, not two", () => {
    const pl = mkPlayers(3);
    const s = [...game("2026-11-23", "wordle", ["p1", "p2", "p3"]), ...game("2026-11-23", "maptap", ["p1", "p2", "p3"])];
    // Tuesday, nobody has posted yet
    const l = buildLeague(ctxOf(pl, s, "2026-11-24", "p1"));
    const rows = l.week.standings;
    const gap = (rows[0].points as number) - (rows[1].points as number);
    expect(gap).toBeGreaterThan(0);
    expect(l.week.leaderLine).not.toMatch(/two more game wins/);
    expect(l.week.leaderLine).toMatch(/needs one more game win/);
  });

  it("two-horse race copy comes from the room size, pending rows included", () => {
    expect(leaderLine([row("Chris", 40, 1), row("Alex", 37, 2)], "week", 2, 0)).toBe("Chris leads Alex by 3. It's a two-horse race.");
    expect(leaderLine([row("Chris", 40, 1), row("Alex", 37, 2)], "today", 2, 1)).toBe("Chris leads Alex today by 3. It's a two-horse race. 1 game still open today.");
  });

  it("tie for 2nd names both chasers", () => {
    const line = leaderLine([row("Chris", 62, 1), row("Duncan", 59, 2), row("Maksim", 59, 2), row("Dan", 20, 4)], "week", 5, 0);
    expect(line).toBe("Chris leads by 3. Duncan and Maksim are joint 2nd and need one more game win.");
  });

  it("level on points but separated on game wins says who is ahead", () => {
    expect(leaderLine([row("Chris", 62, 1), row("Alex", 62, 2), row("Maya", 10, 3)], "week", 5, 0)).toBe(
      "Chris and Alex are level at the top on 62. Chris is ahead on game wins."
    );
  });

  it("today pill: joint, and a short text before any game counts", () => {
    const pl = mkPlayers(2);
    const s = [...game("2026-11-24", "wordle", ["p1", "p2"])];
    const l = buildLeague(ctxOf(pl, [...s, sub("p1", "maptap", "2026-11-24", 900)], "2026-11-24", "p1"));
    expect(l.timeline.todayShort.length).toBeLessThanOrEqual(16);
    const none = buildLeague(ctxOf(pl, game("2026-11-23", "wordle", ["p1", "p2"]), "2026-11-24", "p1"));
    expect(none.timeline.todayText).toBe("No game counted yet");
    expect(none.timeline.todayShort).toBe("0 counted");
  });

  it("pending rows follow last week's finish, not the alphabet", () => {
    const pl = mkPlayers(4); // Chris, Alex, Maya, Sam
    const s = [
      // last week: Sam 1st, Maya 2nd, Alex 3rd, Chris 4th
      ...game("2026-11-16", "wordle", ["p4", "p3", "p2", "p1"]),
      ...game("2026-11-16", "maptap", ["p4", "p3", "p2", "p1"]),
      ...game("2026-11-23", "wordle", ["p1", "p2"]),
      ...game("2026-11-23", "maptap", ["p1", "p2"]),
    ];
    const l = buildLeague(ctxOf(pl, s, "2026-11-23", "p1"));
    const names = l.week.standings.map((r) => r.player.name);
    expect(names.slice(2)).toEqual(["Sam", "Maya"]);
    expect(l.week.standings.map((r) => r.rank)).toEqual([1, 2, 3, 4]);
  });

  it("mid-week joiner never appears in an old week's table", () => {
    const pl = mkPlayers(3);
    pl[2] = { ...pl[2], joinedAt: "2026-11-24" };
    const s = [...game("2026-11-16", "wordle", ["p1", "p2"]), ...game("2026-11-17", "wordle", ["p2", "p1"])];
    const w = buildWeek(ctxOf(pl, s, "2026-11-26", "p1"), "2026-W47")!;
    expect(w.standings.map((r) => r.player.name).sort()).toEqual(["Alex", "Chris"]);
    expect(w.grid.rows.map((r) => r.player.name).sort()).toEqual(["Alex", "Chris"]);
  });

  it("disabled games leave the board and the records", () => {
    const pl = mkPlayers(3);
    const s = [
      ...game("2026-11-02", "wordle", ["p1", "p2", "p3"]),
      ...game("2026-11-03", "wordle", ["p1", "p2", "p3"]),
      ...game("2026-11-04", "wordle", ["p1", "p2", "p3"]),
      sub("p2", "wordle", "2026-11-17", 1, { displayResult: "1/6" }),
      sub("p1", "wordle", "2026-11-17", 3),
      ...game("2026-11-24", "wordle", ["p1", "p2", "p3"]),
      ...game("2026-11-24", "maptap", ["p1", "p2", "p3"]),
    ];
    const only = buildLeague(ctxOf(pl, s, "2026-11-24", "p1", undefined, ["maptap"]));
    expect(only.games.total).toBe(1);
    expect(only.games.tiles.map((t) => t.slug)).toEqual(["maptap"]);
    expect(only.games.quiet).toEqual([]);
    const w = buildWeek(ctxOf(pl, s, "2026-11-26", "p1", undefined, ["maptap"]), "2026-W47")!;
    expect(w.records).toEqual([]);
  });

  it("a week with no counted games has no winners and doesn't crash", () => {
    const pl = mkPlayers(3);
    // three players, one different game each: 1 of 3 active players posted each, none reaches half
    const s = [sub("p1", "wordle", "2026-11-17", 3), sub("p2", "maptap", "2026-11-17", 900), sub("p3", "krillion", "2026-11-17", 5)];
    const w = buildWeek(ctxOf(pl, s, "2026-11-26", "p1"), "2026-W47")!;
    expect(w.gameWinners.items).toEqual([]);
    expect(w.gameWinners.sentence).toBe("");
    expect(w.records).toEqual([]);
    expect(w.standings.every((r) => (r.points ?? 0) === 0)).toBe(true);
  });

  it("gap weeks: prev and next skip weeks nobody played", () => {
    const pl = mkPlayers(3);
    // W45 (Nov 2) and W47 (Nov 16) have results, W46 is empty; today is in W48
    const s = [...game("2026-11-03", "wordle", ["p1", "p2", "p3"]), ...game("2026-11-17", "wordle", ["p2", "p1", "p3"])];
    const c = ctxOf(pl, s, "2026-11-26", "p1");
    const w47 = buildWeek(c, "2026-W47")!;
    expect(w47.prevId).toBe("2026-W45");
    expect(w47.nextId).toBeNull();
    expect(w47.nextIsCurrent).toBe(true);
    const w45 = buildWeek(c, "2026-W45")!;
    expect(w45.prevId).toBeNull();
    expect(w45.nextId).toBe("2026-W47");
    expect(w45.nextIsCurrent).toBe(false);
  });

  it("tie decided on game wins names the winner", () => {
    const pl = mkPlayers(3);
    const s = [...game("2026-11-16", "wordle", ["p1", "p2", "p3"]), ...game("2026-11-16", "maptap", ["p2", "p3", "p1"]), ...game("2026-11-17", "wordle", ["p1", "p2", "p3"])];
    const w = buildWeek(ctxOf(pl, s, "2026-11-24"), "2026-W47")!;
    expect(w.tie).toBe(true);
    expect(w.champions.map((c) => c.name)).toEqual(["Chris"]);
    expect(w.turningPoint).toBe("Chris and Alex were level at the top at the end. Chris won the tie-break on game wins.");
  });

  it("league block is only built for the league view", () => {
    const { players: p, subs } = scenario();
    expect(buildR2(ctxOf(p, subs, "2026-11-26")).league).toBeDefined();
    expect(buildR2({ ...ctxOf(p, subs, "2026-11-26"), view: "league" }).league).toBeDefined();
    expect(buildR2({ ...ctxOf(p, subs, "2026-11-26"), feed: {} }).league).toBeUndefined();
    expect(buildR2(ctxOf(p, subs, "2026-11-26", "p2", "2026-W47")).league).toBeUndefined();
  });
});
