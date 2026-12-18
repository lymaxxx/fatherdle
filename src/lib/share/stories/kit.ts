import { GAME_ICON } from "../../game-icons";
import type { Op } from "../render";
import type { Measurers } from "../cards";
import { THEME } from "../theme";

/**
 * Wrapped '26 story kit (SHARE-CARDS-HANDOVER "Wrapped stories: layout and fitting rules").
 * Everything here is in export pixels on a 1080x1920 canvas: one 960px column on a 60px margin, a header row,
 * auto-fitting hero text and single-line ellipsis for list names.
 */

export const SW = 1080;
export const SH = 1920;
export const MX = 60;
export const COLW = 960;
/** The Share bar sits at the bottom (y 1770-1884); content stays above it. */
export const SAFE_BOTTOM = 1730;
export const NAME_BOX = 480;

export const INK = THEME.bg;
export const CREAM = THEME.cream;
export const NAVY = "#102D50";
export const MOSS = "#4D5232";

export interface StoryEnv {
  m: Measurers;
  /** Name on the header row (player name, or "THE GROUP"). */
  name: string;
  /** Wording: true = "you", false = the player's name (viewing someone else's Wrapped). */
  you: boolean;
  mode: "view" | "export";
  /** Position in the deck and deck length (drives the progress bar in exports). */
  index: number;
  count: number;
  /** Reduced motion or export: draw settled frames. The renderer is static, so this only picks copy. */
  seed?: number;
}

export interface Theme {
  bg: string;
  ink: string;
  /** Accent for numerals on dark backgrounds, a second ink on light ones. */
  accent: string;
}

export const DARK = new Set([INK.toLowerCase(), NAVY.toLowerCase(), MOSS.toLowerCase()]);
export const isDark = (bg: string) => DARK.has(bg.toLowerCase());
export const themeOf = (bg: string): Theme => ({ bg, ink: isDark(bg) ? CREAM : INK, accent: isDark(bg) ? (bg.toLowerCase() === NAVY.toLowerCase() ? THEME.lime : THEME.lime) : INK });
/** Translucent shade of the ink for decorative shapes. */
export const tint = (t: Theme, a = 0.14): string => `${t.ink}${Math.round(a * 255).toString(16).padStart(2, "0")}`;

// ---------------------------------------------------------------------------------------------------------------
// Text
// ---------------------------------------------------------------------------------------------------------------

/** Anton caps: cap top sits 0.578 em above the canvas "middle" line, the baseline 0.28 em below it (measured). */
const CAP_TOP = 0.578;

export interface TextOpts {
  x: number;
  /** y of the cap tops (Anton) or of the top of the line box (Spline). */
  y: number;
  text: string;
  size: number;
  color: string;
  ls?: number;
  align?: "left" | "center" | "right";
  w?: number;
  rot?: number;
  pivot?: [number, number];
  weight?: number;
  stroke?: string;
  strokeWidth?: number;
}

export function anton(o: TextOpts): Op {
  const lh = o.size;
  return {
    t: "text", x: o.x, top: o.y + CAP_TOP * o.size - lh / 2, lh, text: o.text, size: o.size, weight: 400, font: "anton", color: o.color, ls: o.ls ?? 0,
    ...(o.align ? { align: o.align, w: o.w ?? COLW } : {}),
    ...(o.rot ? { rot: o.rot, pivot: o.pivot ?? [o.x, o.y] } : {}),
    ...(o.stroke ? { stroke: o.stroke, strokeWidth: o.strokeWidth ?? 4 } : {}),
  };
}

/** Spline Sans line: `y` is the top of a line box 1.25 x the size tall. */
export function body(o: TextOpts): Op {
  const lh = o.size * 1.25;
  return {
    t: "text", x: o.x, top: o.y, lh, text: o.text, size: o.size, weight: o.weight ?? 500, font: "spline", color: o.color, ls: o.ls ?? 0,
    ...(o.align ? { align: o.align, w: o.w ?? COLW } : {}),
    ...(o.rot ? { rot: o.rot, pivot: o.pivot ?? [o.x, o.y] } : {}),
  };
}

export const aw = (env: StoryEnv, text: string, size: number, ls = 0): number => env.m.anton(text, size) + ls * text.length;
export const sw = (env: StoryEnv, text: string, size: number): number => env.m.spline(text, size);

