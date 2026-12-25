import type { Op } from "../render";
import type { P01, P02, P03, P04, P05, P06, P07, P08, P09, WGame } from "@/lib/analytics/wrapped";
import { THEME } from "../theme";
import {
  tieLines,
  COLW, CREAM, INK, MX, SH, SW, NAVY,
  anton, aw, body, checker, confetti, disc, dm, fitAnton, fmtN, gameTile, halftone, heroGame, heroName, hexagon, monthGrid, monthName, paragraph,
  pillText, plural, ringBands, stackLines, star, stripes, sw, tint, wavy,
  type StoryDef,
} from "./kit";

const MUTED = "#948F84";
const names = (g: WGame[]) => g.map((x) => x.name).join(" and ");

/** P01 Intro */
export const p01: StoryDef<P01> = {
  bg: THEME.lime, alts: [THEME.sky, THEME.pink, THEME.teal],
  build(d, env, t) {
    const ops: Op[] = [wavy(880, 1500, 520, THEME.orange, { amp: 26, waves: 9, rot: 10 })];
    ops.push(anton({ x: MX, y: 262, text: "2026.", size: 138, color: t.ink }));
    const sub = d.since ? `Since ${env.you ? "you" : env.name} joined on ${dm(d.since)}.` : "Well, the bit we wrote down.";
    ops.push(body({ x: MX, y: 405, text: sub, size: 52, color: t.ink, weight: 500 }));
    const hero = heroName(env, env.name, COLW, 385);
    const st = stackLines(hero.lines, { x: MX + 8, y: 606, size: hero.size, color: t.ink, gap: hero.size * 0.06 });
    ops.push(...st.ops);
    const pill = pillText(env, `${d.days} ${plural(d.days, "DAY")} OF PUZZLES`, MX - 4, st.bottom - 12, { size: 46, fill: t.ink, ink: t.bg === THEME.lime ? THEME.lime : t.bg, rot: 3 });
    ops.push(...pill.ops);
    ops.push(anton({ x: MX, y: 1572, text: d.since ? `${dm(d.since).toUpperCase()} - 31 DEC` : "1 NOV - 31 DEC", size: 46, color: t.ink, ls: 2 }));
    return ops;
  },
};

/** P02 The big number */
export const p02: StoryDef<P02> = {
  bg: INK, alts: [NAVY, "#4D5232"],
  build(d, env, t) {
    const ops: Op[] = halftone(1290, 1960, THEME.violet);
    ops.push(anton({ x: MX, y: 272, text: `${env.you ? "YOU" : env.name.toUpperCase()} POSTED`, size: fitAnton(env, `${env.you ? "YOU" : env.name.toUpperCase()} POSTED`, COLW, 72), color: t.ink }));
    const num = fmtN(d.results);
    const size = fitAnton(env, num, COLW, 572);
    const accent = t.bg === THEME.lime ? INK : THEME.lime;
    ops.push(anton({ x: MX + 4, y: 352, text: num, size, color: accent }));
    const bottom = 352 + size * 0.858;
    const line = `${plural(d.results, "result")}. Across ${d.games} ${plural(d.games, "game")},`;
    ops.push(body({ x: MX, y: bottom + 28, text: line, size: 60, color: t.ink, weight: 600 }));
    ops.push(body({ x: MX, y: bottom + 28 + 72, text: `on ${d.daysPlayed} ${plural(d.daysPlayed, "day")}.`, size: 60, color: t.ink, weight: 600 }));
    const per = d.daysPlayed ? Math.round(d.results / d.daysPlayed) : 0;
    const joke = d.results === 0 ? "A bold start. The puzzles are waiting." : per <= 1 ? "About one a day. Steady." : `That's about ${per} a day. Every day.`;
    ops.push(body({ x: MX, y: bottom + 28 + 72 + 100, text: joke, size: 46, color: MUTED }));
    return ops;
  },
};

