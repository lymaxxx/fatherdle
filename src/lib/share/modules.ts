import type { Op } from "./render";
import type { ResultModule, ResultModuleData, ConnectionsColour, ModuleTag } from "../analytics/cards";
import { S, formatNumber } from "./layout";
import { THEME } from "./theme";
import { pill as pillPrimitive, tag as tagPrimitive, type MeasureFn } from "./primitives";

/**
 * Result modules for the Today card (handover §5). Each module is a 64-design-px tall visual
 * (bottom aligned) with one Anton label under it and an optional tag beside the label.
 * All inputs are design units (540x675); returned ops are export pixels.
 */

export const VISUAL_H = 64;
export const LABEL_H = 14;
export const LABEL_GAP = 14;
export const MODULE_H = VISUAL_H + LABEL_GAP + LABEL_H;

const LABEL_LS = 1.5;
const defaultAnton: MeasureFn = (t, s) => t.length * 0.42 * s;

const TAG_FILL: Record<ModuleTag, string> = {
  "NEW BEST": THEME.pink,
  FAIL: THEME.hot,
  UNSOLVED: THEME.hot,
  "PURPLE FIRST": THEME.violet,
};

const CONNECTIONS_FILL: Record<ConnectionsColour, string> = {
  yellow: THEME.lime,
  green: THEME.teal,
  blue: THEME.sky,
  purple: THEME.violet,
};

export interface ModuleMeasure {
  anton: MeasureFn;
}

type Visual = { w: number; ops: (x: number, bottom: number) => Op[] };

const R = (n: number) => n * S;

type Radius = number | [number, number, number, number];
function rect(x: number, y: number, w: number, h: number, fill: string, r: Radius = 3, extra: Partial<Extract<Op, { t: "rect" }>> = {}): Op {
  const rr: Radius = Array.isArray(r) ? (r.map(R) as [number, number, number, number]) : R(r);
  return { t: "rect", x: R(x), y: R(y), w: R(w), h: R(h), r: rr, fill, ...extra };
}

function antonText(x: number, top: number, w: number, lh: number, text: string, size: number, color: string, align: "left" | "center" | "right" = "center", ls = 0): Op {
  return { t: "text", x: R(x), w: R(w), align, top: R(top), lh: R(lh), text, size: R(size), weight: 400, font: "anton", color, ls: R(ls) };
}

const bars = (
  values: number[],
  o: { max: number; minH: number; maxH: number; w: number; gap: number; color: (v: number, i: number) => string; label: (v: number) => string; labelSize?: number },
): Visual => {
  const n = values.length;
  const w = n * o.w + (n - 1) * o.gap;
  return {
    w,
    ops: (x, bottom) =>
      values.flatMap((v, i): Op[] => {
        const h = o.minH + Math.max(0, Math.min(1, o.max > 0 ? v / o.max : 0)) * (o.maxH - o.minH);
        const bx = x + i * (o.w + o.gap);
        const ls = o.labelSize ?? 9;
        return [
          rect(bx, bottom - h, o.w, h, o.color(v, i), o.w / 2),
          antonText(bx - o.gap / 2 - 2, bottom - h - ls - 4, o.w + o.gap + 4, ls + 2, o.label(v), ls, THEME.muted, "center"),
        ];
      }),
  };
};

function wordleVisual(d: Extract<ResultModuleData, { kind: "wordle" }>): Visual | null {
  const rows = d.rows.slice(0, 6);
  if (!rows.length) return null;
  const sq = rows.length >= 6 ? 9 : 14;
  const gap = rows.length >= 6 ? 3 : 4;
  const cols = Math.max(5, ...rows.map((r) => r.length));
  const w = cols * sq + (cols - 1) * gap;
  const fill = (c: string) => (c === "g" ? THEME.lime : c === "y" ? THEME.olive : THEME.surface2);
  return {
    w,
    ops: (x, bottom) => {
      const top = bottom - (rows.length * sq + (rows.length - 1) * gap);
      return rows.flatMap((row, ri) =>
        Array.from({ length: cols }, (_, ci) => rect(x + ci * (sq + gap), top + ri * (sq + gap), sq, sq, fill(row[ci] ?? "x"), sq * 0.22)),
      );
    },
  };
}

