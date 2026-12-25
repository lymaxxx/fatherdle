import type { Op } from "../render";
import type { P10, P11, P12, P13, P14, P15, P16, P17, P18 } from "@/lib/analytics/wrapped";
import { THEME } from "../theme";
import {
  COLW, CREAM, INK, MX, NAVY, MOSS, SH, SW,
  anton, aw, body, checker, crossOut, disc, dm, ellipsize, fitAnton, fmtN, gameTile, heroName, monthGrid, monthName, MEDAL_ICON, ordinalOf, paragraph,
  pillText, plural, playerDot, ringBands, stackLines, star, tint, TROPHY_ICON, vgrad, wavy, wavyLines,
  type StoryDef,
} from "./kit";

const MUTED = "#948F84";
const BLUE_LIGHT = "#1C4673";

/** P10 Longest streak */
export const p10: StoryDef<P10> = {
  bg: THEME.sky, alts: [THEME.teal, THEME.pink, THEME.violet],
  build(d, env, t) {
    const ops: Op[] = ringBands(760, 1900, [1700, 1450, 1200, 950, 700, 450], tint(t, 0.16), "transparent").filter((_, i) => i % 2 === 0);
    const num = String(d.days);
    const size = fitAnton(env, num, 520, 600);
    ops.push(anton({ x: MX + 8, y: 172, text: num, size, color: t.ink }));
    const bx = MX + aw(env, num, size) + 50;
    ops.push(...paragraph(env, `${plural(d.days, "day")} in a row. No breaks, no excuses.`, { x: bx, y: 475, size: 58, color: t.ink, box: SW - MX - bx, lh: 60, weight: 600 }).ops);
    ops.push(...paragraph(env, "Your phone thinks Wordle is family now.", { y: 722, size: 52, color: t.ink, box: 620, lh: 56 }).ops);
    ops.push(star(890, 780, 128, THEME.lime, { points: 10, inner: 0.78, rot: -8, stroke: tint(t, 0.2), strokeWidth: 10 }));
    ops.push(anton({ x: 770, w: 240, align: "center", y: 735, text: "NEW", size: 52, color: INK, rot: -8, pivot: [890, 780] }));
    ops.push(anton({ x: 770, w: 240, align: "center", y: 795, text: "PB", size: 52, color: INK, rot: -8, pivot: [890, 780] }));
    const map = new Map(d.cells.map((c) => [c.date, c.state]));
    const state = (date: string) => map.get(date) ?? "future";
    const holes = (m: string) => d.cells.filter((c) => c.date.startsWith(m) && c.state === "missed").length;
    const runIn = (m: string) => d.cells.filter((c) => c.date.startsWith(m) && c.state === "run").length;
    ["2026-11", "2026-12"].forEach((m, i) => {
      const x = i === 0 ? MX : 564;
      const label = `${monthName(`${m}-01`)}${holes(m) ? ` · ${holes(m)} ${plural(holes(m), "HOLE")}` : ""}${runIn(m) >= 10 ? " · THE RUN" : ""}`;
      ops.push(anton({ x, y: 1000, text: label, size: fitAnton(env, label, 450, 38, 20, 3), color: t.ink, ls: 3 }));
      ops.push(...monthGrid(m, state, { x, y: 1060, pitch: 63, d: 50, ink: t.ink, run: THEME.hot }).ops);
    });
    ops.push(body({ x: MX, y: 1490, text: d.holes ? `Hollow dots: the ${d.holes} ${plural(d.holes, "day")} life got in the way.` : "No hollow dots. Not one.", size: 48, color: t.ink }));
    return ops;
  },
};