/** P03 Showing up */
export const p03: StoryDef<P03> = {
  bg: CREAM, alts: [THEME.sky, THEME.sand, THEME.pink],
  build(d, env, t) {
    const ops: Op[] = [disc(540, 2250, 750, THEME.sky)];
    const num = String(d.played);
    const size = fitAnton(env, num, 360, 360);
    ops.push(anton({ x: MX + 6, y: 222, text: num, size, color: t.ink }));
    ops.push(body({ x: 60 + aw(env, num, size) + 50, y: 440, text: `of ${d.possible} days played`, size: 58, color: t.ink, weight: 600 }));
    const msg = d.missed === 0 ? "Not a day missed. We're a bit scared." : `${env.you ? "You" : env.name} missed ${d.missed} ${plural(d.missed, "day")}. We noticed.`;
    ops.push(body({ x: MX, y: 568, text: msg, size: 56, color: t.ink }));
    const map = new Map(d.cells.map((c) => [c.date, c.state]));
    const state = (date: string) => map.get(date) ?? "future";
    ops.push(anton({ x: MX, y: 760, text: "NOVEMBER", size: 38, color: t.ink, ls: 4 }));
    ops.push(anton({ x: 564, y: 760, text: "DECEMBER", size: 38, color: t.ink, ls: 4 }));
    ops.push(...monthGrid("2026-11", state, { x: MX, y: 825, pitch: 66, d: 54, ink: t.ink }).ops);
    ops.push(...monthGrid("2026-12", state, { x: 564, y: 825, pitch: 66, d: 54, ink: t.ink }).ops);
    return ops;
  },
};

/** P04a Top game, setup. */
export const p04a: StoryDef<P04> = {
  bg: THEME.violet, alts: [THEME.sky, THEME.pink, THEME.teal],
  build(d, env, t) {
    const ops: Op[] = ringBands(540, 1680, [1140, 975, 810, 645, 480, 315, 150], tint(t, 0.12), "transparent").filter((_, i) => i % 2 === 0);
    const line = d.tiedWith.length ? ["YOUR MOST", "PLAYED GAMES", "WERE..."] : ["YOUR MOST", "PLAYED GAME", "WAS..."];
    ops.push(...stackLines(line.map((l) => (env.you ? l : l.replace("YOUR", `${env.name.toUpperCase()}'S`))), { x: MX + 4, y: 300, size: fitAnton(env, "PLAYED GAMES", COLW, 175), color: t.ink, gap: 25 }).ops);
    ops.push(body({ x: MX, y: 993, text: "Drumroll. Tap when ready.", size: 52, color: t.ink }));
    return ops;
  },
};

/** P04b Top game, reveal. */
export const p04b: StoryDef<P04> = {
  bg: THEME.lime, alts: [THEME.orange, THEME.pink, THEME.teal],
  build(d, env, t) {
    const ops: Op[] = [disc(895, 485, 355, INK)];
    ops.push(...gameTile(d.game.slug, 660, 320, 370, { rot: 8 }));
    const hero = d.tiedWith.length ? tieLines(env, [d.game.name, ...d.tiedWith.map((g) => g.name)], COLW, 306) : heroGame(env, d.game.name, COLW, 306);
    const y0 = d.tiedWith.length ? 862 : 862 - (hero.lines.length - 1) * 41;
    const st = stackLines(hero.lines, { x: MX + 6, y: y0, size: hero.size, color: t.ink, gap: hero.size * 0.06 });
    ops.push(...st.ops);
    const text = d.tiedWith.length ? `Joint most played, ${d.count} times each. Commitment issues.` : `Played ${d.count} times. Basically a lifestyle.`;
    ops.push(...paragraph(env, text, { y: st.bottom + 64, size: 58, color: t.ink, maxLines: 2, lh: 72 }).ops);
    return ops;
  },
};

/** P05 Top 5 */
export const p05: StoryDef<P05> = {
  bg: THEME.sky, alts: [THEME.teal, THEME.pink, THEME.violet],
  build(d, env, t) {
    const ops: Op[] = stripes(tint(t, 0.1), { band: 150, angle: 20 });
    ops.push(anton({ x: MX, y: 238, text: env.you ? "YOUR TOP 5" : `${env.name.toUpperCase()}'S TOP 5`, size: fitAnton(env, env.you ? "YOUR TOP 5" : `${env.name.toUpperCase()}'S TOP 5`, COLW, 116), color: t.ink }));
    const top = d.rows[0];
    ops.push({ t: "rect", x: MX, y: 390, w: COLW, h: 336, r: 70, fill: INK });
    ops.push(anton({ x: 100, y: 487, text: "1", size: 167, color: THEME.lime }));
    ops.push(...gameTile(top.game.slug, 234, 480, 156));
    const gName = (g: WGame, box: number, max: number) => {
      const s = fitAnton(env, g.name.toUpperCase(), box, max, 0);
      return s < max * 0.55 ? { text: g.short.toUpperCase(), size: fitAnton(env, g.short.toUpperCase(), box, max, 20) } : { text: g.name.toUpperCase(), size: s };
    };
    const n1 = gName(top.game, 400, 75);
    ops.push(anton({ x: 420, y: 513, text: n1.text, size: n1.size, color: CREAM }));
    ops.push({ t: "rect", x: 420, y: 612, w: 420, h: 18, r: 9, fill: THEME.lime });
    const c1 = fmtN(top.count);
    ops.push(anton({ x: 860, w: 120, align: "right", y: 519, text: c1, size: fitAnton(env, c1, 120, 95, 40), color: THEME.lime }));
    d.rows.slice(1).forEach((r, i) => {
      const y = 765 + i * 147;
      ops.push(anton({ x: MX, y: y + 22, text: String(i + 2), size: 73, color: t.ink }));
      ops.push(...gameTile(r.game.slug, 158, y, 100));
      const nm = gName(r.game, 560, 50);
      ops.push(anton({ x: 290, y: y + 18, text: nm.text, size: nm.size, color: t.ink }));
      const w = Math.max(40, Math.round((600 * r.count) / top.count));
      ops.push({ t: "rect", x: 290, y: y + 85, w, h: 12, r: 6, fill: t.ink });
      const c = fmtN(r.count);
      ops.push(anton({ x: 900, w: 120, align: "right", y: y + 22, text: c, size: fitAnton(env, c, 120, 66, 30), color: t.ink }));
    });
    ops.push(body({ x: MX, y: 1400, text: "Plays per game, 1 Nov - 31 Dec", size: 46, color: t.ink }));
    return ops;
  },
};

