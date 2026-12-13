import { describe, it, expect } from "vitest";
import type { GameSlug, Player, Submission } from "../types";
import { resolveDatePeriod } from "../analytics/dates";
import { buildR2 } from "../analytics/r2";
import { buildStats, rulesFor, fixedMax } from "../analytics/r2/stats";
import type { R2Context } from "../analytics/r2/types";
import type { R2StatsBlock } from "../analytics/r2/stats-types";
import { packRows } from "../../r2/blocks/stats/layout";
import { tieNames } from "../analytics/r2/common";

const COLORS = ["#E6EB5E", "#FF8A3D", "#E3CDBE", "#6FA8DC"];
const NAMES = ["Chris", "Alex", "Maya", "Sam"];
const GAMES: GameSlug[] = ["wordle", "maptap", "connections", "flagle"];
const players: Player[] = NAMES.map((name, i) => ({ id: `p${i + 1}`, slug: name.toLowerCase(), name, color: COLORS[i], avatarInitials: name[0], joinedAt: "2026-09-01" }));

let seq = 0;
function sub(playerId: string, gameSlug: GameSlug, leagueDate: string, primaryValue: number, extra: Partial<Submission> = {}): Submission {
  return { id: `s${seq++}`, playerId, gameSlug, leagueDate, puzzleId: null, rawText: `raw${seq}`, primaryValue, secondaryValue: null, tertiaryValue: null, displayResult: String(primaryValue), failed: false, metadataJson: "{}", submittedAt: `${leagueDate}T09:00:00Z`, isLate: false, isCorrected: false, ...extra };
}

function ctxOf(submissions: Submission[], today: string, preset: "today" | "week" | "month" | "all" | "custom", start?: string, end?: string, scope: R2Context["scope"] = () => GAMES): R2Context {
  return { todayDate: today, players, submissions, period: resolveDatePeriod(preset, today, start, end, "2026-10-01"), scope, activeGames: scope(today), view: "stats" };
}
const stats = (c: R2Context) => buildStats(c);
const ids = (c: R2Context) => stats(c).blocks.map((b) => b.id);

/** A day where Chris beats Alex beats Maya at MapTap and Wordle (lower guesses is better), Sam skips. */
function day(date: string, win: "p1" | "p2" = "p1"): Submission[] {
  const order = win === "p1" ? ["p1", "p2", "p3"] : ["p2", "p1", "p3"];
  const out: Submission[] = [];
  order.forEach((p, i) => {
    out.push(sub(p, "maptap", date, 900 - i * 50));
    out.push(sub(p, "wordle", date, 3 + i, { displayResult: `${3 + i}/6` }));
    out.push(sub(p, "connections", date, i, { metadataJson: JSON.stringify({ mistakes: i }) }));
    out.push(sub(p, "flagle", date, 2 + i));
  });
  return out;
}

