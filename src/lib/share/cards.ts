import type { Op } from "../share-scene";
import type { TodayCard, TodayTableRow } from "../analytics/cards";
import { DESIGN_H, DESIGN_W, S, heroName, placeSticker, stackLayout, wrap, type StackItem } from "./layout";
import { CARD_BG, THEME, inkOn } from "./theme";
import { pill, playerCircle, wavyBadge, type MeasureFn } from "./primitives";
import { MODULE_H, layoutModule } from "./modules";

/**
 * Share-card builders. Everything is laid out in design units (540x675); the primitives return
 * export pixels (x S), so raw ops written here multiply by S themselves.
 */

export interface Measurers {
  /** Width of Anton text at `size`, without letter-spacing. */
  anton: MeasureFn;
  /** Width of Spline Sans text at `size` (weight 500). */
  spline: MeasureFn;
}

export const approxMeasurers: Measurers = {
  anton: (t, s) => t.length * 0.42 * s,
  spline: (t, s) => t.length * 0.5 * s,
};

const R = (n: number) => n * S;
const MARGIN = 28;
const COL = DESIGN_W - MARGIN * 2; // 484
const PANEL_BOTTOM = 655;
const PANEL_MIN = 112;
const PANEL_PAD = 16;
const MODULE_GAP = 40;
const PLACE_COL_X = 80;

/** Anton is a tall face: nudge the line box so cap tops land on the box top. */
const HERO_DY = 0.145;

function text(o: {
  x: number; top: number; lh: number; text: string; size: number; color: string; font?: "anton" | "spline"; weight?: number;
  ls?: number; align?: "left" | "center" | "right"; w?: number; stroke?: string; strokeWidth?: number;
}): Op {
  return {
    t: "text", x: R(o.x), top: R(o.top), lh: R(o.lh), text: o.text, size: R(o.size), weight: o.weight ?? 400,
    font: o.font ?? "anton", color: o.color, ls: R(o.ls ?? 0), ...(o.align ? { align: o.align, w: R(o.w ?? 0) } : {}),
    ...(o.stroke ? { stroke: o.stroke, strokeWidth: R(o.strokeWidth ?? 1) } : {}),
  };
}

const sentenceLines = (sentence: string, m: Measurers): { lines: string[]; size: number } => {
  for (const [size, width] of [[22, 300], [19, 330]] as const) {
    const lines = wrap(sentence, size, width, m.spline);
    if (lines.length <= 2) return { lines, size };
  }
  // Never three lines: clip to two at the smallest size
  const lines = wrap(sentence, 19, 330, m.spline);
  const second = lines.slice(1).join(" ");
  return { lines: [lines[0], second.length > 34 ? `${second.slice(0, 33)}…` : second], size: 19 };
};

type PlaceRowPlan = { place: number; label: string; rows: Array<{ text: string; fill: string; ink: string; outline?: string }[]> };

const placeStyle = (place: number) =>
  place === 1
    ? { fill: THEME.bg, ink: THEME.lime }
    : place === 2
    ? { fill: THEME.cream, ink: THEME.bg }
    : place === 3
    ? { fill: THEME.sand, ink: THEME.bg }
    : { fill: "transparent", ink: THEME.bg, outline: THEME.bg };

/** Wrap game pills into rows no wider than `maxW`, returning per-row item widths. */
function planPills(items: string[], size: number, maxW: number, m: Measurers, gap = 6): string[][] {
  const rows: string[][] = [];
  let cur: string[] = [];
  let w = 0;
  for (const it of items) {
    const pw = pill({ x: 0, y: 0, text: it, fill: "", ink: "", size, measure: m.anton }).width;
    if (cur.length && w + gap + pw > maxW) {
      rows.push(cur);
      cur = [];
      w = 0;
    }
    w += (cur.length ? gap : 0) + pw;
    cur.push(it);
  }
  if (cur.length) rows.push(cur);
  return rows;
}

function placeBlock(model: TodayCard, size: number, m: Measurers): { h: number; draw: (y: number) => Op[] } {
  const pillH = size * 2;
  const within = 6;
  const between = 8;
  const maxW = MARGIN + COL - PLACE_COL_X;
  const plans = model.byPlace.map((p) => ({ p, rows: planPills(p.games.map((g) => g.short), size, maxW, m) }));
  const heights = plans.map((pl) => pl.rows.length * pillH + (pl.rows.length - 1) * within);
  const h = heights.reduce((a, b) => a + b, 0) + between * Math.max(0, plans.length - 1);
  return {
    h,
    draw: (y0) => {
      const ops: Op[] = [];
      let y = y0;
      plans.forEach((pl, i) => {
        ops.push(text({ x: MARGIN, top: y, lh: pillH, text: pl.p.label, size: size + 2, color: THEME.bg }));
        const st = placeStyle(pl.p.place);
        pl.rows.forEach((row, ri) => {
          let x = PLACE_COL_X;
          row.forEach((g) => {
            const pl2 = pill({ x, y: y + ri * (pillH + within), text: g, fill: st.fill, ink: st.ink, outline: st.outline, size, measure: m.anton });
            ops.push(...pl2.ops);
            x += pl2.width + 6;
          });
        });
        y += heights[i] + between;
      });
      return ops;
    },
  };
}

