import type { Op } from "../render";
import type { G01, G02, G03, G04, G05, G06, G07, G08, G09, WPlayer } from "@/lib/analytics/wrapped";
import { isoWeekParts } from "@/lib/analytics/r2/weekid";
import { THEME } from "../theme";
import {
  tieLines,
  COLW, CREAM, INK, MX, NAVY, SH, SW,
  anton, aw, arch, body, checker, crossOut, disc, dm, ellipsize, fitAnton, fmtN, gameTile, heroGame, heroName, hexagon, MEDAL_ICON, paragraph,
  pillText, plural, playerDot, ringBands, stackLines, star, stripes, tint, TROPHY_ICON, wavyLines,
  type StoryDef,
} from "./kit";

const MUTED = "#948F84";
const BLUE_LIGHT = "#1C4673";
const and = (xs: string[]) => (xs.length <= 2 ? xs.join(" & ") : `${xs.slice(0, -1).join(", ")} & ${xs[xs.length - 1]}`);
const fitSp = (env: { m: { spline: (t: string, s: number) => number } }, text: string, box: number, max: number): number => {
  let s = max;
  while (s > 20 && env.m.spline(text, s) > box) s -= 2;
  return s;
};

/** G01 The group in numbers */
export const g01: StoryDef<G01> = {
  bg: THEME.sky, alts: [THEME.teal, THEME.pink, THEME.violet],
  build(d, env, t) {
    const ops: Op[] = ringBands(1080, 1900, [900, 760, 620, 480, 340, 200], `${CREAM}73`, "transparent").filter((_, i) => i % 2 === 0);
    ops.push(anton({ x: MX, y: 262, text: "THE GROUP IN NUMBERS", size: fitAnton(env, "THE GROUP IN NUMBERS", COLW, 70), color: t.ink }));
    const stats: [string, string, string][] = [
      [fmtN(d.results), "RESULTS", "Somebody had to post them."],
      [String(d.games), plural(d.games, "GAME"), d.games > 10 ? "That is a lot of games." : "Variety is the spice of procrastination."],
      [String(d.daysPlayed), plural(d.daysPlayed, "DAY"), d.daysPlayed >= 61 ? "Not one day off. Worrying." : "A few days off. Sensible."],
      [fmtN(d.points), "POINTS", "Worth nothing. Priceless."],
    ];
    const size = Math.min(216, ...stats.map((s) => fitAnton(env, s[0], 520, 216)));
    stats.forEach(([num, label, joke], i) => {
      const y = 378 + i * 258;
      ops.push(anton({ x: MX + 2, y, text: num, size, color: t.ink }));
      const x = MX + aw(env, num, size) + 44;
      ops.push(anton({ x, y: y + 75, text: label, size: 56, color: t.ink }));
      ops.push(body({ x, y: y + 126, text: joke, size: fitSp(env, joke, SW - MX - x, 44), color: t.ink }));
    });
    return ops;
  },
};

