import type { GameSpecial } from "../analytics/cards";
import type { Op } from "./render";
import { S } from "./layout";
import { THEME } from "./theme";
import { playerCircle, type MeasureFn } from "./primitives";

/**
 * Game-card special slot (handover section 6): one renderer per GameSpecial kind, drawn straight onto
 * the card background in a 484 x ~150 box (design units). Returned ops are in export pixels.
 */

export interface SlotMeasure {
  anton: MeasureFn;
  spline: MeasureFn;
}

export interface SlotBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const SLOT_H = 150;
/** Kinds that leave the 4th cell of the row free for the record burst. */
export const burstFitsBeside = (kind: GameSpecial["kind"]) => kind !== "roundRings" && kind !== "yearsOff";

const INK = THEME.bg;
const SOFT = "#12121247";
const TRACK = "#5F8DB9";
const R = (n: number) => n * S;
const HERO_DY = 0.145;

function t(o: {
  x: number; top: number; lh: number; text: string; size: number; color: string; font?: "anton" | "spline"; weight?: number;
  ls?: number; align?: "left" | "right" | "center"; w?: number;
}): Op {
  return {
    t: "text", x: R(o.x), top: R(o.top), lh: R(o.lh), text: o.text, size: R(o.size), weight: o.weight ?? 400,
    font: o.font ?? "anton", color: o.color, ls: R(o.ls ?? 0), ...(o.align ? { align: o.align, w: R(o.w ?? 0) } : {}),
  };
}

/** Anton numeral/caps centred in a box: line box is 0.88 x size with the cap-top nudge. */
const anton = (x: number, cy: number, text: string, size: number, color: string, align: "left" | "center" | "right" = "left", w = 0, ls = 0): Op => {
  const lh = size * 0.88;
  return t({ x, top: cy - lh / 2 + size * HERO_DY, lh, text, size, color, align, w, ls });
};

const label = (box: SlotBox, text: string): Op => t({ x: box.x, top: box.y, lh: 14, text: text.toUpperCase(), size: 12, color: INK, ls: 2 });

function arc(cx: number, cy: number, r: number, thickness: number, f: number, color: string): Op[] {
  const base = { t: "arc" as const, cx: R(cx), cy: R(cy), r: R(r), thickness: R(thickness) };
  const ops: Op[] = [{ ...base, start: 0, end: 1, color: TRACK }];
  if (f > 0) ops.push({ ...base, start: 0, end: Math.min(1, f), color });
  return ops;
}

function bars(
  box: SlotBox,
  items: Array<{ label: string; value: number; text?: string }>,
  topIndex: number,
  colors?: (i: number) => string | undefined,
): Op[] {
  const ops: Op[] = [];
  const n = items.length;
  const cell = box.w / n;
  const bw = Math.min(46, cell * 0.78);
  const labelY = box.y + box.h - 7;
  const baseY = box.y + box.h - 20;
  const top = box.y + 36;
  const max = Math.max(1, ...items.map((i) => i.value));
  items.forEach((it, i) => {
    const cx = box.x + cell * i + cell / 2;
    const bh = it.value > 0 ? Math.max(8, ((baseY - top) * it.value) / max) : 4;
    const fill = colors?.(i) ?? (i === topIndex && it.value > 0 ? INK : SOFT);
    ops.push({ t: "rect", x: R(cx - bw / 2), y: R(baseY - bh), w: R(bw), h: R(bh), r: R(Math.min(5, bh / 2)), fill });
    ops.push(anton(cx - cell / 2, baseY - bh - 9, it.text ?? String(it.value), 12, INK, "center", cell));
    ops.push(anton(cx - cell / 2, labelY, it.label, 11, INK, "center", cell, 0.5));
  });
  return ops;
}