/** P06 Best game */
export const p06: StoryDef<P06> = {
  bg: THEME.pink, alts: [THEME.lime, THEME.teal, THEME.sky],
  build(d, env, t) {
    const ops: Op[] = [disc(300, 1620, 630, tint(t, 0.1))];
    const best = Math.max(0, ...d.others.map((o) => o.rate));
    // Your best game is only "won" when nobody else has a higher rate in it.
    const led = best <= d.rate;
    const who = env.name.toUpperCase();
    const lead = led ? `${env.you ? "YOU" : who} WON` : `${env.you ? "YOUR" : `${who}'S`} BEST:`;
    const head = `${lead} ${d.game.name.toUpperCase()}`;
    const alt = `${lead} ${d.game.short.toUpperCase()}`;
    const useShort = fitAnton(env, head, COLW, 107, 0) < 60;
    const text = useShort ? alt : head;
    ops.push(anton({ x: MX, y: 245, text, size: fitAnton(env, text, COLW, 107, 20), color: t.ink }));
    const pct = Math.round(d.rate * 100);
    ops.push({ t: "arc", cx: 345, cy: 675, r: 285, thickness: 87, start: 0, end: 1, color: tint(t, 0.16) });
    ops.push({ t: "arc", cx: 345, cy: 675, r: 285, thickness: 87, start: 0, end: Math.min(1, d.rate), color: t.ink });
    ops.push(anton({ x: 60, w: 570, align: "center", y: 585, text: `${pct}%`, size: 160, color: t.ink }));
    ops.push(body({ x: 60, w: 570, align: "center", y: 734, text: "of days", size: 46, color: t.ink, weight: 600 }));
    const line = !led ? "Not the group's best. Still a personal favourite." : d.tiedWith.length ? `A tie with ${names(d.tiedWith)}. Pick a favourite.` : best < d.rate * 0.75 || !d.others.length ? "Nobody else came close." : "Close, but this one's yours.";
    ops.push(body({ x: MX, y: 1010, text: line, size: fitSize(env, line, COLW, 64), color: t.ink, weight: 600 }));
    d.others.slice(0, 4).forEach((o, i) => {
      const cy = 1180 + i * 102;
      ops.push(disc(100, cy, 41, o.player.color, INK, 6));
      ops.push(anton({ x: 59, w: 82, align: "center", y: cy - 21, text: o.player.initials.toUpperCase(), size: 42, color: INK }));
      const w = Math.max(60, Math.round((620 * o.rate) / Math.max(d.rate, best, 0.01)));
      ops.push({ t: "rect", x: 168, y: cy - 15, w, h: 30, r: 15, fill: INK });
      ops.push(anton({ x: 168 + w + 30, y: cy - 22, text: `${Math.round(o.rate * 100)}%`, size: 52, color: t.ink }));
    });
    return ops;
  },
};

const GRID_FILL: Record<string, string> = { "🟩": THEME.lime, "🟨": THEME.olive, "⬛": "#2A2A27", "⬜": "#2A2A27", "🟦": THEME.sky, "🟪": THEME.violet, "🟧": THEME.orange, "🟥": THEME.hot, "🟫": "#B8794F" };