/** G02 Game of the year */
export const g02: StoryDef<G02> = {
  bg: THEME.pink, alts: [THEME.lime, THEME.teal, THEME.sky],
  build(d, env, t) {
    const ops: Op[] = [];
    const slugs = d.games.length ? d.games : [d.top];
    const tie = d.tiedWith.length > 0;
    ops.push(anton({ x: MX, y: 275, text: "GAME OF THE YEAR", size: 70, color: t.ink }));
    ops.push(...gameTile(d.top.slug, 52, 390, 245, { rot: -8, stroke: INK, strokeWidth: 8 }));
    const hero = d.tiedWith.length ? tieLines(env, [d.top.name, ...d.tiedWith.map((g) => g.name)], COLW, 288) : heroGame(env, d.top.name, COLW, 288);
    const st = stackLines(hero.lines, { x: MX + 6, y: 665, size: hero.size, color: t.ink, gap: hero.size * 0.06 });
    ops.push(...st.ops);
    const line = d.tiedWith.length ? `A dead heat at the top: ${fmtN(d.count)} results each.` : `Most played game. ${fmtN(d.count)} results and counting.`;
    const par = paragraph(env, line, { y: st.bottom + 50, size: 56, color: t.ink, box: 880, maxLines: 2, lh: 66 });
    ops.push(...par.ops);
    // The wall of games starts under the text, never behind it.
    const wall = Math.max(tie ? 1580 : 940, par.bottom + 60);
    for (let r = 0; wall + r * 200 < SH; r++)
      for (let c = 0; c < 6; c++) ops.push(...gameTile(slugs[(r * 6 + c) % slugs.length].slug, -40 + c * 200 + (r % 2) * 100, wall + r * 200 + (c % 2) * 14, 170, { rot: -8, dim: true }));
    if (d.untouched && !tie) {
      ops.push({ t: "rect", x: 185, y: 1295, w: 720, h: 255, r: 70, fill: INK, rot: -6, pivot: [545, 1422] });
      const tile = gameTile(d.untouched.slug, 235, 1355, 135, { rot: -6, dim: true });
      ops.push(...tile);
      const nm = d.untouched.name.toUpperCase();
      ops.push(anton({ x: 410, y: 1366, text: nm, size: fitAnton(env, nm, 450, 66, 24), color: THEME.pink, rot: -6, pivot: [545, 1422] }));
      ops.push(body({ x: 410, y: 1440, text: "Nobody touched it. Not once.", size: fitSp(env, "Nobody touched it. Not once.", 450, 44), color: CREAM, rot: -6, pivot: [545, 1422] }));
    }
    return ops;
  },
};

/** G03 Champion of the year */
export const g03: StoryDef<G03> = {
  bg: NAVY, alts: [INK, "#4D5232"],
  build(d, env, t) {
    const ops: Op[] = [arch(120, 750, 1100, 1300, BLUE_LIGHT)];
    ops.push(anton({ x: MX, y: 262, text: "CHAMPION OF THE YEAR", size: fitAnton(env, "CHAMPION OF THE YEAR", COLW, 74), color: t.ink }));
    const label = and(d.champions.map((c) => c.name.toUpperCase()));
    const hero = heroName(env, label, 610, 309, 100);
    const st = stackLines(hero.lines, { x: MX + 10, y: 352, size: hero.size, color: d.champions[0]?.color ?? THEME.pink, gap: hero.size * 0.06 });
    ops.push(...st.ops);
    ops.push(star(845, 520, 150, THEME.lime, { points: 9, inner: 0.78, rot: -8 }));
    ops.push(anton({ x: 745, w: 200, align: "center", y: 440, text: String(d.weeks), size: 150, color: INK, rot: -8, pivot: [845, 520] }));
    ops.push(anton({ x: 745, w: 200, align: "center", y: 580, text: plural(d.weeks, "WEEK"), size: 44, color: INK, rot: -8, pivot: [845, 520] }));
    const par = paragraph(env, d.champions.length > 1 ? "Joint champions. Weeks won is the only stat that counts." : "Weeks won. That's the only stat that counts.", { y: st.bottom + 32, size: 56, color: t.ink, box: 880, lh: 60 });
    ops.push(...par.ops);
    const rows = d.rows.slice(0, 8);
    const y0 = Math.max(890, par.bottom + 24);
    const pitch = Math.min(118, Math.floor((1540 - y0) / rows.length));
    const r = Math.min(46, pitch * 0.39);
    rows.forEach((row, i) => {
      const cy = y0 + i * pitch + 45;
      ops.push(...playerDot(row.player, MX + r + 4, cy, r));
      const nm = ellipsize(env, row.player.name.toUpperCase(), 230, 56);
      ops.push(anton({ x: 180, y: cy - 24, text: nm, size: 56, color: t.ink }));
      if (row.weeksWon === 0) ops.push(body({ x: 420, y: cy - 24, text: "Next year, big guy.", size: 46, color: MUTED }));
      else for (let k = 0; k < Math.min(row.weeksWon, 7); k++) ops.push({ t: "icon", x: 420 + k * 78, y: cy - 34, size: 66, color: row.player.color, paths: TROPHY_ICON });
      if (row.weeksWon > 7) ops.push(anton({ x: 420 + 7 * 78, y: cy - 20, text: `+${row.weeksWon - 7}`, size: 44, color: row.player.color }));
    });
    const total = d.rows.reduce((a, b) => a + b.weeksWon, 0);
    ops.push(anton({ x: MX, y: y0 + rows.length * pitch + 60, text: `${d.finishedWeeks} ${plural(d.finishedWeeks, "WEEK")} · ${total} ${plural(total, "TROPHY", "TROPHIES")} · ${d.champions.length} ${d.champions.length === 1 ? "QUEEN" : "QUEENS"}`, size: 48, color: t.ink, ls: 2 }));
    return ops;
  },
};