function rings(
  box: SlotBox, items: Array<{ label: string; pct: number }>, cells: number, colors: (i: number) => string, weakest: number | null, size: number, m: SlotMeasure, center = false,
): Op[] {
  const ops: Op[] = [];
  const cell = box.w / cells;
  const d = Math.min(size, cell - 14, box.h - 52);
  const thick = Math.max(8, d * 0.15);
  items.forEach((it, i) => {
    const cx = box.x + cell * i + (center ? cell / 2 : d / 2);
    const cy = box.y + 24 + d / 2;
    ops.push(...arc(cx, cy, d / 2, thick, it.pct / 100, i === weakest ? THEME.hot : colors(i)));
    const txt = `${it.pct}%`;
    const fs = Math.min(d * 0.28, ((d - thick * 2) * 0.82) / Math.max(0.01, m.anton(txt, 100) / 100));
    ops.push(anton(cx - d / 2, cy, txt, fs, INK, "center", d));
    ops.push(center ? anton(cx - cell / 2, cy + d / 2 + 14, it.label, 11, INK, "center", cell, 0.5) : anton(cx - d / 2, cy + d / 2 + 14, it.label, 11, INK, "left", cell, 0.5));
  });
  return ops;
}


/** Chainle square colours (G best). */
const LINK_FILL: Record<string, string> = { G: "#5CC8B0", Y: "#FFD93D", O: "#FF8A3D", R: THEME.hot, W: THEME.cream };

/** Rows of a player slot: up to 4 below the label, 26 design px apart. */
const ROW_PITCH = 26;
const ROW_TOP = 28;
const MAX_ROWS = 4;

function avatar(x: number, cy: number, r: { color: string; initial: string }, d = 20): Op[] {
  return playerCircle({ x, y: cy - d / 2, d, color: r.color, initial: r.initial, bg: THEME.sky, ink: INK });
}

function link(x: number, cy: number, fill: string, w = 24, h = 13): Op {
  return { t: "rect", x: R(x), y: R(cy - h / 2), w: R(w), h: R(h), r: R(h / 2), fill, stroke: INK, strokeWidth: R(2) };
}

function solvedDot(x: number, cy: number, solved: boolean, d = 10): Op {
  return solved
    ? { t: "circle", x: R(x), y: R(cy - d / 2), d: R(d), fill: THEME.lime, stroke: INK, strokeWidth: R(1.5) }
    : { t: "circle", x: R(x), y: R(cy - d / 2), d: R(d), fill: "transparent", stroke: INK, strokeWidth: R(1.5) };
}