/** Largest size (<= max) whose line fits `box`; never below `min` unless `hard`. */
export function fitAnton(env: StoryEnv, text: string, box: number, max: number, min = 12, ls = 0): number {
  let size = max;
  const w = aw(env, text, size, ls);
  if (w > box) size = Math.floor((size * box) / w);
  while (size > 1 && aw(env, text, size, ls) > box) size--;
  return Math.max(min, size);
}

/** Cuts `text` to fit one line, ending in an ellipsis. */
export function ellipsize(env: StoryEnv, text: string, box: number, size: number, ls = 0): string {
  if (aw(env, text, size, ls) <= box) return text;
  let s = text.trim();
  while (s.length > 1 && aw(env, `${s}…`, size, ls) > box) s = s.slice(0, -1).trimEnd();
  return `${s}…`;
}

/** Splits at spaces and hyphens (a hyphen stays at the end of its line). */
export function pieces(text: string): string[] {
  const out: string[] = [];
  let cur = "";
  for (const ch of text) {
    cur += ch;
    if (ch === "-" || ch === " ") {
      out.push(cur);
      cur = "";
    }
  }
  if (cur) out.push(cur);
  return out;
}

/** Greedy wrap on `pieces`; no piece is split. */
export function wrapPieces(env: StoryEnv, text: string, size: number, box: number, ls = 0): string[] {
  const lines: string[] = [];
  let cur = "";
  for (const p of pieces(text)) {
    if (cur && aw(env, (cur + p).trimEnd(), size, ls) > box) {
      lines.push(cur.trimEnd());
      cur = p;
    } else cur += p;
  }
  if (cur) lines.push(cur.trimEnd());
  return lines;
}

export interface HeroText {
  lines: string[];
  size: number;
}

/** Name hero: starts at `max`, shrinks until it fits in `maxLines` (default 2) lines that break only at a space or hyphen. */
export function heroName(env: StoryEnv, name: string, box: number, max: number, min = 96, maxLines = 2): HeroText {
  const text = name.toUpperCase().trim() || "?";
  for (let size = max; size >= min; size -= 2) {
    const lines = wrapPieces(env, text, size, box);
    if (lines.length <= maxLines && lines.every((l) => aw(env, l, size) <= box)) return { lines, size };
  }
  // A single unbreakable word that is still too wide: shrink it below the minimum rather than overflow.
  return { lines: [text], size: fitAnton(env, text, box, min, 20) };
}

/** Known break points for very long game names (WORDISHING- / RILLION- / TAPDLE). */
const GAME_BREAKS: Record<string, string[]> = { WORDISHINGRILLIONTAPDLE: ["WORDISHING", "RILLION", "TAPDLE"] };

/** Splits one long word into `n` balanced chunks. */
function chunks(word: string, n: number): string[] {
  const size = Math.ceil(word.length / n);
  return Array.from({ length: n }, (_, i) => word.slice(i * size, (i + 1) * size)).filter(Boolean);
}

/** Hero game name: one line when it can be big, else up to three lines with a hyphen at each break, sized by the longest line. */
export function heroGame(env: StoryEnv, name: string, box: number, max: number, oneLineMin = 170): HeroText {
  const text = name.toUpperCase().trim() || "?";
  const one = fitAnton(env, text, box, max, 1);
  if (one >= oneLineMin || (!/[\s-]/.test(text) && text.length <= 9)) return { lines: [text], size: Math.min(max, one) };
  const words = text.includes(" ") ? text.split(/\s+/) : GAME_BREAKS[text] ?? chunks(text, text.length > 14 ? 3 : 2);
  const lines = words.length > 1 && text.includes(" ") ? words : words.map((w, i) => (i < words.length - 1 ? `${w}-` : w));
  const longest = lines.reduce((a, b) => (aw(env, a, 100) >= aw(env, b, 100) ? a : b));
  return { lines, size: Math.min(max, fitAnton(env, longest, box, max, 14)) };
}

/** Stack of Anton lines: `y` is the first cap top, lines are spaced 1.04 x the cap height... returns ops and the bottom y. */
export function stackLines(lines: string[], o: { x: number; y: number; size: number; color: string; gap?: number; ls?: number }): { ops: Op[]; bottom: number; step: number } {
  const cap = o.size * 0.858;
  const step = cap + (o.gap ?? o.size * 0.1);
  return {
    ops: lines.map((l, i) => anton({ x: o.x, y: o.y + i * step, text: l, size: o.size, color: o.color, ls: o.ls })),
    bottom: o.y + (lines.length - 1) * step + cap,
    step,
  };
}

