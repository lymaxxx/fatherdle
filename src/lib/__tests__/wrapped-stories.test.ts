import { describe, it, expect } from "vitest";
import type { GameSlug, Player, Submission } from "../types";
import { resolveDatePeriod, listDatesInRange } from "../analytics/dates";
import { buildWrapped } from "../analytics/wrapped";
import type { R2Context } from "../analytics/r2/types";
import { approxMeasurers } from "../share/cards";
import { aw, tieLines, plural, ellipsize, fitAnton, headerNameWidth, heroGame, heroName, NAME_BOX, COLW, type StoryEnv } from "../share/stories/kit";
import { assignThemes, groupDeck, personalDeck, STORY_H, STORY_W, type StoryId } from "../share/stories";

const env = (name: string, extra: Partial<StoryEnv> = {}): StoryEnv => ({ m: approxMeasurers, name, you: true, mode: "view", index: 0, count: 10, ...extra });

const NAMES = ["Maya", "Alex", "Sam", "Jo"];
const COLORS = ["#E6EB5E", "#FF8A3D", "#B79CF5", "#6FA8DC"];
const players: Player[] = NAMES.map((name, i) => ({ id: `p${i + 1}`, slug: name.toLowerCase(), name, color: COLORS[i], avatarInitials: name[0], joinedAt: "2026-10-01" }));
const ACTIVE: GameSlug[] = ["wordle", "maptap", "connections", "krillion"];
const TODAY = "2026-12-20";
let seq = 0;
function sub(playerId: string, gameSlug: GameSlug, d: string, v: number, extra: Partial<Submission> = {}): Submission {
  return { id: `s${seq++}`, playerId, gameSlug, leagueDate: d, puzzleId: null, rawText: `raw ${seq}`, primaryValue: v, secondaryValue: null, tertiaryValue: null, displayResult: String(v), failed: false, metadataJson: "{}", submittedAt: `${d}T20:00:00.000Z`, isLate: false, isCorrected: false, ...extra };
}
function subs(): Submission[] {
  const out: Submission[] = [];
  for (const d of listDatesInRange("2026-11-01", "2026-12-18"))
    players.forEach((p, i) => {
      out.push(sub(p.id, "maptap", d, 900 - i * 40 - (Number(d.slice(8)) % 3)));
      out.push(sub(p.id, "wordle", d, 3 + (i % 3) + (Number(d.slice(8)) % 2)));
    });
  return out;
}
const ctx = (s: Submission[], id: string, ps = players): R2Context => ({ todayDate: TODAY, players: ps, submissions: s, period: resolveDatePeriod("week", TODAY), scope: () => ACTIVE, activeGames: ACTIVE, meId: id, playerId: id, view: "wrapped", room: { name: "The Dads", code: "X" } });

describe("wrapped story fit rules", () => {
  it("ellipsizes a long player name inside the 480px header box", () => {
    const e = env("Christopher-Alexander Montgomery");
    expect(headerNameWidth(e)).toBeLessThanOrEqual(NAME_BOX);
    expect(ellipsize(e, "CHRISTOPHER-ALEXANDER MONTGOMERY", NAME_BOX, 34, 4.5).endsWith("…")).toBe(true);
  });

  it("breaks a long hero name at the hyphen into two lines inside 960px", () => {
    const h = heroName(env("x"), "Christopher-Alexander", COLW, 309);
    expect(h.lines).toEqual(["CHRISTOPHER-", "ALEXANDER"]);
    for (const l of h.lines) expect(aw(env("x"), l, h.size)).toBeLessThanOrEqual(COLW);
    const short = heroName(env("x"), "Maya", COLW, 309);
    expect(short.lines).toEqual(["MAYA"]);
    expect(short.size).toBe(309);
  });

  it("never exceeds two lines for a spaced name and shrinks when needed", () => {
    const h = heroName(env("x"), "Bartholomew Featherstonehaugh", COLW, 309);
    expect(h.lines.length).toBeLessThanOrEqual(2);
    for (const l of h.lines) expect(aw(env("x"), l, h.size)).toBeLessThanOrEqual(COLW);
  });

  it("fits a four-digit number in its box", () => {
    const e = env("x");
    for (const n of ["1,234", "9,999", "12,345"]) expect(aw(e, n, fitAnton(e, n, 520, 216))).toBeLessThanOrEqual(520);
  });

  it("folds long ties into at most three hero lines and keeps plurals in caps", () => {
    const e = env("x");
    const t = tieLines(e, ["Connections", "Flagle", "Krillion", "Maptap", "Wordle"], COLW, 306);
    expect(t.lines).toEqual(["CONNECTIONS &", "FLAGLE &", "+3 MORE"]);
    for (const l of t.lines) expect(aw(e, l, t.size)).toBeLessThanOrEqual(COLW);
    expect(plural(5, "DAY")).toBe("DAYS");
    expect(plural(1, "DAY")).toBe("DAY");
  });

  it("gives WORDISHINGRILLIONTAPDLE three hyphenated lines that fit", () => {
    const e = env("x");
    const h = heroGame(e, "Wordishingrilliontapdle", COLW, 288);
    expect(h.lines).toEqual(["WORDISHING-", "RILLION-", "TAPDLE"]);
    for (const l of h.lines) expect(aw(e, l, h.size)).toBeLessThanOrEqual(COLW);
    expect(heroGame(e, "Wordle", COLW, 288).lines).toEqual(["WORDLE"]);
  });
});