function attemptsVisual(d: Extract<ResultModuleData, { kind: "attempts" }>): Visual {
  const n = d.max || 6;
  const sw = 14;
  const gap = 5;
  const h = 38;
  return {
    w: n * sw + (n - 1) * gap,
    ops: (x, bottom) =>
      Array.from({ length: n }, (_, i): Op => {
        const bx = x + i * (sw + gap);
        const used = d.solved ? i < (d.guesses ?? n) : true;
        if (!used) return rect(bx, bottom - h, sw, h, "transparent", 4, { stroke: THEME.line, strokeWidth: R(1.5) });
        const solvedSlot = d.solved && d.guesses !== null && i === d.guesses - 1;
        return rect(bx, bottom - h, sw, h, solvedSlot ? THEME.lime : THEME.hot, 4);
      }),
  };
}

function connectionsVisual(d: Extract<ResultModuleData, { kind: "connections" }>): Visual {
  const pw = 18;
  const ph = 10;
  const gap = 4;
  const pitch = 19;
  const numW = 14;
  const w = numW + 4 * pw + 3 * gap;
  return {
    w,
    ops: (x, bottom) => {
      const top = bottom - (3 * pitch + ph);
      return Array.from({ length: 4 }, (_, r) => {
        const colour = d.solveOrder[r] ? CONNECTIONS_FILL[d.solveOrder[r]] : THEME.surface2;
        const y = top + r * pitch;
        return [
          antonText(x, y - 1, 10, ph + 2, String(r + 1), 9, THEME.muted, "left"),
          ...Array.from({ length: 4 }, (_, c) => rect(x + numW + c * (pw + gap), y, pw, ph, colour, ph / 2)),
        ];
      }).flat();
    },
  };
}

function strandsVisual(d: Extract<ResultModuleData, { kind: "strands" }>): Visual | null {
  if (!d.dots.length) return null;
  const perRow = 6;
  const cell = 14;
  const cols = Math.min(perRow, d.dots.length);
  const rows = Math.ceil(d.dots.length / perRow);
  const w = cols * cell;
  return {
    w,
    ops: (x, bottom) => {
      const top = bottom - rows * cell;
      return d.dots.map((k, i): Op => {
        const cx = x + (i % perRow) * cell + cell / 2;
        const cy = top + Math.floor(i / perRow) * cell + cell / 2;
        const dia = k === "spangram" ? 14 : 8;
        const base = { t: "circle" as const, x: R(cx - dia / 2), y: R(cy - dia / 2), d: R(dia) };
        if (k === "hint") return { ...base, fill: "transparent", stroke: THEME.muted, strokeWidth: R(1.5) };
        return { ...base, fill: k === "spangram" ? THEME.lime : THEME.sky };
      });
    },
  };
}

function catfishingVisual(d: Extract<ResultModuleData, { kind: "catfishing" }>): Visual {
  const total = d.of || 10;
  const perRow = Math.ceil(total / 2);
  const dia = 14;
  const gap = 5;
  const w = perRow * dia + (perRow - 1) * gap;
  return {
    w,
    ops: (x, bottom) => {
      const top = bottom - (2 * dia + gap);
      return Array.from({ length: total }, (_, i): Op => ({
        t: "circle",
        x: R(x + (i % perRow) * (dia + gap)),
        y: R(top + Math.floor(i / perRow) * (dia + gap)),
        d: R(dia),
        fill: i < d.correct ? THEME.lime : THEME.surface2,
      }));
    },
  };
}

function ringVisual(frac: number, centre: string, color: string): Visual {
  const r = VISUAL_H / 2;
  return {
    w: r * 2,
    ops: (x, bottom) => {
      const cx = x + r;
      const cy = bottom - r;
      const base = { t: "arc" as const, cx: R(cx), cy: R(cy), r: R(r), thickness: R(8) };
      const ops: Op[] = [{ ...base, start: 0, end: 1, color: THEME.surface2 }];
      if (frac > 0) ops.push({ ...base, start: 0, end: Math.min(1, frac), color, cap: frac >= 1 ? "butt" : "round" });
      ops.push(antonText(cx - r, cy - 10, r * 2, 20, centre, centre.length > 4 ? 14 : 18, THEME.text));
      return ops;
    },
  };
}