/** P11 Trophy cabinet */
export const p11: StoryDef<P11> = {
  bg: NAVY, alts: [INK, MOSS],
  build(d, env, t) {
    const ops: Op[] = [disc(540, 2050, 820, BLUE_LIGHT)];
    const head = d.weeksWon > 0 ? `${d.weeksWon} ${plural(d.weeksWon, "WEEK")} WON` : d.podiums > 0 ? `${d.podiums} ${plural(d.podiums, "PODIUM")}` : "STILL HUNTING";
    ops.push(anton({ x: MX, y: 240, text: head, size: fitAnton(env, head, COLW, 161), color: t.ink }));
    const total = d.weeks.length;
    const sub = d.weeksWon > 0 ? `Out of ${total}. The other ${d.field} want a recount.` : d.podiums > 0 ? `Out of ${total} weeks. Nobody's perfect.` : "Still hunting your first podium. Week 10 could be it.";
    ops.push(...paragraph(env, sub, { y: 428, size: 56, color: t.ink, box: 720, maxLines: 3, lh: 66 }).ops);
    if (d.bestFinish && d.podiums > 0) {
      const lines = ["BEST", "FINISH", d.bestTied ? `=${ordinalOf(d.bestFinish)}` : ordinalOf(d.bestFinish)];
      ops.push(star(935, 475, 150, THEME.lime, { points: 9, inner: 0.78, rot: -10 }));
      lines.forEach((l, i) => ops.push(anton({ x: 810, w: 250, align: "center", y: 410 + i * 50, text: l, size: 52, color: INK, rot: -10, pivot: [935, 475] })));
    }
    const perRow = d.weeks.length > 10 ? 6 : 5;
    const colW = COLW / perRow;
    const pitch = d.weeks.length > 10 ? 300 : 327;
    d.weeks.slice(0, perRow * 4).forEach((w, i) => {
      const col = i % perRow;
      const row = Math.floor(i / perRow);
      const cx = MX + colW * col + colW / 2;
      const y = 740 + row * pitch;
      const podium = w.rank !== null && w.rank <= 3;
      const win = w.rank === 1;
      if (win) ops.push({ t: "icon", x: cx - 60, y: y, size: 120, color: THEME.lime, paths: TROPHY_ICON });
      else if (podium) ops.push({ t: "icon", x: cx - 50, y: y + 8, size: 100, color: THEME.sand, paths: MEDAL_ICON });
      else ops.push({ t: "rect", x: cx - 22, y: y + 36, w: 44, h: 6, r: 3, fill: "#6F829B" });
      const place = w.rank === null ? "-" : `${w.tied ? "=" : ""}${ordinalOf(w.rank)}`;
      const py = y + (win ? 150 : podium ? 130 : 100);
      ops.push(anton({ x: cx - colW / 2, w: colW, align: "center", y: py, text: place, size: 46, color: podium ? t.ink : "#6F829B" }));
      ops.push(anton({ x: cx - colW / 2, w: colW, align: "center", y: py + 66, text: `WK ${w.n}`, size: 30, color: "#6F829B", ls: 3 }));
      if (col === perRow - 1 && i < d.weeks.length - 1) ops.push({ t: "rect", x: MX, y: y + pitch - 38, w: COLW, h: 5, fill: "#6F829B" });
    });
    const rowsUsed = Math.min(4, Math.ceil(d.weeks.length / perRow));
    const y = 740 + rowsUsed * pitch - 15;
    ops.push({ t: "rect", x: MX, y: y - 28, w: COLW, h: 5, fill: "#6F829B" });
    const medals = Math.max(0, d.podiums - d.weeksWon);
    const line = d.podiums > 0 ? `${d.podiums} ${plural(d.podiums, "podium")}. ${d.weeksWon} ${plural(d.weeksWon, "trophy", "trophies")}. ${medals} ${plural(medals, "medal")} for the fridge.` : `${d.weeksPlayed} weeks played. The fridge is waiting.`;
    ops.push(...paragraph(env, line, { y, size: 56, color: t.ink, box: 780, maxLines: 3, lh: 60 }).ops);
    return ops;
  },
};