const ISO_WEEK = (monday: string) => isoWeekParts(monday).week;

/** G04 The week that had it all */
export const g04: StoryDef<G04> = {
  bg: THEME.orange, alts: [THEME.lime, THEME.teal, THEME.pink],
  build(d, env, t) {
    const ops: Op[] = [{ t: "rect", x: 150, y: 900, w: 660, h: 1100, r: 330, fill: "#FFFFFF40" }];
    ops.push(anton({ x: MX, y: 262, text: "THE WEEK THAT HAD IT ALL", size: fitAnton(env, "THE WEEK THAT HAD IT ALL", COLW, 74), color: t.ink }));
    const wk = `WEEK ${ISO_WEEK(d.monday)}`;
    ops.push(anton({ x: MX + 6, y: 345, text: wk, size: fitAnton(env, wk, 680, 195), color: t.ink }));
    ops.push({ t: "rect", x: 750, y: 335, w: 295, h: 220, r: 44, fill: INK, rot: 5, pivot: [897, 445] });
    ops.push(anton({ x: 750, w: 295, align: "center", y: 372, text: String(d.leadChanges), size: 120, color: THEME.lime, rot: 5, pivot: [897, 445] }));
    ops.push(anton({ x: 750, w: 295, align: "center", y: 490, text: plural(d.leadChanges, "LEAD CHANGE"), size: 38, color: CREAM, ls: 2, rot: 5, pivot: [897, 445] }));
    ops.push(body({ x: MX, y: 580, text: `Seven days. ${d.leadChanges} new ${plural(d.leadChanges, "leader")}. Zero chill.`, size: 58, color: t.ink }));
    const days = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];
    days.forEach((dn, c) => ops.push(anton({ x: 213 + c * 126 - 63, w: 126, align: "center", y: 742, text: dn, size: 38, color: t.ink })));
    const players = d.rows;
    const rowsN = players.length;
    const pitch = Math.min(108, Math.floor(690 / rowsN));
    for (let r = 0; r < rowsN; r++) ops.push(anton({ x: MX, y: 826 + r * pitch, text: ordinalOfLocal(r + 1), size: 38, color: t.ink }));
    for (let c = 0; c < 7; c++) {
      const order = players.map((p, i) => ({ p, rank: p.ranks[c] ?? 99, i })).sort((a, b) => a.rank - b.rank || a.i - b.i);
      order.forEach((o, r) => ops.push(...playerDot(o.p.player, 213 + c * 126, 846 + r * pitch, Math.min(47, pitch * 0.44), { strokeWidth: r === 0 ? 12 : 6 })));
    }
    ops.push(body({ x: MX, y: 1560, text: `Top row = who led that night. ${d.leader.name} held on.`, size: fitSp(env, `Top row = who led that night. ${d.leader.name} held on.`, COLW, 50), color: t.ink }));
    return ops;
  },
};
const ordinalOfLocal = (n: number) => ["1ST", "2ND", "3RD"][n - 1] ?? `${n}TH`;