describe("r2 stats", () => {
  it("is built only for view=stats", () => {
    const c = ctxOf(day("2026-11-19"), "2026-11-19", "today");
    expect(buildR2({ ...c, view: undefined }).stats).toBeUndefined();
    expect(buildR2(c).stats?.period).toBe("today");
  });

  it("maps a custom range to the nearest preset by length", () => {
    expect(rulesFor("custom", "2026-11-19", "2026-11-19")).toBe("today");
    expect(rulesFor("custom", "2026-11-17", "2026-11-19")).toBe("week");
    expect(rulesFor("custom", "2026-11-13", "2026-11-19")).toBe("week");
    expect(rulesFor("custom", "2026-11-12", "2026-11-19")).toBe("month");
    const subs = [...day("2026-11-17"), ...day("2026-11-18"), ...day("2026-11-19", "p2")];
    expect(stats(ctxOf(subs, "2026-11-19", "custom", "2026-11-17", "2026-11-19")).period).toBe("week");
    expect(stats(ctxOf(subs, "2026-11-19", "custom", "2026-11-19", "2026-11-19")).period).toBe("today");
  });

  it("today: day leader with live wording, then final wording once the day is over", () => {
    const subs = day("2026-11-19");
    const live = stats(ctxOf(subs, "2026-11-19", "today"));
    const leader = live.blocks.find((b) => b.id === "day-leader");
    expect(leader?.id === "day-leader" && leader.data.leaders[0].name).toBe("Chris");
    expect(leader?.title).toMatch(/so far/);
    expect(live.subline).toMatch(/so far/);
    const past = stats(ctxOf(subs, "2026-11-20", "custom", "2026-11-19", "2026-11-19"));
    expect(past.live).toBe(false);
    expect(past.blocks.find((b) => b.id === "day-leader")?.title).toBe("Day winner");
    expect(past.blocks.some((b) => b.id === "still-to-play")).toBe(false);
  });

  it("states a tie at the top of the day", () => {
    const subs = [sub("p1", "maptap", "2026-11-19", 900), sub("p2", "maptap", "2026-11-19", 900)];
    const b = stats(ctxOf(subs, "2026-11-19", "today")).blocks.find((x) => x.id === "day-leader");
    expect(b?.sentence).toMatch(/Alex and Chris, joint leaders/);
    expect(b?.id === "day-leader" && b.data.leaders).toHaveLength(2);
    const pf = stats(ctxOf(subs, "2026-11-19", "today")).blocks.find((x) => x.id === "photo-finish");
    expect(pf?.id === "photo-finish" && pf.data.tied).toBe(true);
  });

  it("today: still to play lists who has not posted and the pending games", () => {
    const subs = [...day("2026-11-18"), sub("p1", "maptap", "2026-11-19", 900), sub("p2", "maptap", "2026-11-19", 800), sub("p3", "wordle", "2026-11-19", 3), sub("p4", "wordle", "2026-11-18", 3)];
    const b = stats(ctxOf(subs, "2026-11-19", "today")).blocks.find((x) => x.id === "still-to-play");
    expect(b?.id === "still-to-play" && b.data.waiting.map((w) => w.player.name)).toContain("Sam");
    expect(b?.id === "still-to-play" && b.data.open.length).toBeGreaterThan(0);
  });

  it("today: best result is measured against the fixed max (MapTap out of 1000) and flags an all-time best", () => {
    const prior = [800, 810, 820, 830, 840].map((v, i) => sub("p1", "maptap", `2026-11-1${i}`, v));
    const subs = [...prior, sub("p2", "maptap", "2026-11-19", 968), sub("p1", "maptap", "2026-11-19", 700)];
    const b = stats(ctxOf(subs, "2026-11-19", "today")).blocks.find((x) => x.id === "best-result");
    expect(b?.id === "best-result" && b.data.of).toBe("/ 1,000");
    expect(b?.id === "best-result" && b.data.record).toBe("alltime");
    expect(fixedMax("maptap")).toBe(1000);
    expect(fixedMax("paintswirl")).toBe(300);
    expect(fixedMax("geocrumble")).toBe(3000);
    expect(fixedMax("chainle")).toBeNull();
    expect(fixedMax("langle")).toBeNull();
    expect(fixedMax("wordle")).toBeNull();
  });

  it("today: clean sweeps pick flawless solves only", () => {
    const subs = [
      sub("p1", "connections", "2026-11-19", 0, { metadataJson: JSON.stringify({ mistakes: 0 }) }),
      sub("p2", "connections", "2026-11-19", 2, { metadataJson: JSON.stringify({ mistakes: 2 }) }),
      sub("p3", "wordle", "2026-11-19", 2),
      sub("p4", "wordle", "2026-11-19", 4),
    ];
    const b = stats(ctxOf(subs, "2026-11-19", "today")).blocks.find((x) => x.id === "clean-sweeps");
    expect(b?.id === "clean-sweeps" && b.data.items.map((i) => `${i.player.name}:${i.text}`).sort()).toEqual(["Chris:0 mistakes", "Maya:in 2"]);
  });

  it("week: the race needs two days; a Monday only shows the day-style blocks", () => {
    const monday = ctxOf(day("2026-11-16"), "2026-11-16", "week");
    expect(ids(monday)).not.toContain("race");
    expect(ids(monday)).not.toContain("lead-changes");
    const thu = [...day("2026-11-16"), ...day("2026-11-17"), ...day("2026-11-18", "p2"), ...day("2026-11-19", "p2"), ...day("2026-11-19")];
    const s = stats(ctxOf(thu, "2026-11-19", "week"));
    expect(s.period).toBe("week");
    expect(s.subline).toMatch(/Week 47 so far · Mon–Thu/);
    const race = s.blocks.find((b) => b.id === "race");
    expect(race?.id === "race" && race.data.rows.length).toBe(3);
    expect(race?.id === "race" && race.data.days.map((d) => d.dow)).toEqual(["MON", "TUE", "WED", "THU"]);
  });

  it("week: gap to the top only while the week is live; finished weeks say won", () => {
    const subs = [...day("2026-11-16"), ...day("2026-11-17"), ...day("2026-11-18"), ...day("2026-11-19")];
    expect(ids(ctxOf(subs, "2026-11-19", "week"))).toContain("gap-to-top");
    const done = stats(ctxOf(subs, "2026-11-25", "custom", "2026-11-16", "2026-11-19"));
    expect(done.blocks.map((b) => b.id)).not.toContain("gap-to-top");
    expect(done.blocks.find((b) => b.id === "race")?.sentence).toMatch(/led from the first day and won/);
  });

  it("week: counts lead changes between sole leaders", () => {
    const subs = [...day("2026-11-16"), ...day("2026-11-17", "p2"), ...day("2026-11-18", "p2"), ...day("2026-11-19", "p2")];
    const b = stats(ctxOf(subs, "2026-11-19", "week")).blocks.find((x) => x.id === "lead-changes");
    expect(b?.id === "lead-changes" && b.data.count).toBe(1);
    const strictly = [...day("2026-11-16"), ...day("2026-11-17"), ...day("2026-11-18", "p2"), ...day("2026-11-19", "p2"), ...day("2026-11-19", "p2")];
    const s = stats(ctxOf(strictly, "2026-11-19", "week")).blocks.find((x) => x.id === "lead-changes");
    expect(s?.id === "lead-changes" && s.data.changes[0].player.name).toBe("Alex");
  });

  it("week: MVP game, runs and most played", () => {
    const subs = [...day("2026-11-16"), ...day("2026-11-17"), ...day("2026-11-18"), ...day("2026-11-19")];
    const s = stats(ctxOf(subs, "2026-11-19", "week"));
    expect(s.blocks.find((b) => b.id === "mvp-game")?.id).toBe("mvp-game");
    const run = s.blocks.find((b) => b.id === "on-a-run");
    expect(run?.id === "on-a-run" && run.data.runs[0].days).toBe(4);
    const mp = s.blocks.find((b) => b.id === "most-played");
    expect(mp?.id === "most-played" && mp.data.games.length).toBe(4);
  });

  it("returns a low-data message (and the blocks that remain) when fewer than three blocks pass their gates", () => {
    const s = stats(ctxOf(day("2026-11-03"), "2026-11-03", "month"));
    expect(s.blocks.length).toBeLessThan(3);
    expect(s.lowData?.title).toMatch(/Month stats start once a week finishes/);
    const empty = stats(ctxOf([], "2026-11-03", "week"));
    expect(empty.blocks).toHaveLength(0);
    expect(empty.lowData).not.toBeNull();
  });

  it("month: weeks won after two finished weeks, form before that", () => {
    const wk1 = ["2026-11-02", "2026-11-03", "2026-11-04"].flatMap((d) => day(d));
    const wk2 = ["2026-11-09", "2026-11-10", "2026-11-11"].flatMap((d) => day(d, "p2"));
    const wk3 = ["2026-11-16", "2026-11-17"].flatMap((d) => day(d));
    const month = stats(ctxOf([...wk1, ...wk2, ...wk3], "2026-11-17", "month"));
    const ww = month.blocks.find((b) => b.id === "weeks-won");
    expect(ww?.id === "weeks-won" && ww.data.finished).toBe(2);
    expect(ww?.id === "weeks-won" && ww.data.wins.map((w) => w.player.name).sort()).toEqual(["Alex", "Chris"]);
    expect(ww?.sentence).toMatch(/one each of the two finished weeks/);
    expect(month.blocks.map((b) => b.id)).not.toContain("form");
    const young = stats(ctxOf(wk1, "2026-11-04", "month"));
    expect(young.blocks.map((b) => b.id)).toContain("form");
    expect(young.blocks.map((b) => b.id)).not.toContain("weeks-won");
  });

  it("month: rivalries need four shared days; most improved needs two weeks", () => {
    const three = ["2026-11-02", "2026-11-03", "2026-11-04"].flatMap((d) => day(d));
    expect(ids(ctxOf(three, "2026-11-04", "month"))).not.toContain("rivalry");
    const six = ["2026-11-02", "2026-11-03", "2026-11-04", "2026-11-05", "2026-11-06", "2026-11-07"].flatMap((d, i) => day(d, i % 2 ? "p2" : "p1"));
    const r = stats(ctxOf(six, "2026-11-07", "month")).blocks.find((b) => b.id === "rivalry");
    expect(r?.id === "rivalry" && `${r.data.pairs[0].aWins}-${r.data.pairs[0].bWins}`).toBe("3-3");
    expect(r?.sentence).toMatch(/dead level/);
    expect(ids(ctxOf(six, "2026-11-07", "month"))).not.toContain("most-improved");
  });

  it("all time: trophy cabinet and records need history; records ignore the custom game", () => {
    const weeks = ["2026-10-05", "2026-10-12", "2026-10-19"].flatMap((m, w) => [m, m.replace(/\d\d$/, (x) => String(Number(x) + 1))].flatMap((d) => day(d, w === 1 ? "p2" : "p1")));
    const subs = [...weeks, sub("p1", "custom" as GameSlug, "2026-10-20", 99999), sub("p2", "custom" as GameSlug, "2026-10-21", 1), sub("p3", "custom" as GameSlug, "2026-10-22", 5)];
    const s = stats(ctxOf(subs, "2026-11-19", "all"));
    const t = s.blocks.find((b) => b.id === "trophy-cabinet");
    expect(t?.id === "trophy-cabinet" && t.data.rows[0].player.name).toBe("Chris");
    expect(t?.id === "trophy-cabinet" && t.data.rows[0].wins).toBe(2);
    const rec = s.blocks.find((b) => b.id === "records-wall");
    expect(rec?.id === "records-wall" && rec.data.items.map((i) => i.game.slug)).not.toContain("custom");
    expect(ids(ctxOf(day("2026-11-19"), "2026-11-19", "all"))).not.toContain("trophy-cabinet");
  });

  it("ignores games disabled from a date (scope) in every block", () => {
    const subs = [...day("2026-11-18"), ...day("2026-11-19")];
    const noMap = (date: string) => GAMES.filter((g) => g !== "maptap" || date < "2026-11-19");
    const s = stats(ctxOf(subs, "2026-11-19", "today", undefined, undefined, noMap));
    const json = JSON.stringify(s.blocks);
    expect(json).not.toContain('"slug":"maptap"');
    const all = stats(ctxOf(subs, "2026-11-19", "all", undefined, undefined, () => GAMES.filter((g) => g !== "maptap")));
    expect(JSON.stringify(all.blocks)).not.toContain('"slug":"maptap"');
  });

  const p4day = (date: string, win: "p1" | "p2" = "p1") => [...day(date, win), sub("p4", "wordle", date, 6), sub("p4", "maptap", date, 400), sub("p4", "connections", date, 3, { metadataJson: JSON.stringify({ mistakes: 3 }) }), sub("p4", "flagle", date, 6)];

  it("names every joint holder (two at most, then a count) instead of the first by name", () => {
    expect(tieNames(["A", "B"])).toEqual({ text: "A and B", plural: true });
    expect(tieNames(["A", "B", "C", "D", "E"]).text).toBe("Five players");
    const subs = ["02", "03"].flatMap((d) => day(`2026-11-${d}`)).concat(["04", "05"].flatMap((d) => day(`2026-11-${d}`, "p2")));
    const s = stats(ctxOf(subs, "2026-11-05", "month"));
    const best = s.blocks.find((b) => b.id === "game-of-month");
    expect(best?.sentence).toMatch(/Alex and Chris have each (taken|won)/);
    const strong = s.blocks.find((b) => b.id === "strongest");
    expect(strong?.sentence).toMatch(/Alex and Chris have each won/);
    expect(strong?.id === "strongest" && strong.data.players).toHaveLength(2);
  });

  it("all time: joint attendance is shared, and a shared record is dropped or lists its holders", () => {
    const days = ["02", "03", "04", "05", "06", "07"].flatMap((d) => day(`2026-11-${d}`));
    const extra = [sub("p2", "connections", "2026-11-08", 0), sub("p3", "connections", "2026-11-08", 0), sub("p4", "connections", "2026-11-08", 0), sub("p2", "flagle", "2026-11-08", 2)];
    const s = stats(ctxOf([...days, ...extra], "2026-11-19", "all"));
    const att = s.blocks.find((b) => b.id === "attendance");
    expect(att?.sentence).toBe("Alex and Maya have each played all 7 days.");
    const rec = s.blocks.find((b) => b.id === "records-wall");
    const items = rec?.id === "records-wall" ? rec.data.items : [];
    // four players hold the best Connections mark: nobody's record
    expect(items.map((i) => i.game.slug)).not.toContain("connections");
    const flagle = items.find((i) => i.game.slug === "flagle");
    expect(flagle?.holders.map((h) => h.name)).toEqual(["Chris", "Alex"]);
  });

  it("marks places shared on a day (Form), and keeps ties out of nobody's favour", () => {
    const subs = [...["02", "03", "04"].flatMap((d) => day(`2026-11-${d}`)), sub("p1", "maptap", "2026-11-05", 900), sub("p2", "maptap", "2026-11-05", 900)];
    const s = stats(ctxOf(subs, "2026-11-05", "month"));
    const form = s.blocks.find((b) => b.id === "form");
    expect(form?.id === "form" && form.data.rows.some((r) => r.tied.some(Boolean))).toBe(true);
    expect(form?.id === "form" && form.data.rows.find((r) => r.player.name === "Maya")?.tied.every((t) => !t)).toBe(true);
  });

  it("today: an empty room has no still-to-play block and gets the low-data band", () => {
    for (const subs of [[], day("2026-10-01")]) {
      const s = stats(ctxOf(subs, "2026-11-19", "today"));
      expect(s.blocks.map((b) => b.id)).not.toContain("still-to-play");
      expect(s.lowData).not.toBeNull();
      expect(s.subline).not.toMatch(/of 0/);
    }
  });

  it("today: nobody posted yet reads as names to wait for, not 'everyone has posted'", () => {
    const s = stats(ctxOf(p4day("2026-11-18"), "2026-11-19", "today"));
    const b = s.blocks.find((x) => x.id === "still-to-play");
    expect(b?.sentence).toMatch(/^Alex, Chris and 2 others haven't posted\./);
    expect(b?.sentence).not.toMatch(/Everyone has posted/);
    expect(s.lowData).not.toBeNull();
    const some = stats(ctxOf([...day("2026-11-18"), sub("p1", "maptap", "2026-11-19", 900), sub("p2", "maptap", "2026-11-19", 800), sub("p2", "wordle", "2026-11-19", 3), sub("p1", "wordle", "2026-11-19", 4)], "2026-11-19", "today"));
    expect(some.blocks.find((x) => x.id === "still-to-play")?.sentence).toMatch(/Maya has posted 0|Maya hasn't posted\./);
  });

  it("today: only games the room plays count in 'N of M games'", () => {
    const subs = [sub("p1", "maptap", "2026-11-19", 900), sub("p2", "maptap", "2026-11-19", 800), sub("p3", "maptap", "2026-11-19", 700), sub("p1", "wordle", "2026-11-19", 3)];
    const s = stats(ctxOf(subs, "2026-11-19", "today"));
    expect(s.subline).toMatch(/of 2 games counted/);
    const open = s.blocks.find((b) => b.id === "still-to-play");
    expect(open?.id === "still-to-play" && open.data.open.map((o) => o.slug)).toEqual(["wordle"]);
  });

  it("closest game prefers a real near miss over a tie in a guess game", () => {
    const subs = [sub("p1", "flagle", "2026-11-19", 2), sub("p2", "flagle", "2026-11-19", 2), sub("p1", "maptap", "2026-11-19", 900), sub("p2", "maptap", "2026-11-19", 890)];
    const pf = stats(ctxOf(subs, "2026-11-19", "today")).blocks.find((b) => b.id === "photo-finish");
    expect(pf?.id === "photo-finish" && pf.data.game.slug).toBe("maptap");
    expect(pf?.id === "photo-finish" && pf.data.tied).toBe(false);
  });

  it("week: a two-player room gets no race, lead changes or best day", () => {
    const two = ["16", "17", "18", "19"].flatMap((d) => day(`2026-11-${d}`).filter((x) => x.playerId !== "p3"));
    const got = ids(ctxOf(two, "2026-11-19", "week"));
    for (const id of ["race", "lead-changes", "best-day"]) expect(got).not.toContain(id);
  });

  it("week wording follows the range: custom ranges say range, a full Mon-Sun custom range reads as the week", () => {
    const subs = ["16", "17", "18", "19"].flatMap((d) => day(`2026-11-${d}`));
    const range = stats(ctxOf(subs, "2026-11-19", "custom", "2026-11-17", "2026-11-19"));
    const mvp = range.blocks.find((b) => b.id === "mvp-game");
    expect(mvp?.title).toMatch(/of the range\./);
    const full = stats(ctxOf(subs, "2026-11-25", "custom", "2026-11-16", "2026-11-22"));
    expect(full.subline).toMatch(/^Week 47 · Mon–Sun/);
    expect(full.sublineShort).toBe("Week 47 · Mon–Sun");
  });

  it("month: a week that is mostly last month is not counted, and most improved still appears", () => {
    // 1 Nov 2026 is a Sunday: the week of 26 Oct holds six October days
    const dates = ["26", "27", "28", "29", "30"].map((d) => `2026-10-${d}`).concat(["01", "02", "03", "04", "05", "06", "09", "10", "11", "12", "13", "16", "17", "18", "19"].map((d) => `2026-11-${d}`));
    const subs = dates.flatMap((d) => day(d, d <= "2026-11-06" ? "p1" : "p2"));
    const s = stats(ctxOf(subs, "2026-11-19", "month"));
    const ww = s.blocks.find((b) => b.id === "weeks-won");
    expect(ww?.id === "weeks-won" && ww.data.weeks.map((w) => w.number)).not.toContain(44);
    expect(ww?.id === "weeks-won" && ww.data.finished).toBe(2);
    const imp = s.blocks.find((b) => b.id === "most-improved");
    expect(imp?.id === "most-improved" && imp.data.players[0].name).toBe("Alex");
  });

  it("month: most consistent needs four players", () => {
    const dates = ["02", "03", "04", "05", "06", "07", "08", "09"].map((d) => `2026-11-${d}`);
    expect(ids(ctxOf(dates.flatMap((d) => day(d)), "2026-11-09", "month"))).not.toContain("most-consistent");
    const four = stats(ctxOf(dates.flatMap((d) => p4day(d)), "2026-11-09", "month")).blocks.find((b) => b.id === "most-consistent");
    expect(four?.id === "most-consistent" && four.data.rows[0].player.name).toBe("Chris");
  });

  it("all time: fewer than two finished weeks gets the low-data band even when blocks pass", () => {
    const subs = ["09", "10", "11", "12", "13"].flatMap((d) => day(`2026-11-${d}`));
    const s = stats(ctxOf(subs, "2026-11-14", "all"));
    expect(s.blocks.map((b) => b.id)).not.toContain("trophy-cabinet");
    expect(s.lowData?.title).toMatch(/two weeks have finished/);
  });

  it("gap to the top shows the points and drops chasers that cannot catch up", () => {
    const subs = ["16", "17", "18", "19"].flatMap((d) => day(`2026-11-${d}`));
    const live = stats(ctxOf(subs, "2026-11-19", "week")).blocks.find((b) => b.id === "gap-to-top");
    expect(live?.id === "gap-to-top" && live.data.chasers.length).toBeGreaterThan(0);
    for (const c of live?.id === "gap-to-top" ? live.data.chasers : []) expect(c.text).toMatch(/level on points|pts behind · about \d+ game wins?/);
    // Sunday: three days of catching up do not exist any more
    const sun = ["16", "17", "18", "19", "20", "21", "22"].flatMap((d) => day(`2026-11-${d}`));
    const end = stats(ctxOf(sun, "2026-11-22", "week")).blocks.find((b) => b.id === "gap-to-top");
    expect(end).toBeUndefined();
  });

  it("packRows never leaves a block alone on a full-width row", () => {
    const mk = (id: string, size: R2StatsBlock["size"]) => ({ id, size, title: id, sentence: "", color: null, data: {} }) as unknown as R2StatsBlock;
    const rows = packRows([mk("a", "large"), mk("b", "tall"), mk("c", "wide"), mk("d", "band"), mk("e", "small"), mk("f", "small"), mk("g", "small")]);
    expect(rows.map((r) => r.blocks.map((b) => b.id).join("+"))).toEqual(["a+b", "c+e", "d", "f+g"]);
    const lone = packRows([mk("a", "large"), mk("b", "tall"), mk("c", "small")]);
    expect(lone[1].blocks).toHaveLength(1);
    expect(lone[1].cols).toBe("1fr 1fr");
  });

  it("keeps the payload small", () => {
    const subs = ["16", "17", "18", "19"].flatMap((d) => day(`2026-11-${d}`));
    expect(JSON.stringify(stats(ctxOf(subs, "2026-11-19", "week"))).length).toBeLessThan(12000);
  });
});
