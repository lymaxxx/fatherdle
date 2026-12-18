import { describe, it, expect } from "vitest";
import { parseWhatsAppChat } from "../chat-import";
import { parseSingleGameText } from "../parsers";
import { repairSwappedGeoguessrDates } from "../db/repairs";
import type { LeagueData, Submission } from "../types";

const share = (date: string) => `GeoGuessr Daily · ${date} · 19,411 🥈
🟪🟪🟪🟪🟪⬛⬛⬛⬛⬛
2,714 pts · 566 miles · 🚶 55 steps
www.geoguessr.com/dc/nxjqrf66`;

describe("GeoGuessr dates in either order", () => {
  it("keeps both readings of an ambiguous date", () => {
    const r = parseSingleGameText(share("12/03/2026"));
    expect(r?.extractedDate).toBe("2026-03-12");
    expect((r?.metadata as { altDate?: string }).altDate).toBe("2026-12-03");
  });

  it("chat import picks the reading close to the send date, else the send date", () => {
    const chat = `[03/12/2026, 09:00:00] Sam: ${share("12/03/2026")}
[05/12/2026, 09:00:00] Sam: ${share("01/01/2026")}`;
    const { results } = parseWhatsAppChat(chat, "DMY");
    expect(results.map((r) => r.date)).toEqual(["2026-12-03", "2026-12-05"]);
  });
});

describe("repairSwappedGeoguessrDates", () => {
  const sub = (id: string, game: string, date: string, player = "p1"): Submission =>
    ({ id, playerId: player, gameSlug: game, leagueDate: date, submittedAt: `${date}T12:00:00.000Z` } as unknown as Submission);

  it("moves early GeoGuessr results to the month/day date and drops clashes", () => {
    const data = {
      players: [],
      submissions: [
        sub("a", "wordle", "2026-10-28"),
        sub("b", "geoguessr", "2026-03-12"), // really 3 Dec
        sub("c", "geoguessr", "2026-04-12"), // really 4 Dec, but one already exists that day
        sub("d", "geoguessr", "2026-12-04"),
        sub("e", "geoguessr", "2026-11-20"), // fine
      ],
    } as unknown as LeagueData;
    expect(repairSwappedGeoguessrDates(data, "2026-12-15")).toBe(2);
    const byId = Object.fromEntries(data.submissions.map((s) => [s.id, s.leagueDate]));
    expect(byId).toEqual({ a: "2026-10-28", b: "2026-12-03", d: "2026-12-04", e: "2026-11-20" });
    expect(data.submissions.find((s) => s.id === "b")?.submittedAt).toBe("2026-12-03T12:00:00.000Z");
  });

  it("leaves dates whose swap would be in the future", () => {
    const data = { players: [], submissions: [sub("a", "wordle", "2026-10-28"), sub("b", "geoguessr", "2026-05-12")] } as unknown as LeagueData;
    expect(repairSwappedGeoguessrDates(data, "2026-12-01")).toBe(0);
  });
});

import { normaliseTime, sentAtIso } from "../chat-import";

describe("chat message times", () => {
  it("normalises export time formats", () => {
    expect(normaliseTime("12:52:58")).toBe("12:52:58");
    expect(normaliseTime("9:05 PM")).toBe("21:05:00");
    expect(normaliseTime("12:10 a.m.")).toBe("00:10:00");
    expect(normaliseTime("21.05")).toBe("21:05:00");
  });

  it("reads the chat clock as UK time", () => {
    expect(sentAtIso("2026-12-03", "21:05")).toBe("2026-12-03T21:05:00.000Z"); // GMT
    expect(sentAtIso("2026-07-03", "21:05")).toBe("2026-07-03T20:05:00.000Z"); // BST
  });

  it("chat results carry the send time", () => {
    const { results } = parseWhatsAppChat(`[03/12/2026, 21:05:10] Sam: ${share("03/12/2026")}`, "DMY");
    expect(results[0].sentAt).toBe("2026-12-03T21:05:10.000Z");
  });
});

import { repairSwappedImportDates } from "../db/repairs";

describe("repairSwappedImportDates", () => {
  const sub = (id: string, date: string, opts: { time?: string; game?: string; player?: string } = {}): Submission =>
    ({
      id,
      playerId: opts.player ?? "p1",
      gameSlug: opts.game ?? "wordle",
      leagueDate: date,
      submittedAt: `${date}${opts.time ?? "T12:00:00.000Z"}`,
    } as unknown as Submission);

  it("swaps only imported results stored outside the league's life", () => {
    const data = {
      players: [],
      submissions: [
        sub("a", "2026-05-11"), // imported, really 5 Nov
        sub("b", "2026-11-05", { player: "p2" }), // imported, read correctly
        sub("c", "2026-12-11"), // imported, in range: left alone
        sub("d", "2026-03-12", { time: "T08:14:22.512Z" }), // pasted: never touched
        sub("e", "2026-05-12", { game: "maptap" }), // would be 5 Dec, but one is already there
        sub("f", "2026-12-05", { game: "maptap" }),
        sub("g", "2026-01-09"), // swap is 1 Sep, before the league: left alone
      ],
    } as unknown as LeagueData;
    expect(repairSwappedImportDates(data, "2026-10-15", "2026-12-18")).toBe(2);
    const byId = Object.fromEntries(data.submissions.map((s) => [s.id, s.leagueDate]));
    expect(byId).toEqual({ a: "2026-11-05", b: "2026-11-05", c: "2026-12-11", d: "2026-03-12", f: "2026-12-05", g: "2026-01-09" });
  });
});

describe("WhatsApp date order", () => {
  it("reads an ambiguous chat as month/day and a provably UK one as day/month", () => {
    expect(parseWhatsAppChat("[11/05/26, 9:05:00 PM] Sam: hi").dateOrder).toBe("MDY");
    expect(parseWhatsAppChat("[11/05/26, 9:05:00 PM] Sam: hi\n[16/11/26, 9:05:00 PM] Sam: hi").dateOrder).toBe("DMY");
  });
});

import { repairLastYearMaptap } from "../db/repairs";

describe("repairLastYearMaptap", () => {
  const sub = (id: string, date: string, time = "T12:00:00.000Z"): Submission =>
    ({ id, playerId: "p1", gameSlug: "maptap", leagueDate: date, submittedAt: `${date}${time}` } as unknown as Submission);

  it("moves imported results from last December to this one", () => {
    const data = {
      players: [],
      submissions: [sub("a", "2025-12-05"), sub("b", "2025-12-30"), sub("c", "2025-12-06", "T09:10:11.123Z"), sub("d", "2025-11-03")],
    } as unknown as LeagueData;
    expect(repairLastYearMaptap(data, "2026-10-15", "2026-12-18")).toBe(2);
    const byId = Object.fromEntries(data.submissions.map((s) => [s.id, s.leagueDate]));
    // b would be 30 Dec 2026, after today; c was pasted, not imported
    expect(byId).toEqual({ a: "2026-12-05", b: "2025-12-30", c: "2025-12-06", d: "2026-11-03" });
  });
});