/** G05 Photo finish */
export const g05: StoryDef<G05> = {
  bg: THEME.teal, alts: [THEME.sky, THEME.lime, THEME.pink],
  build(d, env, t) {
    const ops: Op[] = stripes(tint(t, 0.12), { band: 120, angle: -28 });
    ops.push(anton({ x: MX, y: 262, text: "PHOTO FINISH OF THE YEAR", size: fitAnton(env, "PHOTO FINISH OF THE YEAR", COLW, 70), color: t.ink }));
    const num = fmtN(d.diff);
    const size = fitAnton(env, num, 360, 663);
    ops.push(anton({ x: MX + 14, y: 361, text: num, size, color: t.ink }));
    const lx = MX + aw(env, num, size) + 48;
    const unit = `${d.unit.toUpperCase()}.`;
    ops.push(anton({ x: lx, y: 628, text: unit, size: fitAnton(env, unit, SW - MX - lx, 142, 40), color: t.ink }));
    ops.push(...paragraph(env, `${d.winner.name} beat ${d.runnerUp.name} at ${d.game.name} by ${d.diff} ${d.unit} on ${dm(d.date)}.`, { x: lx, y: 770, size: 56, color: t.ink, box: SW - MX - lx, lh: 60 }).ops);
    ops.push({ t: "rect", x: MX, y: 1050, w: COLW, h: 470, r: 80, fill: INK });
    const rows: [WPlayer, number][] = [[d.winner, 740], [d.runnerUp, 740 - 40]];
    rows.forEach(([p, len], i) => {
      const y = 1165 + i * 162;
      ops.push({ t: "rect", x: 108, y: y - 9, w: len, h: 18, r: 9, fill: p.color });
      ops.push(...playerDot(p, 108 + len + 4, y, 57, { stroke: INK, strokeWidth: 0 }));
      ops.push({ t: "rect", x: 108, y: y + 63, w: 864, h: 3, fill: "#3A3935" });
    });
    ops.push(anton({ x: 108, y: 1430, text: `${d.game.name.toUpperCase()} · ${dm(d.date).toUpperCase()} · FINAL SCORE`, size: fitAnton(env, `${d.game.name.toUpperCase()} · ${dm(d.date).toUpperCase()} · FINAL SCORE`, 620, 38, 18, 3), color: MUTED, ls: 3 }));
    ops.push(star(880, 1490, 160, THEME.lime, { points: 9, inner: 0.62, rot: -8, stroke: INK, strokeWidth: 6 }));
    ["CLOSEST", "EVER"].forEach((l, i) => ops.push(anton({ x: 740, w: 280, align: "center", y: 1425 + i * 56, text: l, size: 52, color: INK, rot: -8, pivot: [880, 1490] })));
    return ops;
  },
};

/** G06 Hardest day */
export const g06: StoryDef<G06> = {
  bg: INK, alts: [NAVY, "#4D5232"],
  build(d, env, t) {
    const ops: Op[] = wavyLines(990, 1900, `${CREAM}14`, { gap: 90, amp: 24, thick: 12 });
    ops.push(anton({ x: MX, y: 262, text: "HARDEST DAY", size: 74, color: t.ink }));
    const date = dm(d.date).toUpperCase();
    ops.push(anton({ x: MX + 6, y: 352, text: date, size: fitAnton(env, date, COLW, 330), color: THEME.hot }));
    const line = d.allFailed ? `Everyone failed ${d.game.name}.${d.game.slug === "connections" ? " Four groups. Zero survivors." : " Not one survivor."}` : `${d.game.name} took down ${d.failed} of ${d.results}. A rough one.`;
    ops.push(...paragraph(env, line, { y: 703, size: 56, color: t.ink, box: 900, lh: 64 }).ops);
    d.rows.slice(0, 6).forEach((r, i) => {
      const x = MX + (i % 3) * 336;
      const y = 930 + Math.floor(i / 3) * 321;
      ops.push({ t: "rect", x, y, w: 288, h: 285, r: 62, fill: "#1C1C1B" });
      ops.push(disc(x + 144, y + 100, 70, `${r.player.color}88`, "#1C1C1B", 6));
      ops.push(anton({ x, w: 288, align: "center", y: y + 100 - 30, text: r.player.initials.toUpperCase(), size: 70, color: "#121212AA" }));
      if (r.failed) ops.push(...crossOut(x + 144, y + 100, 120, THEME.hot, 14));
      ops.push(anton({ x, w: 288, align: "center", y: y + 190, text: r.text.replace(" / ", " / "), size: 60, color: t.ink, ls: 3 }));
    });
    const rowsN = Math.min(6, d.rows.length);
    const fy = 930 + Math.ceil(rowsN / 3) * 321 + 20;
    ops.push(anton({ x: MX, y: fy, text: `${d.players} ${plural(d.players, "PLAYER")} · ${d.failed} ${plural(d.failed, "FAIL")}`, size: 56, color: THEME.hot, ls: 2 }));
    return ops;
  },
};