/** Emoji square rows of a pasted result (the "real grid"), at most 6 rows. */
export function gridRows(raw: string): string[][] {
  return raw
    .split("\n")
    .map((l) => Array.from(l.trim()).filter((c) => c in GRID_FILL))
    .filter((r) => r.length >= 4)
    .slice(-6);
}

const ACE_SHORT: Record<string, string> = {
  wordle: "WORDLE IN 2 OR LESS", connections: "CONNECTIONS PERFECT", strands: "STRANDS NO HINTS", catfishing: "CATFISHING 10/10",
  chainle: "CHAINLE ALL GREEN", geocrumble: "GEOCRUMBLE 1 PIECE", paintswirl: "PAINTSWIRL 95+", langle: "LANGLE HARDEST IN 1",
};

/** P07 Moments of genius */
export const p07: StoryDef<P07> = {
  bg: INK, alts: [NAVY, "#4D5232"],
  build(d, env, t) {
    const ops: Op[] = confetti([[1070, 180, -30], [1062, 222, 60]], [THEME.violet]);
    ops.push(...confetti([[740, 1470, 30], [756, 1515, 28], [780, 1545, 70], [782, 1608, 15], [796, 1655, 12], [858, 1548, 30], [880, 1580, 70], [880, 1640, 20], [893, 1690, 15]], [THEME.orange, THEME.violet]));
    const num = fmtN(d.total);
    const size = fitAnton(env, num, COLW, 509);
    ops.push(anton({ x: MX + 4, y: 225, text: num, size, color: THEME.lime }));
    const b = 225 + size * 0.858;
    ops.push(...paragraph(env, `${plural(d.total, "ace")}. Moments of pure genius.`, { y: b + 30, size: 58, color: t.ink, box: 700, lh: 70 }).ops);
    d.byType.slice(0, 5).forEach((r, i) => {
      const y = b + 215 + i * 72;
      const dots = Math.min(10, r.count);
      for (let k = 0; k < dots; k++) ops.push(disc(MX + 14 + k * 36, y + 14, 14, THEME.lime));
      const x = MX + dots * 36 + 24;
      const label = `${ACE_SHORT[r.game.slug] ?? r.label.toUpperCase()} · ${r.count}`;
      ops.push(anton({ x, y, text: label, size: fitAnton(env, label, SW - MX - x, 40, 18), color: t.ink }));
    });
    const gy = b + 215 + Math.min(5, d.byType.length) * 72 + 60;
    const rows = gridRows(d.best.rawText).slice(-3);
    if (rows.length) {
      const cols = Math.max(...rows.map((r) => r.length));
      const cell = Math.min(66, Math.floor((380 - 12 * (cols - 1)) / cols));
      rows.forEach((r, ri) => r.forEach((c, ci) => ops.push({ t: "rect", x: MX + ci * (cell + 12), y: gy + ri * (cell + 12), w: cell, h: cell, r: 14, fill: GRID_FILL[c] })));
    }
    ops.push(anton({ x: 480, y: gy + 25, text: "BEST ONE", size: 40, color: MUTED, ls: 4 }));
    const best = `${d.best.label}, ${dm(d.best.date)}`;
    ops.push(body({ x: 480, y: gy + 78, text: best, size: fitSize(env, best, SW - MX - 480, 54), color: t.ink }));
    return ops;
  },
};

const fitSize = (env: { m: { spline: (t: string, s: number) => number } }, text: string, box: number, max: number): number => {
  let s = max;
  while (s > 20 && env.m.spline(text, s) > box) s -= 2;
  return s;
};