/** Body paragraph wrapped on words; returns ops and bottom. */
export function paragraph(env: StoryEnv, text: string, o: { x?: number; y: number; size: number; color: string; box?: number; maxLines?: number; lh?: number; weight?: number }): { ops: Op[]; bottom: number } {
  const box = o.box ?? COLW;
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (cur && sw(env, next, o.size) > box) {
      lines.push(cur);
      cur = w;
    } else cur = next;
  }
  if (cur) lines.push(cur);
  let shown = lines;
  if (o.maxLines && lines.length > o.maxLines) {
    shown = lines.slice(0, o.maxLines);
    let last = `${shown[o.maxLines - 1]}…`;
    while (shown[o.maxLines - 1].length > 1 && sw(env, last, o.size) > box) {
      shown[o.maxLines - 1] = shown[o.maxLines - 1].slice(0, -1);
      last = `${shown[o.maxLines - 1]}…`;
    }
    shown[o.maxLines - 1] = last;
  }
  const lh = o.lh ?? Math.round(o.size * 1.2);
  return {
    ops: shown.map((l, i) => body({ x: o.x ?? MX, y: o.y + i * lh, text: l, size: o.size, color: o.color, weight: o.weight })),
    bottom: o.y + shown.length * lh,
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Chrome: progress (export only), header row, footer (export only)
// ---------------------------------------------------------------------------------------------------------------

export function chrome(env: StoryEnv, t: Theme): Op[] {
  const ops: Op[] = [];
  if (env.mode === "export") {
    const n = Math.max(1, env.count);
    const gap = 9;
    const w = (COLW - gap * (n - 1)) / n;
    for (let i = 0; i < n; i++) ops.push({ t: "rect", x: MX + i * (w + gap), y: 36, w, h: 9, r: 4.5, fill: i <= env.index ? t.ink : `${t.ink}40` });
  }
  ops.push(anton({ x: MX, y: 80, text: "PUZZLEAGUE WRAPPED '26", size: 34, color: t.ink, ls: 4.5 }));
  const nm = ellipsize(env, env.name.toUpperCase(), NAME_BOX, 34, 4.5);
  ops.push(anton({ x: SW - MX - NAME_BOX, w: NAME_BOX, align: "right", y: 80, text: nm, size: 34, color: t.ink, ls: 4.5 }));
  return ops;
}

export function footer(env: StoryEnv, t: Theme): Op[] {
  if (env.mode !== "export") return [];
  const label = `PUZZLEAGUE WRAPPED '26 · ${env.name.toUpperCase()}`;
  const text = ellipsize(env, label, COLW, 30, 3);
  return [anton({ x: MX, w: COLW, align: "center", y: 1836, text, size: 30, color: t.ink, ls: 3 })];
}

/** Header-row ellipsis width check used by tests: the right-hand name never exceeds its 480px box. */
export const headerNameWidth = (env: StoryEnv): number => aw(env, ellipsize(env, env.name.toUpperCase(), NAME_BOX, 34, 4.5), 34, 4.5);

// ---------------------------------------------------------------------------------------------------------------
// Shapes (backgrounds and stickers)
// ---------------------------------------------------------------------------------------------------------------

type Pt = [number, number];

const polar = (cx: number, cy: number, n: number, r: (th: number, i: number) => number): Pt[] =>
  Array.from({ length: n }, (_, i) => {
    const th = (i / n) * Math.PI * 2;
    const rr = r(th, i);
    return [cx + rr * Math.sin(th), cy - rr * Math.cos(th)] as Pt;
  });

export const wavy = (cx: number, cy: number, r: number, fill: string, o: { amp?: number; waves?: number; stroke?: string; strokeWidth?: number; rot?: number } = {}): Op => ({
  t: "path", points: polar(cx, cy, 180, (th) => r + (o.amp ?? r * 0.04) * Math.sin((o.waves ?? 11) * th)), fill, ...(o.stroke ? { stroke: o.stroke, strokeWidth: o.strokeWidth ?? 8 } : {}),
  ...(o.rot ? { rot: o.rot, pivot: [cx, cy] as [number, number] } : {}),
});

export const star = (cx: number, cy: number, r: number, fill: string, o: { points?: number; inner?: number; stroke?: string; strokeWidth?: number; rot?: number } = {}): Op => ({
  t: "path", points: polar(cx, cy, (o.points ?? 14) * 2, (_t, i) => (i % 2 === 0 ? r : r * (o.inner ?? 0.8))), fill, ...(o.stroke ? { stroke: o.stroke, strokeWidth: o.strokeWidth ?? 8 } : {}),
  ...(o.rot ? { rot: o.rot, pivot: [cx, cy] as [number, number] } : {}),
});

export const disc = (cx: number, cy: number, r: number, fill: string, stroke?: string, strokeWidth = 6): Op => ({
  t: "circle", x: cx - r, y: cy - r, d: r * 2, fill, ...(stroke ? { stroke, strokeWidth } : {}),
});

export const hexagon = (cx: number, cy: number, r: number, fill: string, stroke?: string, strokeWidth = 6): Op => ({
  t: "path", points: polar(cx, cy, 6, () => r), fill, ...(stroke ? { stroke, strokeWidth } : {}),
});

/** Arch: a rectangle with a semicircular top. */
export function arch(x: number, y: number, w: number, h: number, fill: string): Op {
  const r = w / 2;
  const pts: Pt[] = [];
  for (let i = 0; i <= 40; i++) {
    const a = Math.PI + (i / 40) * Math.PI;
    pts.push([x + r + r * Math.cos(a), y + r + r * Math.sin(a)]);
  }
  pts.push([x + w, y + h], [x, y + h]);
  return { t: "path", points: pts, fill };
}

/** Concentric rings from the largest down: alternating `fill` and `gap`. */
export const rings = (cx: number, cy: number, radii: number[], fill: string): Op[] => radii.map((r, i) => disc(cx, cy, r, i % 2 === 0 ? fill : "transparent")).filter((_, i) => i % 2 === 0);

/** Ring bands: a disc per band colour painted largest first, alternating band and background. */
export function ringBands(cx: number, cy: number, radii: number[], band: string, bg: string): Op[] {
  return radii.map((r, i) => disc(cx, cy, r, i % 2 === 0 ? band : bg));
}

/** Diagonal stripes across the whole canvas. */
export function stripes(color: string, o: { band?: number; angle?: number; y0?: number; y1?: number } = {}): Op[] {
  const band = o.band ?? 150;
  const out: Op[] = [];
  const angle = o.angle ?? 20;
  const n = Math.ceil((SW + SH) / (band * 2)) + 2;
  for (let i = -n; i < n; i++) {
    out.push({ t: "rect", x: i * band * 2, y: -SH, w: band, h: SH * 3, fill: color, rot: angle, pivot: [SW / 2, SH / 2] });
  }
  return out;
}

/** Checkerboard of `cell` px squares over a rectangle. */
export function checker(x: number, y: number, w: number, h: number, cell: number, color: string, rot = 0): Op[] {
  const out: Op[] = [];
  for (let r = 0; r * cell < h; r++)
    for (let c = 0; c * cell < w; c++) {
      if ((r + c) % 2 === 0) continue;
      out.push({ t: "rect", x: x + c * cell, y: y + r * cell, w: Math.min(cell, w - c * cell), h: Math.min(cell, h - r * cell), fill: color, ...(rot ? { rot, pivot: [SW / 2, y + h / 2] as [number, number] } : {}) });
    }
  return out;
}

/** Halftone dots that grow towards `y1`. */
export function halftone(y0: number, y1: number, color: string, o: { gap?: number; max?: number } = {}): Op[] {
  const gap = o.gap ?? 84;
  const max = o.max ?? 30;
  const out: Op[] = [];
  const rows = Math.ceil((y1 - y0) / (gap * 0.74));
  for (let r = 0; r < rows; r++) {
    const f = (r + 1) / rows;
    const rad = Math.max(2, max * f * f);
    for (let c = -1; c <= Math.ceil(SW / gap); c++) out.push(disc(c * gap + (r % 2 ? gap / 2 : 0) + 26, y0 + r * gap * 0.74, rad, color));
  }
  return out;
}

/** Rows of wavy ribbons. */
export function wavyLines(y0: number, y1: number, color: string, o: { gap?: number; amp?: number; thick?: number } = {}): Op[] {
  const gap = o.gap ?? 126;
  const amp = o.amp ?? 30;
  const thick = o.thick ?? 14;
  const out: Op[] = [];
  for (let y = y0; y <= y1; y += gap) {
    const top: Pt[] = [];
    const bot: Pt[] = [];
    for (let x = -20; x <= SW + 20; x += 20) {
      const yy = y + amp * Math.sin((x / SW) * Math.PI * 4);
      top.push([x, yy]);
      bot.push([x, yy + thick]);
    }
    out.push({ t: "path", points: [...top, ...bot.reverse()], fill: color });
  }
  return out;
}

/** Deterministic confetti: little rotated pills. */
export function confetti(points: [number, number, number][], colors: string[]): Op[] {
  return points.map(([x, y, rot], i) => ({ t: "rect", x, y, w: 46, h: 14, r: 7, fill: colors[i % colors.length], rot, pivot: [x + 23, y + 7] as [number, number] }));
}

// ---------------------------------------------------------------------------------------------------------------
// Pieces shared by several stories
// ---------------------------------------------------------------------------------------------------------------

/** The game's tile: edge-halo gradient with the short code. `alpha` fades it (the "not this time" row). */
export function gameTile(slug: string, x: number, y: number, size: number, o: { rot?: number; stroke?: string; strokeWidth?: number; dim?: boolean } = {}): Op[] {
  const g = GAME_ICON[slug];
  const r = size * 0.29;
  const pivot: [number, number] = [x + size / 2, y + size / 2];
  const rot = o.rot ? { rot: o.rot, pivot } : {};
  if (!g) return [{ t: "rect", x, y, w: size, h: size, r, fill: THEME.surface2, ...rot }];
  const letters = g.code + (g.sub ?? "");
  const fs = size * (letters.length <= 1 ? 0.6 : letters.length === 2 ? 0.42 : letters.length === 3 ? 0.33 : 0.27);
  const fade = (c: string) => (o.dim ? `${c}66` : c);
  return [
    { t: "rect", x, y, w: size, h: size, r, fill: fade(g.from), halo: [fade(g.from), fade(g.to)], ...(o.stroke ? { stroke: o.stroke, strokeWidth: o.strokeWidth ?? 6 } : {}), ...rot },
    { ...anton({ x, w: size, align: "center", y: y + size / 2 - fs * 0.429, text: letters, size: fs, color: o.dim ? "#12121299" : g.fg ?? INK }), ...rot },
  ];
}

export function playerDot(p: { initials: string; color: string }, cx: number, cy: number, r: number, o: { stroke?: string; strokeWidth?: number; ink?: string } = {}): Op[] {
  const fs = r * 1.0;
  return [
    disc(cx, cy, r, p.color, o.stroke ?? INK, o.strokeWidth ?? Math.max(3, r * 0.07)),
    anton({ x: cx - r, w: r * 2, align: "center", y: cy - fs * 0.429, text: p.initials.toUpperCase(), size: fs, color: o.ink ?? INK }),
  ];
}

/** Pill (rounded rect) with centred Anton text. */
export function pillText(env: StoryEnv, text: string, x: number, y: number, o: { size: number; fill: string; ink: string; padX?: number; h?: number; rot?: number; minW?: number }): { ops: Op[]; w: number; h: number } {
  const padX = o.padX ?? o.size * 0.9;
  const w = Math.max(o.minW ?? 0, aw(env, text, o.size, 1) + padX * 2);
  const h = o.h ?? Math.round(o.size * 2.1);
  const pivot: [number, number] = [x + w / 2, y + h / 2];
  const rot = o.rot ? { rot: o.rot, pivot } : {};
  return {
    w, h,
    ops: [
      { t: "rect", x, y, w, h, r: h / 2, fill: o.fill, ...rot },
      { ...anton({ x, w, align: "center", y: y + h / 2 - o.size * 0.429, text, size: o.size, color: o.ink, ls: 1 }), ...rot },
    ],
  };
}

export const ordinalOf = (n: number): string => {
  const s = ["TH", "ST", "ND", "RD"];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
};

export const fmtN = (n: number): string => Math.round(n).toLocaleString("en-US");

// ---------------------------------------------------------------------------------------------------------------
// More helpers
// ---------------------------------------------------------------------------------------------------------------

const MON = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const MON_LONG = ["JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE", "JULY", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER"];
/** "19 Nov" */
export const dm = (iso: string): string => `${Number(iso.slice(8, 10))} ${MON[Number(iso.slice(5, 7)) - 1][0]}${MON[Number(iso.slice(5, 7)) - 1].slice(1).toLowerCase()}`;
export const monthName = (iso: string): string => MON_LONG[Number(iso.slice(5, 7)) - 1];

export interface StoryDef<D> {
  /** Preferred background; `alts` replace it when the story before has the same colour. */
  bg: string;
  alts: string[];
  build: (d: D, env: StoryEnv, t: Theme) => Op[];
  /** Tap target drawn into the canvas that the player turns into a button (the outro's "See the group's Wrapped"). */
  hit?: { x: number; y: number; w: number; h: number; action: "group" };
}

/** Vertical gradient as stacked strips. Stops: [fraction 0..1, #rrggbb]. */
export function vgrad(y0: number, y1: number, stops: [number, string][], step = 12): Op[] {
  const parse = (c: string): [number, number, number] => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  const at = (f: number): string => {
    let i = 0;
    while (i < stops.length - 2 && f > stops[i + 1][0]) i++;
    const [fa, ca] = stops[i];
    const [fb, cb] = stops[i + 1];
    const k = Math.max(0, Math.min(1, (f - fa) / (fb - fa || 1)));
    const a = parse(ca);
    const b = parse(cb);
    return `#${[0, 1, 2].map((j) => Math.round(a[j] + (b[j] - a[j]) * k).toString(16).padStart(2, "0")).join("")}`;
  };
  const out: Op[] = [];
  for (let y = y0; y < y1; y += step) out.push({ t: "rect", x: 0, y, w: SW, h: Math.min(step + 1, y1 - y), fill: at((y - y0) / (y1 - y0)) });
  return out;
}

/** Monday-first dot calendar for one month (`month` = "2026-11"). */
export function monthGrid(
  month: string,
  state: (date: string) => "played" | "missed" | "before" | "future" | "run",
  o: { x: number; y: number; pitch: number; d: number; ink: string; run?: string },
): { ops: Op[]; rows: number } {
  const ops: Op[] = [];
  const first = (new Date(`${month}-01T12:00:00Z`).getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate();
  let rows = 1;
  for (let d = 1; d <= days; d++) {
    const idx = first + d - 1;
    const col = idx % 7;
    const row = Math.floor(idx / 7);
    rows = Math.max(rows, row + 1);
    const s = state(`${month}-${String(d).padStart(2, "0")}`);
    if (s === "before") continue;
    const cx = o.x + col * o.pitch + o.d / 2;
    const cy = o.y + row * o.pitch + o.d / 2;
    if (s === "missed") ops.push({ t: "circle", x: cx - o.d / 2, y: cy - o.d / 2, d: o.d, fill: "transparent", stroke: o.ink, strokeWidth: 5 });
    else if (s === "future") ops.push(disc(cx, cy, o.d / 2, `${o.ink}22`));
    else ops.push(disc(cx, cy, o.d / 2, s === "run" ? o.run ?? o.ink : o.ink));
  }
  return { ops, rows };
}

export const TROPHY_ICON = [
  "M6 9H4.5a2.5 2.5 0 0 1 0-5H6",
  "M18 9h1.5a2.5 2.5 0 0 0 0-5H18",
  "M4 22h16",
  "M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22",
  "M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22",
  "M18 2H6v7a6 6 0 0 0 12 0V2Z",
];
export const MEDAL_ICON = [
  "M7.21 15 2.66 7.14a2 2 0 0 1 .13-2.2L4.4 2.8A2 2 0 0 1 6 2h12a2 2 0 0 1 1.6.8l1.6 2.14a2 2 0 0 1 .14 2.2L16.79 15",
  "M11 12 5.12 2.2",
  "m13 12 5.88-9.8",
  "M8 7h8",
  "M17 17a5 5 0 1 1-10 0a5 5 0 1 1 10 0",
  "M12 18v-2h-.5",
];

/** A red cross over a box, used for failed results. */
export function crossOut(cx: number, cy: number, size: number, color: string, thick = 18): Op[] {
  return [40, -40].map((rot) => ({ t: "rect" as const, x: cx - size / 2, y: cy - thick / 2, w: size, h: thick, r: thick / 2, fill: color, rot, pivot: [cx, cy] as [number, number] }));
}

export const plural = (n: number, one: string, many = `${one}${one === one.toUpperCase() ? "S" : "s"}`): string => (n === 1 ? one : many);

/** Joint game names as hero lines ("A &", "B &", "C"), at most 3 lines, the rest folded into "+N MORE". */
export function tieLines(env: StoryEnv, names: string[], box: number, max: number): HeroText {
  const up = names.map((n) => n.toUpperCase());
  const shown = up.length > 3 ? [...up.slice(0, 2), `+${up.length - 2} MORE`] : up;
  const lines = shown.map((n, i) => (i < shown.length - 1 ? `${n} &` : n));
  const cap = lines.length >= 3 ? Math.min(max, 230) : lines.length === 2 ? Math.min(max, 270) : max;
  const longest = lines.reduce((a, b) => (aw(env, a, 100) >= aw(env, b, 100) ? a : b));
  return { lines, size: fitAnton(env, longest, box, cap, 14) };
}