describe("wrapped decks", () => {
  const model = buildWrapped(ctx(subs(), "p1"))!;
  const bgs = (ids: StoryId[]) => assignThemes(ids);

  it("never puts the same colour on neighbouring stories, for any gated deck", () => {
    const decks: StoryId[][] = [model.personal.deck, model.group.deck];
    const all: StoryId[] = ["p01", "p02", "p03", "p04a", "p04b", "p05", "p06", "p07", "p08", "p09", "p10", "p11", "p12", "p13", "p14", "p15", "p16", "p17", "p18"];
    decks.push(all, ["p01", "p02", "p09", "p18"], ["p01", "p02", "p18"]);
    // Every ordered pair of adjacent stories, including gated-out neighbours.
    for (const a of all) for (const b of all) if (a !== b) decks.push([a, b]);
    for (const deck of decks) {
      const c = bgs(deck).map((x) => x.toLowerCase());
      for (let i = 1; i < c.length; i++) expect(c[i], deck.join(",")).not.toBe(c[i - 1]);
    }
    const g: StoryId[] = ["g01", "g02", "g03", "g04", "g05", "g06", "g07", "g08", "g09"];
    for (const a of g) for (const b of g) if (a !== b) { const c = bgs([a, b]); expect(c[0].toLowerCase()).not.toBe(c[1].toLowerCase()); }
  });

  it("renders every story with finite, in-canvas ops in view and export modes", () => {
    const e = env(model.personal.player.name, { count: 30 });
    for (const deck of [personalDeck(model), groupDeck(model)]) {
      expect(deck.length).toBeGreaterThan(0);
      for (const [i, s] of deck.entries()) {
        for (const mode of ["view", "export"] as const) {
          const ops = s.ops({ ...e, mode, index: i });
          expect(ops.length).toBeGreaterThan(3);
          for (const op of ops) {
            if (op.t === "text") {
              expect(Number.isFinite(op.x) && Number.isFinite(op.top) && Number.isFinite(op.size), `${s.id} ${op.text}`).toBe(true);
              expect(op.top, `${s.id} ${op.text}`).toBeGreaterThan(-200);
              expect(op.top, `${s.id} ${op.text}`).toBeLessThan(STORY_H);
              if (!op.rot && !op.align && op.font === "anton") expect(op.x + approxMeasurers.anton(op.text, op.size), `${s.id} "${op.text}"`).toBeLessThanOrEqual(STORY_W + 1);
            }
          }
        }
      }
    }
  });

  it("export mode adds the footer and progress bar, view mode does not", () => {
    const s = personalDeck(model)[0];
    const texts = (mode: "view" | "export") => s.ops({ ...env("Maya", { mode }) }).filter((o) => o.t === "text").map((o) => (o.t === "text" ? o.text : ""));
    expect(texts("export")).toContain("PUZZLEAGUE WRAPPED '26 · MAYA");
    expect(texts("view")).not.toContain("PUZZLEAGUE WRAPPED '26 · MAYA");
    expect(texts("view")).toContain("PUZZLEAGUE WRAPPED '26");
  });

  it("renders the mini deck for a late joiner with few results", () => {
    const few = subs().filter((s) => s.playerId !== "p4" || s.leagueDate >= "2026-12-18");
    const m = buildWrapped(ctx(few, "p4"))!;
    expect(m.personal.deck.length).toBeLessThanOrEqual(5);
    for (const s of personalDeck(m)) expect(s.ops(env("Jo")).length).toBeGreaterThan(3);
  });

  it("renders a very long player name everywhere", () => {
    const long = players.map((p) => (p.id === "p1" ? { ...p, name: "Christopher-Alexander" } : p));
    const m = buildWrapped(ctx(subs(), "p1", long))!;
    const e = env("Christopher-Alexander", { count: 30 });
    for (const [i, s] of [...personalDeck(m), ...groupDeck(m)].entries()) {
      const ops = s.ops({ ...e, index: i, mode: "export" });
      for (const op of ops) if (op.t === "text" && !op.rot && !op.align && op.font === "anton") expect(op.x + approxMeasurers.anton(op.text, op.size), `${s.id} "${op.text}"`).toBeLessThanOrEqual(STORY_W + 1);
    }
  });
});
