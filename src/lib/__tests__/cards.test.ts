import { describe, it, expect } from "vitest";
import type { GameSlug, Player, Submission } from "../types";
import { calculateLeagueStandings } from "../analytics/engine";
import { resolveDatePeriod } from "../analytics/dates";
import {
  buildGameCard,
  buildLeagueCard,
  buildMonthCard,
  buildShareCard,
  buildTodayCard,
  buildWeekCard,
  numberTokens,
  visibleNumbers,
} from "../analytics/cards";

const P = (id: string, name: string, color: string): Player => ({
  id,
  slug: id,
  name,
  color,
  avatarInitials: name[0],
  joinedAt: "2026-10-01",
});
const PLAYERS = [P("a", "Alex", "#6FA8DC"), P("b", "Maya", "#F2A7C3"), P("c", "Sam", "#5CC8B0")];

function sub(playerId: string, gameSlug: GameSlug, leagueDate: string, primaryValue: number, extra: Partial<Submission> = {}): Submission {
  return {
    id: `${leagueDate}_${gameSlug}_${playerId}`,
    playerId,
    gameSlug,
    leagueDate,
    puzzleId: null,
    rawText: "",
    primaryValue,
    secondaryValue: null,
    tertiaryValue: null,
    displayResult: String(primaryValue),
    failed: false,
    metadataJson: "{}",
    submittedAt: `${leagueDate}T${String(10 + PLAYERS.findIndex((p) => p.id === playerId)).padStart(2, "0")}:00:00Z`,
    isLate: false,
    isCorrected: false,
    ...extra,
  };
}

const TODAY = "2026-11-18"; // Wednesday, week 47 (16-22 Nov)
const input = (submissions: Submission[], todayDate = TODAY) => ({ submissions, players: PLAYERS, todayDate });

/** Both players play wordle + maptap on every listed day; `a` always wins. */
function duel(days: string[]): Submission[] {
  return days.flatMap((d) => [
    sub("a", "wordle", d, 3),
    sub("b", "wordle", d, 4),
    sub("a", "maptap", d, 900),
    sub("b", "maptap", d, 800),
    sub("a", "krillion", d, 500),
    sub("b", "krillion", d, 400),
  ]);
}

describe("period gating", () => {
  it("month and all-time cards carry no league place", () => {
    const subs = duel(["2026-11-16", "2026-11-17", "2026-11-18"]);
    for (const mode of ["month", "all"] as const) {
      const card = buildMonthCard(input(subs), { playerId: "a", mode });
      const json = JSON.stringify(card);
      expect(json).not.toMatch(/placeLabel|leaguePlace|leagueRank/);
      expect(card.kind).toBe("month");
    }
    expect(buildMonthCard(input(subs), { playerId: "a", mode: "all" }).calendar).toBeNull();
    expect(buildMonthCard(input(subs), { playerId: "a", mode: "month" }).trophies).toBeNull();
  });

  it("maps custom ranges by length", () => {
    const subs = duel(["2026-11-16", "2026-11-17", "2026-11-18"]);
    const k = (period: string) => buildShareCard(input(subs), { kind: "month", playerId: "a", period }).kind;
    expect(k("2026-11-18..2026-11-18")).toBe("today");
    expect(k("2026-11-12..2026-11-18")).toBe("week");
    expect(k("2026-11-01..2026-11-18")).toBe("month");
  });
});