/** P12 Nemesis */
export const p12: StoryDef<P12> = {
  bg: THEME.orange, alts: [THEME.pink, THEME.lime, THEME.teal],
  build(d, env, t) {
    const ops: Op[] = [];
    for (let y = 900; y < 1920; y += 168) ops.push({ t: "rect", x: 0, y, w: SW, h: 84, fill: THEME.hot });
    ops.push(anton({ x: MX, y: 235, text: env.you ? "YOUR NEMESIS" : `${env.name.toUpperCase()}'S NEMESIS`, size: 41, color: t.ink, ls: 10 }));
    const a = heroName(env, d.nemesis.name, 300, 157, 50);
    const b = heroName(env, env.name, 300, 157, 50);
    const size = Math.min(a.size, b.size, 157);
    const circle = (cx: number, nm: string, fill: string, ink: string, stroke?: string) => {
      ops.push(disc(cx, 480, 184, fill, stroke, 9));
      const lines = heroName(env, nm, 300, size, 40).lines;
      const cap = size * 0.858;
      const total = lines.length * cap + (lines.length - 1) * size * 0.1;
      lines.forEach((l, i) => ops.push(anton({ x: cx - 184, w: 368, align: "center", y: 480 - total / 2 + i * (cap + size * 0.1), text: l, size, color: ink })));
    };
    circle(240, d.nemesis.name, INK, THEME.orange);
    circle(834, env.name, CREAM, INK, INK);
    ops.push(anton({ x: 440, w: 200, align: "center", y: 410, text: "VS", size: 160, color: INK }));
    const num = String(d.theirWins);
    const ns = fitAnton(env, num, 320, 288);
    ops.push(anton({ x: MX + 6, y: 668, text: num, size: ns, color: t.ink }));
    const nx = MX + aw(env, num, ns) + 36;
    ops.push(...paragraph(env, `times ${d.nemesis.name} beat ${env.you ? "you" : env.name}. ${env.you ? "They keep" : "They keep"} a spreadsheet.`, { x: nx, y: 760, size: 56, color: t.ink, box: SW - MX - nx, lh: 58, weight: 600 }).ops);
    if (d.victim) {
      ops.push({ t: "rect", x: MX, y: 1085, w: COLW, h: 330, r: 70, fill: CREAM, stroke: INK, strokeWidth: 9 });
      ops.push(disc(217, 1252, 112, d.victim.player.color, INK, 9));
      const vn = d.victim.player.name.toUpperCase();
      ops.push(anton({ x: 105, w: 224, align: "center", y: 1252 - fitAnton(env, vn, 190, 66, 20) * 0.429, text: vn, size: fitAnton(env, vn, 190, 66, 20), color: INK }));
      ops.push(body({ x: 366, y: 1120, text: `...and ${env.you ? "you" : env.name} beat ${d.victim.player.name}`, size: fitSize(env, `...and ${env.you ? "you" : env.name} beat ${d.victim.player.name}`, 620, 48), color: INK, weight: 700 }));
      const vt = `${d.victim.yourWins} ${plural(d.victim.yourWins, "TIME")}`;
      ops.push(anton({ x: 366, y: 1203, text: vt, size: fitAnton(env, vt, 620, 119), color: THEME.hot }));
      ops.push(body({ x: 366, y: 1322, text: "Circle of life.", size: 44, color: INK }));
      const total = d.theirWins + d.victim.yourWins;
      const lw = Math.max(120, Math.min(COLW - 120, Math.round((COLW * d.theirWins) / Math.max(1, total))));
      ops.push({ t: "rect", x: MX, y: 1517, w: COLW, h: 92, r: 22, fill: CREAM, stroke: INK, strokeWidth: 6 });
      ops.push({ t: "rect", x: MX, y: 1517, w: lw, h: 92, r: [22, 0, 0, 22], fill: INK });
      const l1 = ellipsize(env, `LOST ${d.theirWins} TO ${d.nemesis.name.toUpperCase()}`, lw - 50, 44);
      ops.push(anton({ x: MX + 25, y: 1546, text: l1, size: 44, color: THEME.orange }));
      const r1 = ellipsize(env, `WON ${d.victim.yourWins} VS ${d.victim.player.name.toUpperCase()}`, COLW - lw - 50, 44);
      ops.push(anton({ x: SW - MX - 25 - (COLW - lw - 50), w: COLW - lw - 50, align: "right", y: 1546, text: r1, size: 44, color: INK }));
    }
    return ops;
  },
};

