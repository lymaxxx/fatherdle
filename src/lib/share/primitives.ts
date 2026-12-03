import type { Op } from "./render";
import { GAME_ICON } from "../game-icons";
import { S, fitSize } from "./layout";
import { THEME, placeFill } from "./theme";

/**
 * Shape primitives for the share cards. Inputs are in DESIGN units (540x675); returned ops are in
 * EXPORT pixels (design x S).
 */

const cap = (t: string) => t.toUpperCase();

export type MeasureFn = (text: string, size: number) => number;
const defaultMeasure: MeasureFn = (text, size) => text.length * 0.5 * size;

function polar(cx: number, cy: number, radius: (theta: number, i: number) => number, n: number): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const th = (i / n) * Math.PI * 2;
    const r = radius(th, i);
    pts.push([(cx + r * Math.sin(th)) * S, (cy - r * Math.cos(th)) * S]);
  }
  return pts;
}

function badgeText(cx: number, cy: number, r: number, text: string[], ink: string, rot: number): Op[] {
  const longest = Math.max(1, ...text.map((t) => t.length));
  const size = Math.min(r * 0.4, fitSize("X".repeat(longest), r * 1.5, 99));
  const lh = size * 0.95;
  const total = lh * text.length;
  return text.map((line, i) => ({
    t: "text",
    x: (cx - r) * S,
    w: r * 2 * S,
    align: "center",
    top: (cy - total / 2 + i * lh) * S,
    lh: lh * S,
    text: cap(line),
    size: size * S,
    weight: 400,
    font: "anton",
    color: ink,
    ls: 0.5 * S,
    rot,
    pivot: [cx * S, cy * S],
  }));
}

function badge(pts: [number, number][], cx: number, cy: number, fill: string, outline: string, rot: number): Op[] {
  const pivot: [number, number] = [cx * S, cy * S];
  return [
    { t: "path", points: pts, fill: outline, stroke: outline, strokeWidth: 5 * S, rot, pivot },
    { t: "path", points: pts, fill, rot, pivot },
  ];
}

export function wavyBadge(o: { cx: number; cy: number; r: number; text: string[]; fill: string; ink: string; outline: string; rot?: number }): Op[] {
  const rot = o.rot ?? 0;
  const pts = polar(o.cx, o.cy, (th) => o.r + 6 * Math.sin(11 * th), 120);
  return [...badge(pts, o.cx, o.cy, o.fill, o.outline, rot), ...badgeText(o.cx, o.cy, o.r, o.text, o.ink, rot)];
}

export function starBurst(o: {
  cx: number; cy: number; r: number; text: string[]; fill: string; ink: string; outline: string;
  points?: number; inner?: number; rot?: number;
}): Op[] {
  const rot = o.rot ?? 0;
  const n = (o.points ?? 14) * 2;
  const pts = polar(o.cx, o.cy, (_t, i) => (i % 2 === 0 ? o.r : o.r * (o.inner ?? 0.8)), n);
  return [...badge(pts, o.cx, o.cy, o.fill, o.outline, rot), ...badgeText(o.cx, o.cy, o.r * 0.8, o.text, o.ink, rot)];
}

export function pill(o: {
  x: number; y: number; text: string; fill: string; ink: string; outline?: string; dashed?: boolean; size?: number; measure?: MeasureFn;
}): { ops: Op[]; width: number } {
  const size = o.size ?? 13;
  const h = Math.round(size * 2);
  const pad = size * 0.9;
  const ls = 0.5;
  const text = cap(o.text);
  const width = (o.measure ?? defaultMeasure)(text, size) + ls * text.length + pad * 2;
  return {
    width,
    ops: [
      { t: "rect", x: o.x * S, y: o.y * S, w: width * S, h: h * S, r: (h / 2) * S, fill: o.fill, ...(o.outline ? { stroke: o.outline, strokeWidth: 1.5 * S, ...(o.dashed ? { dash: [3 * S, 3 * S] as [number, number] } : {}) } : {}) },
      {
        t: "text", x: (o.x + pad) * S, top: o.y * S, lh: h * S, text, size: size * S, weight: 400, font: "anton", color: o.ink, ls: ls * S,
      },
    ],
  };
}