function tableBlock(rows: TodayTableRow[], gamesCounted: number): { h: number; draw: (y: number) => Op[] } {
  const shown = rows.slice(0, 8);
  const rh = shown.length <= 5 ? 44 : 36;
  const headH = 16;
  const h = headH + 4 + shown.length * rh;
  const ink = THEME.bg;
  const dim = "#12121299";
  const dots = Math.max(1, Math.min(9, gamesCounted));
  return {
    h,
    draw: (y0) => {
      const ops: Op[] = [
        text({ x: 212, top: y0, lh: headH, text: "GAMES WON", size: 10, color: dim, ls: 1.5 }),
        text({ x: 412, top: y0, lh: headH, text: "PTS", size: 10, color: dim, ls: 1.5, align: "right", w: 100 }),
      ];
      shown.forEach((r, i) => {
        const y = y0 + headH + 4 + i * rh;
        const leader = r.rank === 1;
        const fg = leader ? THEME.lime : ink;
        if (leader) ops.push({ t: "rect", x: R(MARGIN - 8), y: R(y), w: R(COL + 16), h: R(rh - 4), r: R((rh - 4) / 2), fill: THEME.bg });
        else if (i < shown.length - 1 && shown[i + 1].rank !== 1) ops.push({ t: "rect", x: R(MARGIN), y: R(y + rh - 3), w: R(COL), h: R(1), fill: "#12121233" });
        const cy = y + (rh - 4) / 2;
        ops.push(text({ x: MARGIN + 4, top: cy - 12, lh: 24, text: String(r.rank), size: 18, color: fg }));
        ops.push(...playerCircle({ x: MARGIN + 36, y: cy - 14, d: 28, color: r.color, initial: r.initial }));
        ops.push(text({ x: MARGIN + 76, top: cy - 12, lh: 24, text: r.name, size: 16, weight: 600, font: "spline", color: fg }));
        for (let k = 0; k < dots; k++) {
          ops.push({
            t: "circle", x: R(212 + k * 12), y: R(cy - 4), d: R(8),
            fill: k < r.gamesWon ? (leader ? THEME.lime : THEME.bg) : leader ? "#E6EB5E40" : "#12121233",
          });
        }
        ops.push(text({ x: 412, top: cy - 12, lh: 24, text: String(r.points), size: 20, color: fg, align: "right", w: 92 }));
      });
      return ops;
    },
  };
}

function modulesPanel(model: TodayCard, top: number, height: number, m: Measurers): Op[] {
  const mods = model.modules.slice(0, 3);
  const inner = COL - PANEL_PAD * 2;
  const ops: Op[] = [{ t: "rect", x: R(MARGIN), y: R(top), w: R(COL), h: R(height), r: R(26), fill: THEME.bg }];
  if (!mods.length) return ops;
  const more = model.moreCount > 0 ? pill({ x: 0, y: 0, text: `+${model.moreCount} MORE`, fill: THEME.surface2, ink: THEME.text, size: 10, measure: m.anton }) : null;

  let labelSize = 12;
  let laid = mods.map((mod) => layoutModule(mod, labelSize, { anton: m.anton }));
  const total = (gap: number) => laid.reduce((a, l) => a + l.width, 0) + gap * (laid.length - 1);
  while (total(14) > inner && labelSize > 9) {
    labelSize -= 1;
    laid = mods.map((mod) => layoutModule(mod, labelSize, { anton: m.anton }));
  }
  const gap = laid.length > 1 ? Math.max(14, Math.min(MODULE_GAP, (inner - laid.reduce((a, l) => a + l.width, 0)) / (laid.length - 1))) : 0;
  const blockW = total(gap);
  const bottom = top + height / 2 + MODULE_H / 2;
  let x = MARGIN + COL / 2 - blockW / 2;
  for (const l of laid) {
    ops.push(...l.draw(x, bottom));
    x += l.width + gap;
  }
  if (more) {
    const mp = pill({ x: MARGIN + COL - PANEL_PAD - more.width, y: top + 12, text: `+${model.moreCount} MORE`, fill: THEME.surface2, ink: THEME.text, size: 10, measure: m.anton });
    ops.push(...mp.ops);
  }
  return ops;
}