const fitSize = (env: { m: { spline: (t: string, s: number) => number } }, text: string, box: number, max: number): number => {
  let s = max;
  while (s > 20 && env.m.spline(text, s) > box) s -= 2;
  return s;
};

const WORDLE_FILL: Record<string, string> = { "🟩": "#5BA05E", "🟨": "#D5B83B", "⬛": "#3A3A3C", "⬜": "#3A3A3C" };

/** P13 The one we don't talk about */
export const p13: StoryDef<P13> = {
  bg: MOSS, alts: [INK, NAVY],
  build(d, env, t) {
    const ops: Op[] = [wavy(850, 1850, 900, THEME.olive, { amp: 40, waves: 5 })];
    const wordle = d.top.game.slug === "wordle";
    const head = wordle ? `${d.top.count} ${plural(d.top.count, "WORDLE")} LOST.` : `${d.top.count} ${d.top.game.name.toUpperCase()} ${plural(d.top.count, "FAIL")}.`;
    ops.push(anton({ x: MX, y: 237, text: head, size: fitAnton(env, head, COLW, 143), color: t.ink }));
    ops.push(body({ x: MX, y: 408, text: "Thoughts and prayers.", size: 64, color: THEME.sand, weight: 700 }));
    ops.push(body({ x: MX, y: 490, text: wordle ? "Six guesses each. Six rows of regret." : "Some days the puzzle wins.", size: 48, color: t.ink }));
    const ex = d.examples.slice(0, 3);
    if (wordle && ex.length) {
      const bw = 282;
      const gap = 52;
      const total = ex.length * bw + (ex.length - 1) * gap;
      const x0 = ex.length === 3 ? 65 : (SW - total) / 2;
      ex.forEach((e, i) => {
        const x = x0 + i * (bw + gap);
        ops.push({ t: "rect", x, y: 708, w: bw, h: 332, r: 32, fill: INK });
        const rows = e.rawText.split("\n").map((l) => Array.from(l.trim()).filter((c) => c in WORDLE_FILL)).filter((r) => r.length === 5).slice(0, 6);
        for (let r = 0; r < 6; r++)
          for (let c = 0; c < 5; c++) ops.push({ t: "rect", x: x + 18 + c * 51, y: 726 + r * 51, w: 42, h: 42, r: 8, fill: WORDLE_FILL[rows[r]?.[c]] ?? "#3A3A3C" });
        ops.push(...crossOut(x + bw / 2, 870, 250, THEME.hot, 18));
        const label = /\d/.test(e.puzzleId ?? "") ? `WORDLE #${Number((e.puzzleId ?? "").replace(/\D/g, "")).toLocaleString("en-US")}` : "WORDLE";
        ops.push(anton({ x: x - 20, w: bw + 40, align: "center", y: 1073 - 0, text: label, size: 40, color: t.ink }));
        ops.push(body({ x: x - 20, w: bw + 40, align: "center", y: 1130, text: dm(e.date), size: 44, color: THEME.sand }));
      });
    } else {
      ops.push(...gameTile(d.top.game.slug, 390, 760, 300, { rot: -6 }));
      ops.push(...crossOut(540, 910, 380, THEME.hot, 22));
    }
    ops.push(...paragraph(env, "We lit a candle. Then we posted our scores.", { y: 1390, size: 56, color: t.ink, box: 700, lh: 60 }).ops);
    return ops;
  },
};