/** P08 PB wall: five tilted stickers. */
export const p08: StoryDef<P08> = {
  bg: THEME.lime, alts: [THEME.sky, THEME.orange, THEME.pink],
  build(d, env, t) {
    const ops: Op[] = checker(0, 192, SW, 1536, 180, tint(t, 0.07));
    const n = d.items.length;
    ops.push(anton({ x: MX, y: 232, text: `${n} NEW`, size: 188, color: t.ink }));
    ops.push(anton({ x: MX, y: 415, text: env.you ? "PERSONAL BESTS" : `${env.name.toUpperCase()}'S BESTS`, size: fitAnton(env, "PERSONAL BESTS", COLW, 99), color: t.ink }));
    type Sticker = { shape: "circle" | "star" | "pill" | "square"; cx: number; cy: number; w: number; h: number; fill: string; ink: string; rot: number };
    const slots: Sticker[] = [
      { shape: "circle", cx: 260, cy: 835, w: 450, h: 450, fill: INK, ink: THEME.lime, rot: -8 },
      { shape: "star", cx: 810, cy: 755, w: 430, h: 430, fill: THEME.pink, ink: INK, rot: -6 },
      { shape: "pill", cx: 340, cy: 1195, w: 510, h: 270, fill: THEME.orange, ink: INK, rot: -4 },
      { shape: "square", cx: 790, cy: 1240, w: 370, h: 340, fill: THEME.sky, ink: INK, rot: 8 },
      { shape: "pill", cx: 490, cy: 1510, w: 570, h: 250, fill: CREAM, ink: INK, rot: 4 },
    ];
    d.items.slice(0, 5).forEach((it, i) => {
      const s = slots[i];
      const pivot: [number, number] = [s.cx, s.cy];
      if (s.shape === "circle") ops.push(disc(s.cx, s.cy, s.w / 2, s.fill));
      else if (s.shape === "star") ops.push(star(s.cx, s.cy, s.w / 2, s.fill, { points: 12, inner: 0.82, rot: s.rot }));
      else ops.push({ t: "rect", x: s.cx - s.w / 2, y: s.cy - s.h / 2, w: s.w, h: s.h, r: s.shape === "pill" ? s.h / 2 : 70, fill: s.fill, rot: s.rot, pivot });
      const box = s.w * (s.shape === "pill" ? 0.62 : 0.66);
      const g = it.game.name.toUpperCase();
      const gs = fitAnton(env, g, box, 44, 0) < 26 ? it.game.short.toUpperCase() : g;
      const rot = s.rot;
      const put = (o: Op): Op => ({ ...o, rot, pivot } as Op);
      ops.push(put(anton({ x: s.cx - box / 2, w: box, align: "center", y: s.cy - s.h * 0.34, text: gs, size: fitAnton(env, gs, box, 44, 20), color: s.ink, ls: 2 })));
      ops.push(put(anton({ x: s.cx - box / 2, w: box, align: "center", y: s.cy - s.h * 0.16, text: it.value, size: fitAnton(env, it.value, box, 110, 30), color: s.ink })));
      ops.push(put(body({ x: s.cx - box / 2, w: box, align: "center", y: s.cy + s.h * 0.22, text: dm(it.date), size: 42, color: s.ink, weight: 600 })));
    });
    return ops;
  },
};

/** P09 Best day */
export const p09: StoryDef<P09> = {
  bg: THEME.orange, alts: [THEME.lime, THEME.teal, THEME.pink],
  build(d, env, t) {
    const ops: Op[] = [{ ...(({ t: "rect", x: 90, y: 750, w: 900, h: 1300, r: 450, fill: THEME.hot }) as Op) }];
    ops.push(anton({ x: MX, y: 250, text: env.you ? "YOUR BEST DAY" : `${env.name.toUpperCase()}'S BEST DAY`, size: fitAnton(env, env.you ? "YOUR BEST DAY" : `${env.name.toUpperCase()}'S BEST DAY`, COLW, 64), color: t.ink }));
    const date = dm(d.date).toUpperCase();
    const size = fitAnton(env, date, COLW, 320);
    ops.push(anton({ x: MX + 2, y: 315, text: date, size, color: t.ink }));
    const bottom = 315 + size * 0.858;
    const won = d.won.length;
    const line = won === d.of && d.of > 1 ? `${env.you ? "You" : env.name} took all ${d.of} games. Untouchable.` : `${env.you ? "You" : env.name} took ${won} of ${d.of} ${plural(d.of, "game")}.${won >= d.of / 2 ? " Untouchable." : " Points are points."}`;
    ops.push(...paragraph(env, line, { y: bottom + 22, size: 60, color: t.ink, maxLines: 2, lh: 72 }).ops);
    let y = 870;
    const tiles = (list: WGame[], y0: number, size: number, o: { stroke?: string; dim?: boolean }) =>
      list.slice(0, 12).flatMap((g, i) => gameTile(g.slug, 70 + (i % 6) * 150, y0 + Math.floor(i / 6) * 150, size, { stroke: o.stroke, strokeWidth: 9, dim: o.dim }));
    if (won) {
      ops.push(anton({ x: MX, y, text: "WON", size: 40, color: CREAM, ls: 6 }));
      ops.push(...tiles(d.won, y + 70, 120, { stroke: THEME.lime }));
      y += 70 + Math.ceil(Math.min(12, won) / 6) * 150 + 30;
    }
    if (d.notWon.length) {
      ops.push(anton({ x: MX, y, text: won ? "NOT THIS TIME" : "PLAYED", size: 40, color: t.ink, ls: 6 }));
      ops.push(...tiles(d.notWon, y + 70, 114, { dim: true }));
    }
    return ops;
  },
};