/** G07 Rivalry of the year */
export const g07: StoryDef<G07> = {
  bg: THEME.hot, alts: [THEME.orange, THEME.violet, THEME.teal],
  build(d, env, t) {
    const ops: Op[] = checker(-150, 1180, 1400, 760, 150, tint(t, 0.16), -8);
    ops.push(anton({ x: MX, y: 262, text: "RIVALRY OF THE YEAR", size: fitAnton(env, "RIVALRY OF THE YEAR", COLW, 74), color: t.ink }));
    ops.push(anton({ x: MX, y: 338, text: "TONIGHT · THE GROUP CHAT ARENA", size: fitAnton(env, "TONIGHT · THE GROUP CHAT ARENA", COLW, 40, 20, 5), color: CREAM, ls: 5 }));
    const A = heroName(env, d.a.name, COLW, 289, 80);
    const B = heroName(env, d.b.name, COLW, 289, 80);
    // Both names, the VS badge and the score panel share the space between y 400 and 1190.
    let size = Math.min(A.size, B.size);
    const stackH = (s: number) => [d.a.name, d.b.name].reduce((h, n) => { const k = heroName(env, n, COLW, s, 60).lines.length; return h + k * s * 0.858 + (k - 1) * s * 0.06; }, 0);
    while (size > 60 && 400 + stackH(size) + 164 + 28 > 1190) size -= 2;
    const la = heroName(env, d.a.name, COLW, size, 60).lines;
    const lb = heroName(env, d.b.name, COLW, size, 60).lines;
    const near = (a: string, b: string) => { const h = (x: string) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16)); const [p, q] = [h(a), h(b)]; return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 110; };
    const sa = stackLines(la, { x: MX + 6, y: 400, size, color: near(d.a.color, t.bg) ? INK : d.a.color, gap: size * 0.06 });
    ops.push(...sa.ops);
    const yb = sa.bottom + 164;
    ops.push(...stackLines(lb, { x: MX + 6, y: yb, size, color: INK, gap: size * 0.06 }).ops);
    ops.push(disc(540, sa.bottom + 82, 96, INK));
    ops.push(anton({ x: 440, w: 200, align: "center", y: sa.bottom + 82 - 38, text: "VS", size: 90, color: THEME.lime }));
    const by = Math.max(yb + (lb.length * size * 0.858 + (lb.length - 1) * size * 0.06) + 28, 1060);
    const cy = Math.min(by, 1190);
    ops.push({ t: "rect", x: MX, y: cy, w: COLW, h: 280, r: 70, fill: INK });
    ops.push(...playerDot(d.a, 159, cy + 100, 48, { stroke: INK, strokeWidth: 0 }));
    ops.push(...playerDot(d.b, 921, cy + 100, 48, { stroke: INK, strokeWidth: 0 }));
    ops.push(anton({ x: 236, y: cy + 50, text: String(d.aWins), size: 120, color: d.a.color }));
    const bw = aw(env, String(d.bWins), 120);
    ops.push(anton({ x: 855 - bw, y: cy + 50, text: String(d.bWins), size: 120, color: d.b.color }));
    ops.push(anton({ x: 360, w: 360, align: "center", y: cy + 84, text: "HEAD-TO-HEAD DAYS", size: 36, color: "#948F84", ls: 3 }));
    const n = d.shared;
    const pitch = 864 / n;
    for (let i = 0; i < n; i++) {
      const col = i < d.aWins ? d.a.color : i < d.aWins + d.level ? "#5B574F" : d.b.color;
      ops.push({ t: "rect", x: 108 + i * pitch, y: cy + 196, w: Math.max(4, pitch - 6), h: 48, r: Math.min(8, pitch / 2), fill: col });
    }
    const diff = Math.abs(d.aWins - d.bWins);
    const text = `${n} days. ${diff === 0 ? "Dead level." : diff === 1 ? "One win apart." : `${diff} wins apart.`} Neither will admit it.`;
    ops.push(...paragraph(env, text, { y: cy + 340, size: 56, color: t.ink, box: 900, maxLines: 2, lh: 60, weight: 600 }).ops);
    return ops;
  },
};