/** P14 Golden hour */
export const p14: StoryDef<P14> = {
  bg: NAVY, alts: [INK, MOSS],
  build(d, env, t) {
    const ops: Op[] = vgrad(540, 1920, [[0, "#102D50"], [0.18, "#B26437"], [0.34, "#FF8A3D"], [0.56, "#6FA8DC"], [0.78, "#F2A7C3"], [1, "#102D50"]]);
    ops.push(disc(1100, 1050, 350, THEME.lime));
    ops.push(body({ x: MX, y: 218, text: env.you ? "You post at" : `${env.name} posts at`, size: 64, color: t.ink, weight: 600 }));
    const h24 = Math.floor(d.medianMin / 60);
    const mm = String(d.medianMin % 60).padStart(2, "0");
    const time = `${h24 % 12 === 0 ? 12 : h24 % 12}:${mm}${h24 < 12 ? "AM" : "PM"}`;
    ops.push(anton({ x: MX + 4, y: 312, text: time, size: fitAnton(env, time, COLW, 250), color: t.ink }));
    const joke = d.median < 9 ? "Before the kettle. Before the kids. Priorities." : d.median < 17 ? "Lunch-break puzzler. Sneaky." : d.median < 22 ? "After dinner, before bed. Classic." : "Late-night puzzler. Sleep is optional.";
    ops.push(...paragraph(env, joke, { y: 565, size: 56, color: t.ink, box: 800, lh: 56 }).ops);
    const max = Math.max(1, ...d.hist);
    for (let h = 0; h < 24; h++) {
      const y = 716 + h * 36;
      const isPeak = h === d.peak;
      if (d.hist[h] > 0) {
        const w = Math.max(34, Math.round((625 * d.hist[h]) / max));
        ops.push({ t: "rect", x: 145, y, w, h: 24, r: 12, fill: isPeak ? INK : CREAM });
      }
      if (isPeak || ([0, 6, 12, 18].includes(h) && Math.abs(h - d.peak) > 1)) ops.push(anton({ x: MX, y: y - 2, text: String(h).padStart(2, "0"), size: 30, color: isPeak ? INK : CREAM }));
    }
    const kind = d.peak < 12 ? "MORNINGS" : d.peak < 17 ? "AFTERNOONS" : d.peak < 22 ? "EVENINGS" : "LATE NIGHTS";
    const py = 716 + d.peak * 36;
    const pw = Math.max(34, 625);
    ops.push(anton({ x: 145 + pw + 20, y: py - 4, text: `${d.hist[d.peak]} ${d.hist[d.peak] === 1 ? kind.replace(/S$/, "") : kind}`, size: 40, color: INK }));
    ops.push(body({ x: MX, y: 1584, text: "Each bar: results posted in that hour.", size: 48, color: t.ink }));
    return ops;
  },
};

/** P15 Persona */
export const p15: StoryDef<P15> = {
  bg: THEME.pink, alts: [THEME.lime, THEME.sky, THEME.teal],
  build(d, env, t) {
    const ops: Op[] = checker(-100, 1330, 1300, 700, 150, tint(t, 0.16), -8);
    ops.push(anton({ x: MX, y: 238, text: env.you ? "YOUR PUZZLE PERSONA" : `${env.name.toUpperCase()}'S PUZZLE PERSONA`, size: fitAnton(env, env.you ? "YOUR PUZZLE PERSONA" : `${env.name.toUpperCase()}'S PUZZLE PERSONA`, COLW, 44, 20, 10), color: t.ink, ls: 10 }));
    ops.push(wavy(582, 705, 400, THEME.hot, { amp: 24, waves: 9, stroke: INK, strokeWidth: 10 }));
    ops.push({ t: "circle", x: 582 - 290, y: 705 - 290, d: 580, fill: "transparent", stroke: INK, strokeWidth: 7, dash: [14, 22] });
    const words = d.name.replace(/^The /i, "").toUpperCase().split(" ");
    const longest = words.reduce((a, b) => (aw(env, a, 100) >= aw(env, b, 100) ? a : b));
    const size = fitAnton(env, longest, 430, 110);
    const rot = -3;
    const pv: [number, number] = [582, 705];
    const sp = (o: Op): Op => ({ ...o, rot, pivot: pv } as Op);
    ops.push(sp(anton({ x: 282, w: 600, align: "center", y: 542, text: "T H E", size: 52, color: INK })));
    const total = words.length * size * 0.96;
    words.forEach((w, i) => ops.push(sp(anton({ x: 282, w: 600, align: "center", y: 612 + i * size * 0.96, text: w, size, color: INK }))));
    void total;
    ops.push(...[[582, 925]].flatMap(([cx, cy]) => [disc(cx, cy, 36, "transparent", INK, 7), { t: "rect" as const, x: cx - 3, y: cy - 52, w: 6, h: 22, fill: INK }, { t: "rect" as const, x: cx - 3, y: cy + 30, w: 6, h: 22, fill: INK }, { t: "rect" as const, x: cx - 52, y: cy - 3, w: 22, h: 6, fill: INK }, { t: "rect" as const, x: cx + 30, y: cy - 3, w: 22, h: 6, fill: INK }]));
    const lines = paragraph(env, d.line, { y: 1220, size: 100, color: t.ink, maxLines: 3, lh: 100, weight: 800 });
    ops.push(...lines.ops);
    ops.push(...paragraph(env, `${d.traits.join(" meets ")}. Take it as you will.`, { y: lines.bottom + 18, size: 52, color: t.ink, box: 800, maxLines: 2, lh: 60, weight: 600 }).ops);
    return ops;
  },
};