function huedleVisual(d: Extract<ResultModuleData, { kind: "huedle" }>): Visual {
  const moves = Math.max(1, Math.min(d.moves, 40));
  const perRow = moves > 14 ? Math.ceil(moves / 2) : moves;
  const rows = Math.ceil(moves / perRow);
  const tw = 5;
  const gap = 3;
  const th = 24;
  const w = perRow * tw + (perRow - 1) * gap;
  const left = d.par !== null ? Math.max(0, d.par - d.moves) : 0;
  const total = moves + left;
  return {
    w: Math.max(w, 1),
    ops: (x, bottom) => {
      const top = bottom - (rows * th + (rows - 1) * 6);
      const ticks: Op[] = Array.from({ length: moves }, (_, i): Op => {
        const over = d.par !== null && i >= d.par;
        return rect(x + (i % perRow) * (tw + gap), top + Math.floor(i / perRow) * (th + 6), tw, th, over ? THEME.orange : THEME.lime, 2);
      });
      // Moves left under par are outlined ticks after the used ones (single row only)
      if (left > 0 && total <= 18 && rows === 1) {
        for (let i = 0; i < left; i++) {
          ticks.push(rect(x + (moves + i) * (tw + gap), top, tw, th, "transparent", 2, { stroke: THEME.muted, strokeWidth: R(1) }));
        }
      }
      return ticks;
    },
  };
}

function openEndedVisual(d: Extract<ResultModuleData, { kind: "openEnded" }>, measure: ModuleMeasure): Visual {
  const w = 108;
  const unit = d.unit ? ` ${d.unit.toUpperCase()}` : "";
  const value = `${formatNumber(d.value, "tight")}${unit}`;
  const ratio = d.dayBest > 0 ? Math.min(1, d.value / d.dayBest) : 1;
  const numSize = value.length > 7 ? 24 : 30;
  void measure;
  // Bottom-aligned to the 64 box: caption on the bottom edge, then (when not the day's best) a
  // bar against today's best, then the value.
  return {
    w,
    ops: (x, bottom) => {
      const capH = 11;
      const capTop = bottom - capH;
      const ops: Op[] = [];
      let numBottom = capTop - 4;
      if (d.isBest) {
        ops.push(antonText(x - 10, capTop, w + 20, capH, "TODAY'S BEST", 9, THEME.lime, "center", 1));
      } else {
        const barY = capTop - 6 - 8;
        ops.push(rect(x, barY, w, 8, THEME.surface2, 4));
        ops.push(rect(x, barY, Math.max(8, w * ratio), 8, THEME.lime, 4));
        ops.push(antonText(x - 10, capTop, w + 20, capH, `BEST ${formatNumber(d.dayBest, "tight")}${unit}`, 9, THEME.muted, "center", 1));
        numBottom = barY - 4;
      }
      ops.push(antonText(x, numBottom - (numSize + 2), w, numSize + 2, value, numSize, THEME.text));
      return ops;
    },
  };
}

function poopleVisual(d: Extract<ResultModuleData, { kind: "poople" }>): Visual {
  const sw = 22;
  const gap = 3;
  // Podium order: 2nd, 1st, 3rd, plus an extra step if the player was outside the podium
  const steps = [
    { place: 2, h: 30 },
    { place: 1, h: 46 },
    { place: 3, h: 20 },
    ...(d.place > 3 ? [{ place: d.place, h: 10 }] : []),
  ];
  return {
    w: steps.length * sw + (steps.length - 1) * gap,
    ops: (x, bottom) =>
      steps.map((s, i) => rect(x + i * (sw + gap), bottom - s.h, sw, s.h, s.place === d.place ? THEME.lime : THEME.surface2, [4, 4, 0, 0])),
  };
}

function compositeVisual(d: Extract<ResultModuleData, { kind: "composite" }>): Visual {
  const w = 124;
  const h = 22;
  const parts = d.parts.filter((p) => p.value > 0);
  const total = parts.reduce((a, p) => a + p.value, 0) || 1;
  const colours = [THEME.teal, THEME.lime, THEME.orange, THEME.violet];
  return {
    w,
    ops: (x, bottom) => {
      const y = bottom - h;
      const ops: Op[] = [rect(x, y, w, h, THEME.surface2, 6)];
      let cx = x;
      parts.forEach((p, i) => {
        const pw = (p.value / total) * w;
        ops.push(rect(cx, y, pw, h, colours[i % colours.length], i === 0 ? [6, 0, 0, 6] : i === parts.length - 1 ? [0, 6, 6, 0] : 0));
        if (pw > 34) ops.push(antonText(cx, y - 14, pw, 11, p.label, 9, THEME.muted));
        cx += pw;
      });
      return ops;
    },
  };
}


/** Chainle square colours. */
export const CHAIN_FILL: Record<string, string> = { G: "#5CC8B0", Y: "#FFD93D", O: "#FF8A3D", R: THEME.hot, W: THEME.cream };