const SHAPES = ["circle", "hex", "square", "star", "arch", "tri"] as const;

/** G08 Awards */
export const g08: StoryDef<G08> = {
  bg: THEME.violet, alts: [THEME.pink, THEME.sky, THEME.teal],
  build(d, env, t) {
    const ops: Op[] = [disc(900, 100, 600, tint(t, 0.12))];
    ops.push(anton({ x: MX, y: 262, text: "THE AWARDS", size: 74, color: t.ink }));
    ops.push(anton({ x: MX + 4, y: 338, text: "EVERYONE WINS.", size: fitAnton(env, "EVERYONE WINS.", COLW, 125), color: t.ink }));
    ops.push(body({ x: MX, y: 465, text: "Sort of. One trophy each, no refunds.", size: 56, color: t.ink }));
    const list = d.awards.slice(0, 14);
    const compact = list.length > 6;
    const ch = compact ? Math.min(150, Math.floor(1090 / Math.ceil(list.length / 2)) - 24) : 300;
    list.forEach((a, i) => {
      const x = i % 2 === 0 ? MX : 552;
      const y = 570 + Math.floor(i / 2) * (ch + 24);
      ops.push({ t: "rect", x, y, w: 468, h: ch, r: 60, fill: CREAM });
      const sz = compact ? ch * 0.7 : 130;
      const cx = x + 28 + sz / 2;
      const cy = compact ? y + ch / 2 : y + 28 + sz / 2;
      const shape = SHAPES[i % SHAPES.length];
      const col = a.player.color;
      if (shape === "circle") ops.push(disc(cx, cy, sz / 2, col, INK, 7));
      else if (shape === "hex") ops.push(hexagon(cx, cy, sz / 2, col, INK, 7));
      else if (shape === "square") ops.push({ t: "rect", x: cx - sz / 2, y: cy - sz / 2, w: sz, h: sz, r: sz * 0.28, fill: col, stroke: INK, strokeWidth: 7 });
      else if (shape === "star") ops.push(star(cx, cy, sz / 2, col, { points: 9, inner: 0.62, stroke: INK, strokeWidth: 6 }));
      else if (shape === "arch") ops.push(arch(cx - sz / 2, cy - sz / 2, sz, sz, col), { t: "rect", x: cx - sz / 2, y: cy + sz / 2 - 6, w: sz, h: 6, fill: INK });
      else ops.push({ t: "path", points: [[cx, cy - sz / 2], [cx + sz / 2, cy + sz * 0.42], [cx - sz / 2, cy + sz * 0.42]], fill: col, stroke: INK, strokeWidth: 7 });
      ops.push(anton({ x: cx - sz / 2, w: sz, align: "center", y: cy - sz * 0.2, text: a.player.initials.toUpperCase(), size: sz * 0.42, color: INK }));
      const tx = compact ? x + 28 + sz + 18 : x + 30;
      const box = compact ? 468 - (tx - x) - 20 : 408;
      const ty = compact ? y + ch / 2 - 40 : y + 170;
      ops.push(anton({ x: tx, y: ty, text: a.title.toUpperCase(), size: fitAnton(env, a.title.toUpperCase(), box, compact ? 40 : 50, 20), color: INK }));
      const why = ellipsizeSp(env, a.why, box, compact ? 34 : 44);
      ops.push(body({ x: tx, y: ty + (compact ? 52 : 60), text: why, size: compact ? 34 : 44, color: INK }));
    });
    return ops;
  },
};

const ellipsizeSp = (env: { m: { spline: (t: string, s: number) => number } }, text: string, box: number, size: number): string => {
  if (env.m.spline(text, size) <= box) return text;
  let s = text;
  while (s.length > 1 && env.m.spline(`${s}…`, size) > box) s = s.slice(0, -1).trimEnd();
  return `${s}…`;
};