/** Today card, player or group scope (handover §4.1). */
export function buildTodayCardOps(model: TodayCard, measurers: Measurers = approxMeasurers): Op[] {
  const bgColor = CARD_BG.today;
  const ink = inkOn(bgColor);
  const m = measurers;
  const ops: Op[] = [{ t: "rect", x: 0, y: 0, w: R(DESIGN_W), h: R(DESIGN_H), r: R(24), fill: bgColor }];

  // Meta row
  const metaSize = 13;
  ops.push(text({ x: MARGIN, top: 28, lh: 16, text: model.metaLeft, size: metaSize, color: ink, ls: 2 }));
  ops.push(text({ x: MARGIN + COL - 200, top: 28, lh: 16, text: model.metaRight, size: metaSize, color: ink, ls: 2, align: "right", w: 200 }));
  if (model.isLive) {
    const dateW = m.anton(model.metaRight, metaSize) + 2 * model.metaRight.length;
    const probe = pill({ x: 0, y: 0, text: "LIVE", fill: "transparent", ink, size: 8, measure: m.anton });
    ops.push(...pill({ x: MARGIN + COL - dateW - 10 - probe.width, y: 28, text: "LIVE", fill: "transparent", ink, outline: ink, size: 8, measure: m.anton }).ops);
  }

  const empty = model.state === "empty";
  const group = model.scope === "group";

  // Hero
  let heroLines: Array<{ text: string; size: number }>;
  let outline = false;
  if (empty) {
    const size = Math.min(150, Math.floor(COL / (7 * 0.52)));
    heroLines = [{ text: "NOTHING", size }, { text: "YET", size }];
    outline = true;
  } else {
    heroLines = [heroName(model.name, undefined, COL, model.state === "low" ? 190 : 180)];
  }
  const heroH = heroLines.reduce((a, l) => a + l.size * 0.88, 0);

  // Sentence
  const sent = sentenceLines(model.sentence, m);
  const sentLH = sent.size * 1.2;
  const sentH = sent.lines.length * sentLH;

  // Body blocks (by place / table / open games)
  const attempt = (pillSize: number) => {
    let body: { h: number; draw: (y: number) => Op[] } | null = null;
    if (empty) {
      const rows = planPills(model.openGames.map((g) => g.short), pillSize, COL, m);
      const ph = pillSize * 2;
      body = {
        h: rows.length * ph + (rows.length - 1) * 6,
        draw: (y0) =>
          rows.flatMap((row, ri) => {
            let x = MARGIN;
            return row.flatMap((g) => {
              const p = pill({ x, y: y0 + ri * (ph + 6), text: g, fill: "transparent", ink, outline: ink, size: pillSize, measure: m.anton });
              x += p.width + 6;
              return p.ops;
            });
          }),
      };
      if (!rows.length) body = null;
    } else if (group) body = model.table.length ? tableBlock(model.table, model.gamesCounted) : null;
    else body = model.byPlace.length ? placeBlock(model, pillSize, m) : null;

    const hasPanel = !empty && model.modules.length > 0;
    const items: StackItem[] = [{ h: heroH }, { h: sentH }];
    if (body) items.push({ h: body.h });
    if (hasPanel) items.push({ flex: true, min: PANEL_MIN });
    const lay = stackLayout(items, { top: 60, bottom: PANEL_BOTTOM, gap: 18 });
    const panelIdx = hasPanel ? items.length - 1 : -1;
    const fixed = items.reduce((a, it) => a + ("h" in it ? it.h : 0), 0) + 18 * (items.length - 1);
    const fits = !hasPanel || PANEL_BOTTOM - 60 - fixed >= PANEL_MIN;
    return { body, hasPanel, lay, fits, panelIdx };
  };

  let plan = attempt(16);
  if (!plan.fits) plan = attempt(13);
  // Still no room for a panel: drop it and let the content breathe
  const dropPanel = !plan.fits;
  const { body, lay } = plan;
  const hasPanel = plan.hasPanel && !dropPanel;
  const layout = dropPanel ? stackLayout([{ h: heroH }, { h: sentH }, ...(body ? [{ h: body.h }] : [])], { top: 60, bottom: PANEL_BOTTOM, gap: 18 }) : lay;

  // Hero lines
  let hy = layout.y[0];
  heroLines.forEach((l) => {
    const lh = l.size * 0.88;
    ops.push(
      text({
        x: MARGIN, top: hy + l.size * HERO_DY, lh, text: l.text, size: l.size, color: outline ? "transparent" : ink,
        ...(outline ? { stroke: ink, strokeWidth: 2 } : {}),
      }),
    );
    hy += lh;
  });

  // Verdict sticker
  if (model.verdict && !empty) {
    const nameBottom = layout.y[0] + heroH;
    const first = heroLines[0];
    const pos = placeSticker(MARGIN, nameBottom, m.anton(first.text, first.size));
    ops.push(
      ...wavyBadge({ cx: pos.cx, cy: pos.cy, r: 66, text: model.verdict, fill: THEME.bg, ink: THEME.lime, outline: bgColor, rot: -8 }),
    );
  }

  // Sentence
  sent.lines.forEach((ln, i) => {
    ops.push(text({ x: MARGIN, top: layout.y[1] + i * sentLH, lh: sentLH, text: ln, size: sent.size, weight: 500, font: "spline", color: ink }));
  });

  // Body
  if (body) ops.push(...body.draw(layout.y[2]));

  // Panel
  if (hasPanel) {
    const idx = layout.y.length - 1;
    ops.push(...modulesPanel(model, layout.y[idx], PANEL_BOTTOM - layout.y[idx], m));
  }
  return ops;
}