/** Chainle: one link per round (26 x 16 pill, 2.5px ink outline), coloured by the round's square. */
function chainVisual(d: Extract<ResultModuleData, { kind: "chain" }>): Visual | null {
  const n = d.squares.length;
  if (!n) return null;
  const lw = 26;
  const lh = 16;
  const gap = n > 7 ? 2 : 4;
  return {
    w: n * lw + (n - 1) * gap,
    ops: (x, bottom) =>
      d.squares.map((c, i) => rect(x + i * (lw + gap), bottom - 8 - lh / 2, lw, lh, CHAIN_FILL[c] ?? THEME.cream, lh / 2, { stroke: THEME.bg, strokeWidth: R(2.5) })),
  };
}

/** Geocrumble: a column per round, one block per piece revealed, capped by a lime dot (solved) or a ring. A shorter column is better. */
function crumbsVisual(d: Extract<ResultModuleData, { kind: "crumbs" }>): Visual | null {
  if (!d.pieces.length) return null;
  const bw = 10;
  const gap = 8;
  const capH = 12;
  const mostPieces = Math.max(1, ...d.pieces);
  // The 6px block shrinks (minimum 3px) once the tallest column would pass the 54px budget with its cap
  const bh = Math.max(3, Math.min(6, Math.floor((54 - capH + 1) / mostPieces) - 1));
  const step = bh + 1;
  const n = d.pieces.length;
  return {
    w: n * bw + (n - 1) * gap,
    ops: (x, bottom) =>
      d.pieces.flatMap((p, i): Op[] => {
        const cx = x + i * (bw + gap);
        const ops: Op[] = Array.from({ length: p }, (_, k) => rect(cx, bottom - (k + 1) * step + 1, bw, bh, "#D4A537", 1, { stroke: "#8B5E2B", strokeWidth: R(1) }));
        const dy = bottom - p * step - 9;
        const dot = { t: "circle" as const, x: R(cx + 1), y: R(dy), d: R(8) };
        ops.push(d.solved[i] === false ? { ...dot, fill: "transparent", stroke: THEME.muted, strokeWidth: R(1.5) } : { ...dot, fill: THEME.lime });
        return ops;
      }),
  };
}

/** Langle: every level of the paste as a mini grid (7px cells), easiest to hardest; easier levels at 50%. */
function langleVisual(d: Extract<ResultModuleData, { kind: "langle" }>): Visual | null {
  const levels = [...d.levels].sort((a, b) => a.level - b.level).filter((l) => l.grid.length);
  if (!levels.length) return null;
  const cell = 7;
  const g = 1;
  const gapBetween = 8;
  const cols = 5;
  const gw = cols * cell + (cols - 1) * g;
  const hardest = levels[levels.length - 1].level;
  const maxRows = Math.min(7, Math.max(...levels.map((l) => l.grid.length)));
  return {
    w: levels.length * gw + (levels.length - 1) * gapBetween,
    ops: (x, bottom) =>
      levels.flatMap((l, li): Op[] => {
        const a = l.level === hardest ? "" : "80";
        const rows = l.grid.slice(0, maxRows);
        const top = bottom - (rows.length * (cell + g) - g);
        return rows.flatMap((row, ri) =>
          Array.from({ length: cols }, (_, ci) => {
            const c = row[ci] ?? "x";
            const fill = c === "g" ? "#5CC8B0" : c === "y" ? "#FFD93D" : THEME.cream;
            return rect(x + li * (gw + gapBetween) + ci * (cell + g), top + ri * (cell + g), cell, cell, fill + a, 1.5);
          }),
        );
      }),
  };
}