/** `bg` is the colour behind the circle: a player whose colour equals it gets a 1.5px ink outline. */
export function playerCircle(o: { x: number; y: number; d: number; color: string; initial: string; bg?: string; ink?: string }): Op[] {
  const lh = o.d;
  const clash = !!o.bg && o.bg.toUpperCase() === o.color.toUpperCase();
  return [
    { t: "circle", x: o.x * S, y: o.y * S, d: o.d * S, fill: o.color, ...(clash ? { stroke: o.ink ?? THEME.bg, strokeWidth: 1.5 * S } : {}) },
    {
      t: "text", x: o.x * S, w: o.d * S, align: "center", top: o.y * S, lh: lh * S, text: cap(o.initial),
      size: o.d * 0.5 * S, weight: 400, font: "anton", color: THEME.bg,
    },
  ];
}

export function daySquare(o: { x: number; y: number; size: number; place: number | null | "missed" | "blank"; label?: string }): Op[] {
  if (o.place === "blank") return [];
  const r = o.size * 0.28 * S;
  const base = { t: "rect" as const, x: o.x * S, y: o.y * S, w: o.size * S, h: o.size * S, r };
  if (o.place === "missed") {
    return [{ ...base, fill: "transparent", stroke: THEME.line, strokeWidth: 1.5 * S, dash: [3 * S, 3 * S] }];
  }
  const ops: Op[] = [{ ...base, fill: o.place === null ? THEME.surface2 : placeFill(o.place) }];
  if (o.label) {
    ops.push({
      t: "text", x: o.x * S, w: o.size * S, align: "center", top: o.y * S, lh: o.size * S, text: cap(o.label),
      size: o.size * 0.42 * S, weight: 400, font: "anton", color: THEME.bg,
    });
  }
  return ops;
}

export function ring(o: { cx: number; cy: number; r: number; thickness: number; value: number; max: number; color: string; track: string }): Op[] {
  const f = o.max > 0 ? Math.max(0, Math.min(1, o.value / o.max)) : 0;
  const base = { t: "arc" as const, cx: o.cx * S, cy: o.cy * S, r: o.r * S, thickness: o.thickness * S };
  const ops: Op[] = [{ ...base, start: 0, end: 1, color: o.track }];
  if (f > 0) ops.push({ ...base, start: 0, end: f, color: o.color, cap: f >= 1 ? "butt" : "round" });
  return ops;
}

export function dotRow(o: { x: number; y: number; n: number; filled: number; d: number; gap: number; on: string; off: string }): Op[] {
  return Array.from({ length: o.n }, (_, i): Op => ({
    t: "circle", x: (o.x + i * (o.d + o.gap)) * S, y: o.y * S, d: o.d * S, fill: i < o.filled ? o.on : o.off,
  }));
}

export function tag(o: { x: number; y: number; text: string; fill: string; ink: string; size?: number; measure?: MeasureFn }): { ops: Op[]; width: number } {
  const size = o.size ?? 11;
  const h = Math.round(size * 1.9);
  const pad = size * 0.7;
  const ls = 1;
  const text = cap(o.text);
  const width = (o.measure ?? defaultMeasure)(text, size) + ls * text.length + pad * 2;
  return {
    width,
    ops: [
      { t: "rect", x: o.x * S, y: o.y * S, w: width * S, h: h * S, r: 6 * S, fill: o.fill },
      { t: "text", x: (o.x + pad) * S, top: o.y * S, lh: h * S, text, size: size * S, weight: 400, font: "anton", color: o.ink, ls: ls * S },
    ],
  };
}

export function gameIcon(o: { x: number; y: number; size: number; slug: string }): Op[] {
  const s = o.size / 48;
  const g = GAME_ICON[o.slug];
  const base = { t: "rect" as const, x: o.x * S, y: o.y * S, w: o.size * S, h: o.size * S, r: 14 * s * S };
  if (!g) return [{ ...base, fill: THEME.surface2 }];
  const letters = g.code + (g.sub ?? "");
  const fs = (letters.length <= 1 ? 29 : letters.length === 2 ? 20 : letters.length === 3 ? 16 : 13) * s;
  return [
    { ...base, fill: g.from, grad: [g.from, g.to] },
    {
      t: "text", x: o.x * S, w: o.size * S, align: "center", top: o.y * S, lh: o.size * S, text: letters,
      size: fs * S, weight: 700, font: "spline", color: g.fg ?? THEME.bg, ls: -0.5 * s * S,
    },
  ];
}