/** P16 Where you rank */
export const p16: StoryDef<P16> = {
  bg: THEME.lime, alts: [THEME.orange, THEME.sky, THEME.teal],
  build(d, env, t) {
    const ops: Op[] = wavyLines(900, 1900, tint(t, 0.2), { gap: 130, amp: 32, thick: 16 });
    ops.push(body({ x: MX, y: 218, text: `${env.you ? "You" : env.name} posted more than`, size: 64, color: t.ink, weight: 700 }));
    const noun = (d.room || "players").replace(/^the\s+/i, "").toUpperCase();
    const hero = `${d.beat} OF THE ${d.of + 1} ${noun}`;
    const hs = fitAnton(env, hero, COLW, 152, 60);
    ops.push(anton({ x: MX + 2, y: 310 + (152 - hs) * 0.4, text: hero, size: hs, color: t.ink }));
    ops.push(body({ x: MX, y: 473, text: `Technically ${d.beat} of the other ${d.of}. Still bragging.`, size: 48, color: t.ink }));
    const rows = d.rows.length > 10 ? [...d.rows.slice(0, 9), ...d.rows.filter((r) => r.you && d.rows.indexOf(r) >= 9)] : d.rows;
    const pitch = Math.min(144, Math.floor(1000 / rows.length));
    const dd = pitch - 24;
    const top = Math.max(...d.rows.map((r) => r.n), 1);
    rows.forEach((r, i) => {
      const y = 640 + i * pitch;
      const rank = d.rows.indexOf(r) + 1;
      ops.push(anton({ x: MX, y: y + dd / 2 - 20, text: String(rank), size: 46, color: t.ink }));
      const fill = r.you ? INK : CREAM;
      ops.push(disc(118 + dd / 2, y + dd / 2, dd / 2, fill, INK, 7));
      ops.push(anton({ x: 118, w: dd, align: "center", y: y + dd / 2 - dd * 0.25, text: r.player.initials.toUpperCase(), size: dd * 0.5, color: r.you ? CREAM : INK }));
      const bx = 118 + dd + 18;
      const bw = Math.max(260, Math.round(((1022 - bx) * r.n) / top));
      ops.push({ t: "rect", x: bx, y, w: bw, h: dd, r: dd / 2, fill: r.you ? THEME.hot : CREAM, stroke: INK, strokeWidth: 7 });
      const nm = r.you ? (env.you ? "YOU" : r.player.name.toUpperCase()) : r.player.name.toUpperCase();
      const cs = fmtN(r.n);
      const cw = aw(env, cs, 46);
      ops.push(anton({ x: bx + 38, y: y + dd / 2 - 20, text: ellipsize(env, nm, bw - 76 - cw - 20, 46), size: 46, color: INK }));
      ops.push(anton({ x: bx + bw - 38 - cw, y: y + dd / 2 - 20, text: cs, size: 46, color: INK }));
    });
    return ops;
  },
};

