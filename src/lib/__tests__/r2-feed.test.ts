import { describe, it, expect } from "vitest";
import type { GameSlug, Player, Submission } from "../types";
import { resolveDatePeriod } from "../analytics/dates";
import { buildR2 } from "../analytics/r2";
import { buildFeed, scoreFor } from "../analytics/r2/feed";
import { panelColorOf } from "../analytics/r2/colors";
import { parseSingleGameText } from "../parsers";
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
    // Only your own results carry the cross-room id
    expect(alex.syncId).toBeUndefined();
    expect(results[0].syncId).toMatch(/^[0-9a-f]{64}$/);
    expect(results[1].syncId).toBeUndefined();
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

  it("gives every day from the oldest result to today a rail entry, empty ones with count 0", () => {
    const gap = [sub("p2", "maptap", "2026-11-20", 900, "09:00"), sub("p1", "maptap", T, 700, "08:00")];
    const f = buildFeed(ctxOf(gap, T, {}));
    expect(f.days.map((d) => d.date)).toEqual(["2026-11-26", "2026-11-25", "2026-11-24", "2026-11-23", "2026-11-22", "2026-11-21", "2026-11-20"]);
    expect(f.days.map((d) => d.count)).toEqual([1, 0, 0, 0, 0, 0, 1]);
    expect(f.days[2].leader).toBeNull();
    expect(f.days[2].tied).toBeUndefined();
  });

  it("marks a day with level leaders as tied", () => {
    const tie = [sub("p1", "maptap", T, 800, "08:00"), sub("p2", "maptap", T, 800, "09:00")];
    const f = buildFeed(ctxOf(tie, T, {}));
    expect(f.days[0].tied?.map((p) => p.name).sort()).toEqual(["Alex", "Chris"]);
  });

  it("keeps the panel colours in a shared module", () => {
    expect(panelColorOf("wordle")).toBe("#E6EB5E");
    expect(panelColorOf("unknown-game")).toBe("#E3CDBE");
  });

  const moduleOf = (s: Submission) => {
    const f = buildFeed(ctxOf([s], T, {}));
    return (f.items.find((i): i is R2FeedResult => i.kind === "result") as R2FeedResult).module.data;
  };

  it("keeps every Connections guess row, mixed colours included", () => {
    const raw = "Connections\nPuzzle #1248\n🟩🟩🟩🟩\n🟪🟨🟨🟨\n🟨🟨🟨🟨\n🟪🟪🟦🟪\n🟪🟪🟦🟦\n🟪🟪🟦🟦";
    const d = moduleOf(sub("p1", "connections", T, 2, "08:00", { rawText: raw, failed: true, metadataJson: '{"mistakes":4}' }));
    expect(d.kind).toBe("connections");
    if (d.kind !== "connections") return;
    expect(d.rows).toHaveLength(6);
    expect(d.rows?.[1]).toEqual(["purple", "yellow", "yellow", "yellow"]);
    expect(d.solveOrder).toEqual(["green", "yellow"]);
  });

  it("estimates GeoGuessr rounds from the bars when the share has no per-round points", () => {
    const raw = "GeoGuessr Daily · 17/11/2026 · 18,624 🥈\n🟪🟪🟪🟪🟪🟪🟪🟪🟪⬛\n🟪🟪🟪🟪🟪🟪🟪🟪🟪⬛\n🟪🟪🟪🟪🟪🟪🟪🟪⬛⬛\n⬛⬛⬛⬛⬛⬛⬛⬛⬛⬛\n🟨🟨🟨🟨🟨🟨🟨🟨🟨🟨 🎯\n──────────\nNow it's your turn! 👇";
    const d = moduleOf(sub("p1", "geoguessr", T, 18624, "08:00", { rawText: raw, metadataJson: '{"rounds":[]}' }));
    expect(d.kind).toBe("rounds");
    if (d.kind !== "rounds") return;
    expect(d.rounds).toEqual([]);
    expect(d.estimatedRounds).toEqual([4500, 4500, 4000, 0, 5000]);
    // exact rounds win when the result has them
    const exact = moduleOf(sub("p2", "geoguessr", T, 100, "09:00", { rawText: raw, metadataJson: '{"rounds":[{"points":4441}]}' }));
    expect(exact.kind === "rounds" && exact.estimatedRounds).toBeFalsy();
  });

  it("reads Whenography rounds from the parsed share and from the raw text", () => {
    const text = `Whenography
Nov 23, 2026
Score: 2317 / 5000
🟧 19 yrs off · 🟩 spot on · ⬜ 38 yrs off · 🟧 17 yrs off · 🟨 12 yrs off

Can you beat 2,317?
https://guessdash.com/whenography?c=ui0cxt`;
    const parsed = parseSingleGameText(text)!;
    const base = { rawText: text, primaryValue: parsed.primaryValue, displayResult: parsed.displayResult };
    const withMeta = moduleOf(sub("p1", "whenography", T, 2317, "08:00", { ...base, metadataJson: JSON.stringify(parsed.metadata) }));
    expect(withMeta.kind === "yearsOff" && withMeta.yearsOff).toEqual([19, 0, 38, 17, 12]);
    const legacy = moduleOf(sub("p2", "whenography", T, 2317, "09:00", { ...base, metadataJson: "{}" }));
    expect(legacy.kind === "yearsOff" && legacy.yearsOff).toEqual([]);
    expect(legacy.kind === "yearsOff" && legacy.rawYearsOff).toEqual([19, 0, 38, 17, 12]);
  });

  it("keeps not-found Flagcognito flags, the Poople grid and the Catfishing order", () => {
    const flag = moduleOf(
      sub("p1", "flagcognito", T, 1693, "08:00", {
        rawText: "Flagcognito · Nov 16, 2026\n🇩🇿 Algeria: not found, 779 km off\n🇴🇲 Oman: 3 taps\n🇸🇮 Slovenia: 4 taps\n1,693 / 3,000",
        metadataJson: '{"flags":[{"taps":3},{"taps":4}],"outOf":3000}',
      })
    );
    expect(flag.kind === "flagcognito" && flag.flags).toEqual([{ taps: null }, { taps: 3 }, { taps: 4 }]);
    const poople = moduleOf(sub("p2", "poople", T, 5, "09:00", { rawText: "Poople #464 5/5\n⬜⬜⬜⬜\n⬜🟫⬜⬜\n⬜🟫🟫⬜\n🟫🟫🟫🟫\n\nhttps://poople.io/" }));
    expect(poople.kind === "poople" && poople.grid).toEqual(["xxxx", "xgxx", "xggx", "gggg"]);
    const cat = moduleOf(sub("p3", "catfishing", T, 7, "10:00", { metadataJson: '{"maxScore":10,"questionResults":[0,1,0,1,1,0,0,0,0,0]}' }));
    expect(cat.kind === "catfishing" && cat.results?.slice(0, 5)).toEqual([true, false, true, false, false]);
  });

  it("compares open-ended games with the day's best", () => {
    const k = (id: string, v: number, at: string) => sub(id, "krillion", T, v, at, { displayResult: String(v) });
    const wide = (subs: Submission[]): R2Context => ({ ...ctxOf(subs, T, {}), scope: () => ["krillion", "huedle"] });
    const f = buildFeed(wide([k("p1", 400, "08:00"), k("p2", 200, "09:00")]));
    const bars = f.items.filter((i): i is R2FeedResult => i.kind === "result").map((r) => [r.player.name, r.bar]);
    expect(bars).toEqual([
      ["Alex", { fill: 0.5, label: "vs today's best 400" }],
      ["Chris", { fill: 1, label: "Today's best" }],
    ]);
    // lower is better for Huedle
    const h = (id: string, v: number, at: string) => sub(id, "huedle", T, v, at, { displayResult: `${v} moves` });
    const hf = buildFeed(wide([h("p1", 10, "08:00"), h("p2", 20, "09:00")]));
    const alex = hf.items.find((i): i is R2FeedResult => i.kind === "result" && i.player.name === "Alex")!;
    expect(alex.bar).toEqual({ fill: 0.5, label: "vs today's best 10 moves" });
  });
});
