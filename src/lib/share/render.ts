import { LOGO_H, LOGO_PATHS } from "./logo";

/**
 * Share cards (1080x1350) described once as a list of shapes and text, so the on-screen preview
 * and the downloaded PNG are drawn from exactly the same layout.
 */

export const CARD_W = 1080;
export const CARD_H = 1350;
export const DM = '"Spline Sans", system-ui, sans-serif';
export const ANTON = 'Anton, Impact, sans-serif';

export type FontKey = "anton" | "spline";

/**
 * Distance from the middle of a text's line box down to its baseline, in em. Text is drawn on the alphabetic
 * baseline with these values because canvas `textBaseline = "middle"` differs by browser: Safari puts Anton
 * 0.14 em lower than Chrome, which pushed large numbers into the text under them.
 */
const MID_TO_BASELINE: Record<FontKey, number> = { anton: 0.2814, spline: 0.3029 };

/** CSS font-family for a text op. */
export function opFontFamily(op: { font?: FontKey }): string {
  if (op.font === "anton") return ANTON;
  if (op.font === "spline") return DM;
  return DM;
}

export type Op =
  | {
      t: "rect";
      x: number;
      y: number;
      w: number;
      h: number;
      fill: string;
      r?: number | [number, number, number, number];
      stroke?: string; // hairline just inside the edge (strokeWidth, default 1)
      strokeWidth?: number;
      dash?: [number, number]; // dashed stroke; with fill "transparent" this is an outline only
      grad?: [string, string]; // left-to-right gradient, overrides fill
      halo?: [string, string]; // centred edge-halo radial gradient: core colour, edge colour
      mesh?: string[]; // 3x3 mesh gradient (9 colours, row-major), drawn over `fill`
      rot?: number; // degrees, about `pivot`
      pivot?: [number, number];
    }
  | { t: "circle"; x: number; y: number; d: number; fill: string; stroke?: string; strokeWidth?: number; dash?: [number, number] }
  | {
      t: "path"; // closed polygon
      points: [number, number][];
      fill?: string;
      stroke?: string;
      strokeWidth?: number;
      dash?: [number, number];
      rot?: number;
      pivot?: [number, number];
    }
  | {
      t: "arc"; // ring segment; r is the outer radius
      cx: number;
      cy: number;
      r: number;
      thickness: number;
      start: number; // fraction 0..1, 0 = 12 o'clock, clockwise
      end: number;
      color: string;
      cap?: "round" | "butt";
    }
  | {
      t: "text";
      x: number;
      top: number;
      lh: number;
      text: string;
      size: number;
      weight: number;
      color: string;
      font?: FontKey;
      ls?: number;
      align?: "left" | "right" | "center";
      w?: number; // box width for right/centre-aligned text
      stroke?: string; // outlined text (use colour "transparent" for outline only)
      strokeWidth?: number;
      rot?: number;
      pivot?: [number, number];
    }
  | { t: "icon"; x: number; y: number; size: number; color: string; paths: string[] }
  | { t: "logo"; x: number; y: number; h: number; color: string };


// Lucide "trophy" at 24x24
export const TROPHY = [
  "M6 9H4.5a2.5 2.5 0 0 1 0-5H6",
  "M18 9h1.5a2.5 2.5 0 0 0 0-5H18",
  "M4 22h16",
  "M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22",
  "M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22",
  "M18 2H6v7a6 6 0 0 0 12 0V2Z",
];


// ---------------------------------------------------------------------------------------------
// Canvas renderer
// ---------------------------------------------------------------------------------------------

function roundedRect(ctx: CanvasRenderingContext2D, op: Extract<Op, { t: "rect" }>) {
  ctx.beginPath();
  if (op.r === undefined) ctx.rect(op.x, op.y, op.w, op.h);
  else ctx.roundRect(op.x, op.y, op.w, op.h, op.r);
  ctx.fill();
}

function drawMesh(ctx: CanvasRenderingContext2D, op: Extract<Op, { t: "rect" }>) {
  const cols = op.mesh!;
  ctx.save();
  ctx.beginPath();
  ctx.rect(op.x, op.y, op.w, op.h);
  ctx.clip();
  // Nine soft blobs on a 3x3 grid blend into one smooth mesh
  const rad = Math.max(op.w, op.h) * 0.62;
  cols.forEach((c, i) => {
    const cx = op.x + ((i % 3) / 2) * op.w;
    const cy = op.y + (Math.floor(i / 3) / 2) * op.h;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
    g.addColorStop(0, c);
    g.addColorStop(1, c + "00");
    ctx.fillStyle = g;
    ctx.fillRect(op.x, op.y, op.w, op.h);
  });
  ctx.restore();
}