/** P17 Summary poster */
export const p17: StoryDef<P17> = {
  bg: CREAM, alts: [THEME.sand, THEME.lime, THEME.sky],
  build(d, env, t) {
    const ops: Op[] = [{ t: "rect", x: 450, y: 750, w: 900, h: 1500, r: 450, fill: THEME.orange }];
    ops.push(anton({ x: MX, y: 238, text: env.you ? "MY 2026 IN PUZZLES" : `${env.name.toUpperCase()}'S 2026 IN PUZZLES`, size: fitAnton(env, env.you ? "MY 2026 IN PUZZLES" : `${env.name.toUpperCase()}'S 2026 IN PUZZLES`, COLW, 44, 20, 10), color: t.ink, ls: 10 }));
    const hero = heroName(env, env.name, COLW, 360, 120);
    const st = stackLines(hero.lines, { x: MX + 8, y: 300, size: hero.size, color: t.ink, gap: hero.size * 0.06 });
    ops.push(...st.ops);
    if (d.persona) ops.push(...pillText(env, d.persona.toUpperCase(), MX - 4, st.bottom - 12, { size: 42, fill: INK, ink: THEME.lime, rot: 2 }).ops);
    const line = (y: number) => ops.push({ t: "rect", x: MX, y, w: COLW, h: 6, fill: INK });
    line(826);
    const cell = (x: number, y: number, label: string, value: string, box: number, max = 100, min = 40) => {
      ops.push(anton({ x, y, text: label, size: 38, color: t.ink, ls: 5 }));
      ops.push(anton({ x, y: y + 54, text: value, size: fitAnton(env, value, box, max, min), color: t.ink }));
    };
    const tg = d.topGame;
    const tgText = tg ? (fitAnton(env, tg.name.toUpperCase(), 440, 100, 0) < 42 ? tg.short.toUpperCase() : tg.name.toUpperCase()) : "-";
    cell(MX, 866, "TOP GAME", tgText, 440);
    cell(558, 866, "RESULTS", fmtN(d.results), 460);
    line(1045);
    cell(MX, 1085, "BEST STREAK", d.bestStreak ? `${d.bestStreak} ${plural(d.bestStreak, "DAY")}` : "-", 440);
    cell(558, 1085, "WEEKS WON", String(d.weeksWon), 460);
    line(1265);
    const pb = d.bestPB ? `${d.bestPB.game.name} · ${d.bestPB.value}`.toUpperCase() : "-";
    cell(MX, 1305, "BEST PB", pb, COLW, 120, 50);
    ops.push(body({ x: MX, y: 1560, text: "The family group chat is shaking.", size: 52, color: t.ink }));
    return ops;
  },
};

/** P18 Outro */
export const p18: StoryDef<P18> = {
  bg: THEME.violet, alts: [THEME.sky, THEME.pink, THEME.teal],
  hit: { x: MX, y: 1500, w: COLW, h: 145, action: "group" },
  build(d, env, t) {
    const ops: Op[] = [disc(540, 1940, 800, NAVY)];
    ops.push(...stackLines(["SEE YOU", "ON 1 JAN."], { x: MX + 4, y: 262, size: 256, color: t.ink, gap: 20 }).ops);
    ops.push(...paragraph(env, `Wordle #${d.wordleNo.toLocaleString("en-US")} is waiting. It's probably a weird word.`, { y: 790, size: 58, color: t.ink, box: 820, lh: 70, weight: 700 }).ops);
    ops.push(body({ x: MX, y: 985, text: "Stretch your guessing fingers. Hydrate.", size: 48, color: t.ink }));
    ops.push({ t: "rect", x: MX, y: 1500, w: COLW, h: 145, r: 72, fill: THEME.lime, stroke: INK, strokeWidth: 8 });
    ops.push(body({ x: MX, w: COLW - 60, align: "center", y: 1537, text: "See the group's Wrapped", size: 56, color: INK, weight: 800 }));
    ops.push(body({ x: 860, y: 1537, text: "→", size: 56, color: INK, weight: 800 }));
    return ops;
  },
};

void SH; void playerDot; void star;