export function specialOps(
  sp: GameSpecial, box: SlotBox, o: { cells?: number; gameShort: string; m: SlotMeasure },
): Op[] {
  const { m } = o;
  switch (sp.kind) {
    case "attempts": {
      const total = sp.bars.reduce((a, b) => a + b.count, 0);
      return [
        label(box, `Group guess distribution · ${total} games`),
        ...bars(box, sp.bars.map((b) => ({ label: b.label, value: b.count })), sp.topIndex),
      ];
    }
    case "maptapRings": {
      const cells = o.cells ?? 3;
      const colors = [THEME.lime, THEME.orange, THEME.hot];
      return [label(box, "Accuracy by difficulty · group avg % of max"), ...rings(box, sp.rings, cells, (i) => colors[i % 3], null, 104, m)];
    }
    case "roundRings":
      return [label(box, "Each round · group avg % of max"), ...rings(box, sp.rings, sp.rings.length, () => INK, sp.weakest, 84, m, true)];
    case "yearsOff": {
      const items = sp.rounds.map((r) => ({ label: r.label, value: r.avgYearsOff, text: `${Math.round(r.avgYearsOff)}y` }));
      return [
        label(box, "Each round · group avg years off"),
        ...bars(box, items, sp.weakest, (i) => (i === sp.weakest ? THEME.hot : INK)),
      ];
    }
    case "connections": {
      const total = sp.mistakes.reduce((a, b) => a + b.count, 0);
      const boxW = Math.min(140, box.w * 0.36);
      const barBox = { ...box, w: box.w - boxW - 16 };
      const topIndex = sp.mistakes.reduce((bi, b, i, a) => (b.count > a[bi].count ? i : bi), 0);
      const ops: Op[] = [
        label(box, `Mistakes per game · ${total} games`),
        ...bars(barBox, sp.mistakes.map((b) => ({ label: b.label, value: b.count })), topIndex),
      ];
      const bx = box.x + box.w - boxW;
      const by = box.y + 24;
      const bh = box.h - 24;
      ops.push({ t: "rect", x: R(bx), y: R(by), w: R(boxW), h: R(bh), r: R(14), fill: INK });
      ops.push(t({ x: bx + 14, top: by + 12, lh: 14, text: "PURPLE FIRST", size: 11, color: THEME.violet, ls: 1 }));
      ops.push(anton(bx + 14, by + 12 + 14 + 32, String(sp.purpleFirst.count), 52, THEME.text));
      const who = sp.purpleFirst.top ? `times, mostly ${sp.purpleFirst.top}` : "times";
      ops.push(t({ x: bx + 14, top: by + bh - 28, lh: 16, text: who, size: 12, weight: 600, font: "spline", color: THEME.text }));
      return ops;
    }
    case "distribution": {
      const items = sp.bars.map((b) => ({ label: b.label, value: b.count }));
      const colors: Array<string | undefined> = sp.bars.map(() => undefined);
      if (sp.unsolved > 0) {
        items.push({ label: "UNSOLVED", value: sp.unsolved });
        colors.push(THEME.hot);
      }
      const total = items.reduce((a, b) => a + b.value, 0);
      return [
        label(box, `${sp.title} · ${total}`),
        ...bars(box, items, sp.topIndex, (i) => colors[i]),
      ];
    }
    case "pbLadder": {
      const ops: Op[] = [label(box, `Personal best ladder · ${o.gameShort}`)];
      const rows = sp.entries.slice(0, 3);
      const pitch = Math.min(40, (box.h - 26) / Math.max(1, rows.length));
      rows.forEach((e, i) => {
        const cy = box.y + 26 + pitch * i + pitch / 2;
        ops.push(anton(box.x, cy, String(i + 1), 20, i === 0 ? INK : "#12121299"));
        ops.push(...playerCircle({ x: box.x + 30, y: cy - 13, d: 26, color: e.color, initial: e.initial, bg: THEME.sky, ink: INK }));
        ops.push(t({ x: box.x + 64, top: cy - 11, lh: 22, text: e.name, size: 16, weight: 600, font: "spline", color: INK }));
        const dt = new Date(`${e.date}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
        ops.push(anton(box.x + box.w - 150, cy, e.value, 26, INK, "right", 150));
        ops.push(t({ x: box.x + box.w - 150 - 120 - 14, top: cy - 9, lh: 18, text: dt, size: 12, weight: 600, font: "spline", color: "#121212B3", align: "right", w: 120 }));
      });
      return ops;
    }
    case "crumbRace": {
      const ops: Op[] = [label(box, "Pieces needed · fewer is better")];
      const n = Math.max(1, sp.rounds.length);
      const gap = 14;
      const colW = (box.w - gap * (n - 1)) / n;
      sp.rounds.forEach((rd, ci) => {
        const cx = box.x + ci * (colW + gap);
        ops.push(anton(cx, box.y + ROW_TOP - 2, rd.label, 11, INK, "left", colW, 0.5));
        rd.rows.slice(0, MAX_ROWS).forEach((r, ri) => {
          const cy = box.y + ROW_TOP + 14 + ri * (ROW_PITCH - 3);
          ops.push(...avatar(cx, cy, r, 18));
          const avail = colW - 18 - 6 - 6 - 10;
          const sq = Math.max(4, Math.min(8, avail / Math.max(1, r.pieces) - 2));
          for (let i = 0; i < r.pieces; i++) {
            ops.push({ t: "rect", x: R(cx + 24 + i * (sq + 2)), y: R(cy - sq / 2), w: R(sq), h: R(sq), r: R(1.5), fill: INK });
          }
          ops.push(solvedDot(cx + 24 + r.pieces * (sq + 2) + 4, cy, r.solved));
        });
      });
      return ops;
    }
    case "chainRows": {
      const ops: Op[] = [label(box, `Link strength · ${sp.rounds} rounds`)];
      sp.rows.slice(0, MAX_ROWS).forEach((r, i) => {
        const cy = box.y + ROW_TOP + 11 + i * ROW_PITCH;
        ops.push(...avatar(box.x, cy, r));
        const lw = Math.min(28, (box.w - 200) / Math.max(1, sp.rounds) - 4);
        for (let k = 0; k < sp.rounds; k++) ops.push(link(box.x + 30 + k * (lw + 4), cy, LINK_FILL[r.squares[k]] ?? THEME.cream, lw));
        ops.push(anton(box.x + box.w - 120, cy, r.total.toLocaleString("en-US"), 22, INK, "right", 120));
      });
      return ops;
    }
    case "paintRows": {
      const ops: Op[] = [label(box, "Closest try · out of 100")];
      const trackW = box.w - 30 - 44 - 110;
      sp.rows.slice(0, MAX_ROWS).forEach((r, i) => {
        const cy = box.y + ROW_TOP + 11 + i * ROW_PITCH;
        ops.push(...avatar(box.x, cy, r));
        ops.push({ t: "rect", x: R(box.x + 30), y: R(cy - 5), w: R(trackW), h: R(10), r: R(5), fill: SOFT });
        ops.push({ t: "rect", x: R(box.x + 30), y: R(cy - 5), w: R(Math.max(10, (trackW * Math.min(100, r.best)) / 100)), h: R(10), r: R(5), fill: INK });
        ops.push(anton(box.x + 30 + trackW + 8, cy, String(r.best), 18, INK, "left", 36));
        ops.push(anton(box.x + box.w - 110, cy, `${r.total} / 300`, 18, INK, "right", 110));
      });
      return ops;
    }
    case "langleRows": {
      const ops: Op[] = [label(box, "Hardest level · guesses")];
      sp.rows.slice(0, MAX_ROWS).forEach((r, i) => {
        const cy = box.y + ROW_TOP + 11 + i * ROW_PITCH;
        ops.push(...avatar(box.x, cy, r));
        for (let k = 1; k <= 5; k++) {
          const on = k <= r.level;
          const bx = box.x + 30 + (k - 1) * 34;
          ops.push({ t: "rect", x: R(bx), y: R(cy - 9), w: R(30), h: R(18), r: R(6), fill: on ? INK : "transparent", ...(on ? {} : { stroke: SOFT, strokeWidth: R(1.5) }) });
          ops.push(anton(bx, cy, `L${k}`, 11, on ? THEME.cream : "#12121299", "center", 30, 0.5));
        }
        ops.push(anton(box.x + box.w - 150, cy, `${r.guesses === null ? "X" : r.guesses}/6 · ${r.accuracy}%`, 18, INK, "right", 150));
      });
      return ops;
    }
    case "composite": {
      const ops: Op[] = [label(box, "Which sub-game carried the week")];
      const palette = [THEME.lime, THEME.cream, THEME.orange, THEME.violet, THEME.pink];
      const by = box.y + 40;
      const bh = 40;
      const total = sp.parts.reduce((a, p) => a + p.value, 0) || 1;
      let x = box.x;
      sp.parts.forEach((p, i) => {
        const w = i === sp.parts.length - 1 ? box.x + box.w - x : (box.w * p.value) / total;
        const rr = R(10);
        const first = i === 0;
        const last = i === sp.parts.length - 1;
        ops.push({ t: "rect", x: R(x), y: R(by), w: R(w), h: R(bh), r: [first ? rr : 0, last ? rr : 0, last ? rr : 0, first ? rr : 0], fill: palette[i % palette.length] });
        if (i > 0) ops.push({ t: "rect", x: R(x), y: R(by), w: R(2), h: R(bh), fill: THEME.sky });
        const txt = `${p.label} ${p.pct}%`;
        const size = 10;
        if (w >= m.anton(txt, size) + 14) ops.push(anton(x, by + bh / 2, txt, size, INK, "center", w, 0.5));
        x += w;
      });
      const cap = sp.carried ? `${sp.carried.name} carried ${sp.carried.pct}% of the points.` : "Points were shared across the sub-games.";
      ops.push(t({ x: box.x, top: by + bh + 16, lh: 20, text: cap, size: 15, weight: 600, font: "spline", color: INK }));
      return ops;
    }
  }
}