export function drawOps(ctx: CanvasRenderingContext2D, ops: Op[]) {
  ctx.textBaseline = "alphabetic";
  for (const op of ops) {
    const rot = (op.t === "rect" || op.t === "text" || op.t === "path") && op.rot ? op : null;
    if (rot) {
      ctx.save();
      ctx.translate(rot.pivot![0], rot.pivot![1]);
      ctx.rotate((rot.rot! * Math.PI) / 180);
      ctx.translate(-rot.pivot![0], -rot.pivot![1]);
    }
    if (op.t === "rect" && op.halo) {
      ctx.beginPath();
      if (op.r === undefined) ctx.rect(op.x, op.y, op.w, op.h);
      else ctx.roundRect(op.x, op.y, op.w, op.h, op.r);
      ctx.save();
      ctx.translate(op.x + op.w / 2, op.y + op.h / 2);
      ctx.scale((op.w / 2) * Math.SQRT2, (op.h / 2) * Math.SQRT2);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, op.halo[0]);
      g.addColorStop(0.42, op.halo[0]);
      g.addColorStop(1, op.halo[1]);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.restore();
    } else if (op.t === "rect") {
      if (op.grad) {
        const g = ctx.createLinearGradient(op.x, 0, op.x + op.w, 0);
        g.addColorStop(0, op.grad[0]);
        g.addColorStop(1, op.grad[1]);
        ctx.fillStyle = g;
      } else ctx.fillStyle = op.fill;
      roundedRect(ctx, op);
      if (op.mesh) drawMesh(ctx, op);
      if (op.stroke) {
        const sw = op.strokeWidth ?? 1;
        const h = sw / 2;
        ctx.strokeStyle = op.stroke;
        ctx.lineWidth = sw;
        if (op.dash) ctx.setLineDash(op.dash);
        ctx.beginPath();
        if (op.r === undefined) ctx.rect(op.x + h, op.y + h, op.w - sw, op.h - sw);
        else if (Array.isArray(op.r)) ctx.roundRect(op.x + h, op.y + h, op.w - sw, op.h - sw, op.r.map((n) => Math.max(0, n - h)));
        else ctx.roundRect(op.x + h, op.y + h, op.w - sw, op.h - sw, Math.max(0, op.r - h));
        ctx.stroke();
        if (op.dash) ctx.setLineDash([]);
      }
    } else if (op.t === "circle") {
      ctx.fillStyle = op.fill;
      ctx.beginPath();
      ctx.arc(op.x + op.d / 2, op.y + op.d / 2, op.d / 2, 0, Math.PI * 2);
      ctx.fill();
      if (op.stroke) {
        const sw = op.strokeWidth ?? 1;
        ctx.strokeStyle = op.stroke;
        ctx.lineWidth = sw;
        if (op.dash) ctx.setLineDash(op.dash);
        ctx.beginPath();
        ctx.arc(op.x + op.d / 2, op.y + op.d / 2, Math.max(0, op.d / 2 - sw / 2), 0, Math.PI * 2);
        ctx.stroke();
        if (op.dash) ctx.setLineDash([]);
      }
    } else if (op.t === "path") {
      if (op.points.length > 1) {
        ctx.beginPath();
        op.points.forEach(([px, py], k) => (k === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
        ctx.closePath();
        if (op.fill) {
          ctx.fillStyle = op.fill;
          ctx.fill();
        }
        if (op.stroke) {
          ctx.strokeStyle = op.stroke;
          ctx.lineWidth = op.strokeWidth ?? 1;
          ctx.lineJoin = "round";
          if (op.dash) ctx.setLineDash(op.dash);
          ctx.stroke();
          if (op.dash) ctx.setLineDash([]);
        }
      }
    } else if (op.t === "arc") {
      const sweep = Math.max(0, Math.min(1, op.end - op.start));
      if (sweep > 0) {
        const a0 = -Math.PI / 2 + 2 * Math.PI * op.start;
        ctx.strokeStyle = op.color;
        ctx.lineWidth = op.thickness;
        ctx.lineCap = op.cap ?? "butt";
        ctx.beginPath();
        ctx.arc(op.cx, op.cy, op.r - op.thickness / 2, a0, a0 + 2 * Math.PI * sweep);
        ctx.stroke();
        ctx.lineCap = "butt";
      }
    } else if (op.t === "text") {
      ctx.fillStyle = op.color;
      ctx.letterSpacing = `${op.ls ?? 0}px`;
      ctx.font = `${op.font === "anton" ? 400 : op.weight} ${op.size}px ${opFontFamily(op)}`;
      const tx = op.align === "right" ? op.x + (op.w ?? 0) : op.align === "center" ? op.x + (op.w ?? 0) / 2 : op.x;
      const ty = op.top + op.lh / 2 + MID_TO_BASELINE[op.font ?? "spline"] * op.size;
      ctx.textAlign = op.align ?? "left";
      if (op.stroke) {
        ctx.strokeStyle = op.stroke;
        ctx.lineWidth = op.strokeWidth ?? 2;
        ctx.lineJoin = "round";
        ctx.strokeText(op.text, tx, ty);
      }
      if (op.color !== "transparent") ctx.fillText(op.text, tx, ty);
    } else if (op.t === "logo") {
      ctx.save();
      ctx.translate(op.x, op.y);
      ctx.scale(op.h / LOGO_H, op.h / LOGO_H);
      ctx.fillStyle = op.color;
      for (const g of LOGO_PATHS) {
        ctx.save();
        ctx.translate(g.x, g.y);
        ctx.fill(new Path2D(g.d));
        ctx.restore();
      }
      ctx.restore();
    } else if (op.t === "icon") {
      ctx.save();
      ctx.translate(op.x, op.y);
      ctx.scale(op.size / 24, op.size / 24);
      ctx.strokeStyle = op.color;
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      for (const d of op.paths) ctx.stroke(new Path2D(d));
      ctx.restore();
    }
    if (rot) ctx.restore();
  }
  ctx.textAlign = "left";
  ctx.letterSpacing = "0px";
}