describe("today card", () => {
  it("live day says SO FAR", () => {
    const subs = [
      ...duel(["2026-11-16", "2026-11-17"]),
      sub("a", "wordle", TODAY, 3),
      sub("a", "maptap", TODAY, 900),
      sub("b", "wordle", TODAY, 4),
    ];
    const card = buildTodayCard(input(subs), { playerId: "a" });
    expect(card.isLive).toBe(true);
    expect(card.verdict?.join(" ")).toContain("SO FAR");
    const behind = buildTodayCard(input(subs), { playerId: "b" });
    expect(behind.verdict?.join(" ")).toContain("SO FAR");
    expect(behind.verdict?.[0]).toBe("2ND");
  });

  it("a finished day says WON THE DAY", () => {
    const subs = duel(["2026-11-16", "2026-11-17"]);
    const card = buildTodayCard(input(subs), { playerId: "a", date: "2026-11-17" });
    expect(card.verdict).toEqual(["WON", "THE DAY"]);
    expect(card.byPlace[0].label).toBe("1ST");
    expect(card.sentence).toContain("clear of Maya");
  });

  it("a tie gives JOINT", () => {
    const d = "2026-11-17";
    const subs = [sub("a", "wordle", d, 3), sub("b", "wordle", d, 3), sub("c", "wordle", d, 5)];
    const card = buildTodayCard(input(subs), { playerId: "a", date: d });
    expect(card.tied).toBe(true);
    expect(card.verdict?.[0]).toBe("JOINT");
    const group = buildTodayCard(input(subs), { scope: "group", date: d });
    expect(group.names).toEqual(["Alex", "Maya"]);
    expect(group.verdict?.[0]).toBe("JOINT");
  });

  it("empty day lists open games", () => {
    const card = buildTodayCard(input([]), { playerId: "a" });
    expect(card.state).toBe("empty");
    expect(card.verdict).toBeNull();
    expect(card.sentence).toBe("16 games open. First result takes the lead.");
  });

  it("number in the sentence is not repeated in the badge", () => {
    const sub1 = duel(["2026-11-16", "2026-11-17"]);
    const week = buildWeekCard(input(sub1), { playerId: "b" });
    const tokens = new Set(numberTokens(week.sentence));
    for (const t of numberTokens((week.verdict ?? []).join(" "))) expect(tokens.has(t)).toBe(false);
    expect(visibleNumbers(week).length).toBeGreaterThan(0);
  });
});

describe("gates", () => {
  it("no streak with 2 days, streak with 3", () => {
    const two = buildWeekCard(input(duel(["2026-11-17", "2026-11-18"])), { playerId: "a" });
    expect(two.streak).toBeNull();
    const three = buildWeekCard(input(duel(["2026-11-16", "2026-11-17", "2026-11-18"])), { playerId: "a" });
    expect(three.streak?.n).toBe(3);
    expect(three.streak?.label).toMatch(/^DAY .* STREAK$/);
  });

  it("no rival with 3 shared days, rival with 4", () => {
    const three = buildMonthCard(input(duel(["2026-11-14", "2026-11-16", "2026-11-17"])), { playerId: "a" });
    expect(three.rival).toBeNull();
    const four = buildMonthCard(input(duel(["2026-11-14", "2026-11-16", "2026-11-17", "2026-11-18"])), { playerId: "a" });
    expect(four.rival).toMatchObject({ name: "Maya", won: 4, lost: 0, shared: 4 });
  });

  it("no persona below 10 days", () => {
    const card = buildMonthCard(input(duel(["2026-11-14", "2026-11-16", "2026-11-17", "2026-11-18"])), { playerId: "a" });
    expect(card.persona).toBeNull();
  });

  it("calendar marks missed days and counts places", () => {
    const card = buildMonthCard(input(duel(["2026-11-14", "2026-11-16", "2026-11-18"])), { playerId: "a" });
    expect(card.calendar?.monthLabel).toBe("NOVEMBER");
    expect(card.calendar?.firstWeekday).toBe(6); // 1 Nov 2026 is a Sunday; columns are Monday-first
    expect(card.calendar?.days.find((d) => d.date === 17)?.place).toBe("missed");
    expect(card.calendar?.days.find((d) => d.date === 16)?.place).toBe(1);
    expect(card.calendar?.days.some((d) => d.date === 19)).toBe(false); // future omitted
    expect(card.calendar?.counts.first).toBe(3);
  });
});