function visualFor(m: ResultModule, measure: ModuleMeasure): Visual | null {
  const d = m.data;
  switch (d.kind) {
    case "wordle":
      return wordleVisual(d) ?? (d.guesses !== null ? attemptsVisual({ kind: "attempts", guesses: d.guesses, solved: d.solved, max: 6 }) : null);
    case "attempts":
      return attemptsVisual(d);
    case "maptap":
      if (!d.rounds.length) return null;
      return bars(d.rounds, {
        max: 100, minH: 8, maxH: 44, w: 14, gap: 6,
        color: (v) => (v >= 80 ? THEME.lime : THEME.orange),
        label: (v) => String(Math.round(v)),
      });
    case "rounds":
      if (!d.rounds.length) return null;
      return bars(d.rounds, {
        max: d.roundMax, minH: 8, maxH: 44, w: 14, gap: 8,
        color: (v) => (v >= d.roundMax * 0.8 ? THEME.lime : THEME.orange),
        label: (v) => formatNumber(v, "round"),
      });
    case "crumbs":
      return crumbsVisual(d);
    case "chain":
      return chainVisual(d);
    case "langle":
      return langleVisual(d);
    case "yearsOff": {
      if (!d.yearsOff.length) return null;
      const scale = Math.max(25, ...d.yearsOff);
      // Lower is better, so the bar height is inverted
      return bars(d.yearsOff.map((v) => scale - v), {
        max: scale, minH: 8, maxH: 44, w: 14, gap: 8,
        color: (inv) => (scale - inv <= scale * 0.2 ? THEME.lime : THEME.orange),
        label: (inv) => String(Math.round(scale - inv)),
      });
    }
    case "connections":
      return connectionsVisual(d);
    case "strands":
      return strandsVisual(d);
    case "catfishing":
      return catfishingVisual(d);
    case "flagments":
      return ringVisual(d.points / 1000, formatNumber(d.points, "tight"), d.solved ? THEME.lime : THEME.hot);
    case "flagcognito": {
      if (!d.taps.length) return ringVisual(d.outOf > 0 ? d.points / d.outOf : 0, formatNumber(d.points, "tight"), THEME.lime);
      const maxTap = Math.max(4, ...d.taps);
      return bars(d.taps, {
        max: maxTap, minH: 8, maxH: 44, w: 14, gap: 8,
        color: (v) => (v >= 4 ? THEME.orange : THEME.lime),
        label: (v) => String(v),
      });
    }
    case "huedle":
      return huedleVisual(d);
    case "openEnded":
      return openEndedVisual(d, measure);
    case "poople":
      return poopleVisual(d);
    case "composite":
      return compositeVisual(d);
    default:
      return null;
  }
}

export interface LaidOutModule {
  /** Total slot width (visual, label row and tag). */
  width: number;
  /** Draw with the module's left edge at `x` (design units) and the label row bottom at `bottom`. */
  draw: (x: number, bottom: number, slotW?: number) => Op[];
}

/** Lay out one module. `labelSize` lets the caller shrink labels when three modules need to share a narrow panel. */
export function layoutModule(m: ResultModule, labelSize = 12, measure: ModuleMeasure = { anton: defaultAnton }, extra?: string): LaidOutModule {
  const visual = visualFor(m, measure);
  const label = m.label.toUpperCase();
  const labelW = measure.anton(label, labelSize) + LABEL_LS * label.length;
  const tagSize = Math.max(8, labelSize - 2);
  const tg = m.tag ? tagPrimitive({ x: 0, y: 0, text: m.tag, fill: TAG_FILL[m.tag], ink: THEME.bg, size: tagSize, measure: measure.anton }) : null;
  const moreSize = Math.max(8, labelSize - 3);
  const more = extra ? pillPrimitive({ x: 0, y: 0, text: extra, fill: THEME.surface2, ink: THEME.text, size: moreSize, measure: measure.anton }) : null;
  const rowW = labelW + (tg ? 8 + tg.width : 0) + (more ? 8 + more.width : 0);
  const width = Math.max(visual?.w ?? 0, rowW);

  return {
    width,
    draw: (x, bottom, slotW = width) => {
      const cx = x + slotW / 2;
      const labelTop = bottom - LABEL_H;
      const rowLeft = cx - rowW / 2;
      const ops: Op[] = [];
      if (visual) ops.push(...visual.ops(cx - visual.w / 2, labelTop - LABEL_GAP));
      ops.push(antonText(rowLeft, labelTop, labelW, LABEL_H, label, labelSize, THEME.text, "left", LABEL_LS));
      let after = rowLeft + labelW;
      if (m.tag) {
        const t = tagPrimitive({
          x: rowLeft + labelW + 8,
          y: labelTop + (LABEL_H - Math.round(tagSize * 1.9)) / 2,
          text: m.tag,
          fill: TAG_FILL[m.tag],
          ink: THEME.bg,
          size: tagSize,
          measure: measure.anton,
        });
        ops.push(...t.ops);
        after += 8 + t.width;
      }
      if (extra) {
        // Inline after the last label, centred on the label row so baselines line up
        const mp = pillPrimitive({
          x: after + 8,
          y: labelTop + (LABEL_H - Math.round(moreSize * 2)) / 2,
          text: extra,
          fill: THEME.surface2,
          ink: THEME.text,
          size: moreSize,
          measure: measure.anton,
        });
        ops.push(...mp.ops);
      }
      return ops;
    },
  };
}