/** G09 Group summary */
export const g09: StoryDef<G09> = {
  bg: THEME.lime, alts: [THEME.sky, THEME.orange, THEME.pink],
  build(d, env, t) {
    const ops: Op[] = [disc(1000, 1600, 640, tint(t, 0.1))];
    ops.push(anton({ x: MX, y: 236, text: "THE GROUP · 1 NOV - 31 DEC 2026", size: fitAnton(env, "THE GROUP · 1 NOV - 31 DEC 2026", COLW, 44, 20, 8), color: t.ink, ls: 8 }));
    const champ = d.champions[0];
    if (champ) {
      ops.push(...playerDot(champ, 157, 412, 98, { strokeWidth: 8 }));
      ops.push(anton({ x: 292, y: 305, text: d.champions.length > 1 ? "JOINT CHAMPIONS" : "CHAMPION", size: 38, color: t.ink, ls: 6 }));
      // The row is 160px tall: one line when it can stay big, else two small ones.
      const names = and(d.champions.map((c) => c.name.toUpperCase()));
      const one = fitAnton(env, names, 728, 177, 1);
      const hero = one >= 84 ? { lines: [names], size: one } : heroName(env, names, 728, 88, 40);
      const heroH = hero.lines.length * hero.size * 0.858 + (hero.lines.length - 1) * hero.size * 0.06;
      ops.push(...stackLines(hero.lines, { x: 292, y: 360 + (152 - heroH) / 2, size: hero.size, color: t.ink, gap: hero.size * 0.06 }).ops);
    } else ops.push(anton({ x: MX, y: 330, text: "NO CHAMPION YET", size: 120, color: t.ink }));
    const line = (y: number) => ops.push({ t: "rect", x: MX, y, w: COLW, h: 6, fill: INK });
    line(540);
    if (d.topGame) {
      ops.push(...gameTile(d.topGame.slug, MX, 580, 108));
      ops.push(anton({ x: 198, y: 612, text: "GAME OF THE YEAR", size: 40, color: t.ink, ls: 6 }));
      const gn = d.topGame.name.toUpperCase();
      const gs = fitAnton(env, gn, 440, 78, 0) < 34 ? d.topGame.short.toUpperCase() : gn;
      ops.push(anton({ x: 560, w: 460, align: "right", y: 598, text: gs, size: fitAnton(env, gs, 440, 78, 20), color: t.ink }));
    }
    line(724);
    const cols: [string, string][] = [[fmtN(d.results), "RESULTS"], [String(d.days), "DAYS"], [String(d.games), "GAMES"], [fmtN(d.results * 0 + 0), ""]];
    cols.pop();
    const xs = [MX, 306, 552, 798];
    const stats: [string, string][] = [[fmtN(d.results), "RESULTS"], [String(d.days), "DAYS"], [String(d.games), "GAMES"]];
    stats.forEach(([n, l], i) => {
      ops.push(anton({ x: xs[i], y: 758, text: n, size: fitAnton(env, n, 230, 86), color: t.ink }));
      ops.push(anton({ x: xs[i], y: 850, text: l, size: 36, color: t.ink, ls: 4 }));
    });
    const list = d.awards.slice(0, 8);
    list.forEach((a, i) => {
      const x = i % 2 === 0 ? MX : 550;
      const y = 955 + Math.floor(i / 2) * 144;
      ops.push({ t: "rect", x, y, w: 470, h: 126, r: 63, fill: INK });
      ops.push(...playerDot(a.player, x + 63, y + 63, 38, { stroke: INK, strokeWidth: 0 }));
      ops.push(anton({ x: x + 126, y: y + 45, text: ellipsize(env, a.title.toUpperCase(), 330, 44), size: 44, color: CREAM }));
    });
    const sy = 955 + Math.ceil(list.length / 2) * 144 + 20;
    if (sy + 240 <= 1730) {
      ops.push({ t: "rect", x: 290, y: sy, w: 660, h: 210, r: 50, fill: THEME.pink, stroke: INK, strokeWidth: 7, rot: 3, pivot: [620, sy + 105] });
      ops.push(anton({ x: 330, y: sy + 40, text: "SAME TIME NEXT YEAR?", size: 60, color: INK, rot: 3, pivot: [620, sy + 105] }));
      ops.push(body({ x: 330, y: sy + 125, text: "See you in 2027. Bring snacks.", size: 44, color: INK, rot: 3, pivot: [620, sy + 105] }));
    }
    return ops;
  },
};

void MEDAL_ICON; void pillText;