describe("league + game cards", () => {
  it("live league names the leader and lists days won", () => {
    const card = buildLeagueCard(input(duel(["2026-11-16", "2026-11-17"])));
    expect(card.isLive).toBe(true);
    expect(card.title).toBe("LEADER");
    expect(card.verdict?.join(" ")).toMatch(/^\d+ PTS CLEAR$/);
    expect(card.metaRight).toBe("WEEK 47 · WED SO FAR");
    expect(card.sentence).toMatch(/^Ahead (since \w+|from the start), with .* to play\.$/);
    expect(card.rows[0]).toMatchObject({ name: "Alex", rank: 1, daysWon: 2 });
  });

  it("final league champion", () => {
    const card = buildLeagueCard(input(duel(["2026-11-16", "2026-11-17"]), "2026-11-24"), { date: "2026-11-17" });
    expect(card.state).toBe("final");
    expect(card.title).toBe("CHAMPION");
    expect(card.metaRight).toBe("WEEK 47 · FINAL");
  });

  it("MapTap difficulty buckets use 5 rounds: easy r1-2, medium r3-4, hard r5", () => {
    const rounds = [100, 100, 80, 60, 40].map((score) => ({ score, badge: "x" }));
    const subs = [16, 17, 18].flatMap((day) =>
      ["a", "b"].map((id) =>
        sub(id, "maptap", `2026-11-${day}`, id === "a" ? 900 : 800, { metadataJson: JSON.stringify({ rounds }) })
      )
    );
    const card = buildGameCard(input(subs), { slug: "maptap", period: "week" });
    expect(card.special?.kind).toBe("maptapRings");
    if (card.special?.kind === "maptapRings") {
      expect(card.special.rings.map((r) => r.pct)).toEqual([100, 70, 40]);
      expect(card.special.weakest).toBe(2);
    }
    expect(card.winner?.name).toBe("Alex");
    expect(card.winner?.won).toBe(3);
  });

  it("special slot is removed below 5 results", () => {
    const subs = [sub("a", "maptap", "2026-11-17", 900), sub("b", "maptap", "2026-11-17", 800)];
    expect(buildGameCard(input(subs), { slug: "maptap" }).special).toBeNull();
  });
});

describe("today day standings match the engine (League tab 'Today')", () => {
  // Alex plays alone in four games (pending, 0 points) and is 2nd in two qualified games;
  // Maya and Sam play the qualified games. The day table must follow the engine, not raw placements.
  const subs: Submission[] = [
    sub("a", "wordle", TODAY, 4),
    sub("b", "wordle", TODAY, 3),
    sub("c", "wordle", TODAY, 5),
    sub("a", "maptap", TODAY, 800),
    sub("b", "maptap", TODAY, 900),
    sub("c", "maptap", TODAY, 700),
    // Solo wins: pending games, no points
    sub("a", "krillion", TODAY, 500),
    sub("a", "noillirk", TODAY, 500),
    sub("a", "huedle", TODAY, 10),
    sub("a", "flagcognito", TODAY, 2000),
  ];

  it("place, points and games won equal calculateLeagueStandings for the day", () => {
    const engine = calculateLeagueStandings(resolveDatePeriod("custom", TODAY, TODAY, TODAY), subs, PLAYERS, TODAY).filter(
      (r) => r.gamesPlayed > 0,
    );
    const group = buildTodayCard(input(subs), { scope: "group" });
    expect(group.table.map((r) => [r.playerId, r.points, r.gamesWon])).toEqual(
      engine.map((r) => [r.player.id, r.totalPoints, r.firstPlaces]),
    );
    for (const row of engine) {
      const card = buildTodayCard(input(subs), { playerId: row.player.id });
      const tableRow = group.table.find((r) => r.playerId === row.player.id)!;
      expect(card.points).toBe(row.totalPoints);
      expect(card.gamesWon).toBe(row.firstPlaces);
      expect(card.place).toBe(tableRow.rank);
    }
  });

  it("pending solo wins neither count as wins nor appear as 1ST pills", () => {
    const card = buildTodayCard(input(subs), { playerId: "a" });
    expect(card.gamesWon).toBe(0);
    expect(card.byPlace.find((p) => p.place === 1)).toBeUndefined();
    expect(card.verdict?.join(" ")).not.toContain("1ST");
  });

  it("group card lists the winner of each counted game", () => {
    const group = buildTodayCard(input(subs), { scope: "group" });
    expect(group.gamesCounted).toBe(2);
    expect(group.winners.map((w) => [w.slug, w.name]).sort()).toEqual([["maptap", "Maya"], ["wordle", "Maya"]]);
    // 2 counted games: result modules ride along
    expect(group.winners.every((w) => !!w.module)).toBe(true);
    expect(group.isLive).toBe(false);
  });

  it("uses singular and plural units in the sentence", () => {
    const one = [sub("a", "wordle", TODAY, 3), sub("b", "wordle", TODAY, 4), sub("a", "maptap", TODAY, 800), sub("b", "maptap", TODAY, 700), sub("a", "krillion", TODAY, 5), sub("b", "krillion", TODAY, 1), sub("c", "huedle", TODAY, 9)];
    const lead = buildTodayCard(input(one), { playerId: "a" });
    expect(lead.sentence).toMatch(/^Leads Maya by \d+ points? with \d+ games? still open\.$/);
    const behind = buildTodayCard(input(one), { playerId: "b" });
    expect(behind.sentence).toMatch(/^\d+ points? behind Alex\.$/);
  });
});
