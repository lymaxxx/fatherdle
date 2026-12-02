import type { Op } from "../share-scene";
import type { ResultModule, TodayCard, TodayTableRow, WeekCard } from "../analytics/cards";
import { DESIGN_H, DESIGN_W, S, fitSize, heroName, placeSticker, stackLayout, wrap, type StackItem } from "./layout";
import { CARD_BG, THEME, inkOn, placeFill } from "./theme";
import { gameIcon, pill, playerCircle, ring, wavyBadge, type MeasureFn } from "./primitives";
import { MODULE_H, VISUAL_H, layoutModule } from "./modules";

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
const PANEL_MAX = 220;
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

const sentenceLines = (sentence: string, m: Measurers, maxW = 300): { lines: string[]; size: number } => {
  for (const [size, width] of [[22, maxW], [19, maxW + 30]] as const) {
    const lines = wrap(sentence, size, width, m.spline);
    if (lines.length <= 2) return { lines, size };
  }
  // Never three lines: clip to two at the smallest size
  const lines = wrap(sentence, 19, maxW + 30, m.spline);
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

function tableBlock(rows: TodayTableRow[], gamesCounted: number, cardBg: string): { h: number; draw: (y: number) => Op[] } {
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
        ops.push(...playerCircle({ x: MARGIN + 36, y: cy - 14, d: 28, color: r.color, initial: r.initial, bg: leader ? THEME.bg : cardBg, ink: leader ? THEME.lime : THEME.bg }));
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

/** Black panel, capped at PANEL_MAX and anchored to the bottom of its slot; extra height is a spacer above. */
function panelRect(top: number, height: number): { top: number; h: number; ops: Op[] } {
  const h = Math.min(height, PANEL_MAX);
  const t = top + height - h;
  return { top: t, h, ops: [{ t: "rect", x: R(MARGIN), y: R(t), w: R(COL), h: R(h), r: R(26), fill: THEME.bg }] };
}

function modulesPanel(mods: ResultModule[], moreCount: number, top: number, height: number, m: Measurers): Op[] {
  const panel = panelRect(top, height);
  const ops = panel.ops;
  if (!mods.length) return ops;
  const inner = COL - PANEL_PAD * 2;
  const extra = moreCount > 0 ? `+${moreCount} MORE` : undefined;
  const build = (size: number) => mods.map((mod, i) => layoutModule(mod, size, { anton: m.anton }, i === mods.length - 1 ? extra : undefined));

  let labelSize = 12;
  let laid = build(labelSize);
  const total = (gap: number) => laid.reduce((a, l) => a + l.width, 0) + gap * (laid.length - 1);
  while (total(14) > inner && labelSize > 8) {
    labelSize -= 1;
    laid = build(labelSize);
  }
  const gap = laid.length > 1 ? Math.max(14, Math.min(MODULE_GAP, (inner - laid.reduce((a, l) => a + l.width, 0)) / (laid.length - 1))) : 0;
  const blockW = total(gap);
  // The whole block (visual + label) is centred vertically in the panel
  const blockTop = panel.top + (panel.h - MODULE_H) / 2;
  const bottom = blockTop + VISUAL_H + (MODULE_H - VISUAL_H);
  let x = MARGIN + COL / 2 - blockW / 2;
  for (const l of laid) {
    ops.push(...l.draw(x, bottom));
    x += l.width + gap;
  }
  return ops;
}

/** Group card, many games: one row per counted game (pill, winner circle, name, result), open games as dashed pills. */
function gamesPanel(model: TodayCard, top: number, height: number, m: Measurers): Op[] {
  const panel = panelRect(top, height);
  const ops = panel.ops;
  const x0 = MARGIN + PANEL_PAD;
  const inner = COL - PANEL_PAD * 2;
  const muted = THEME.muted;
  ops.push(text({ x: x0, top: panel.top + 14, lh: 14, text: "TODAY'S GAMES", size: 11, color: muted, ls: 2 }));

  const wins = model.winners;
  const open = model.openGames;
  const contentTop = panel.top + 14 + 14 + 10;
  const avail = panel.top + panel.h - PANEL_PAD + 2 - contentTop;
  const rowH = 28;

  // Dashed OPEN pills flow in rows under the winners
  const openSize = 9;
  const openPillH = openSize * 2;
  const openRows = (maxRows: number) => {
    const rows: string[][] = [];
    let cur: string[] = [];
    let w = 44; // room for the OPEN caption on the first row
    for (const g of open) {
      const pw = pill({ x: 0, y: 0, text: g.short, fill: "", ink: "", size: openSize, measure: m.anton }).width;
      if (cur.length && w + 5 + pw > inner) {
        rows.push(cur);
        cur = [];
        w = 0;
      }
      w += (cur.length ? 5 : 0) + pw;
      cur.push(g.short);
    }
    if (cur.length) rows.push(cur);
    return rows.slice(0, maxRows);
  };

  let cols = wins.length > 5 ? 2 : 1;
  let showOpen = open.length > 0;
  const winnerH = (c: number) => Math.ceil(wins.length / c) * rowH;
  const openH = (rows: number) => (rows ? rows * openPillH + (rows - 1) * 4 + 8 : 0);
  if (showOpen && winnerH(cols) + openH(Math.min(2, openRows(2).length)) > avail) {
    if (cols === 1 && winnerH(2) + openH(Math.min(2, openRows(2).length)) <= avail) cols = 2;
    else if (winnerH(cols) + openH(1) <= avail) showOpen = true;
    else showOpen = false;
  }
  const oRows = showOpen ? openRows(winnerH(cols) + openH(2) <= avail ? 2 : 1) : [];

  const colW = inner / cols;
  const perCol = Math.ceil(wins.length / cols);
  wins.forEach((w, i) => {
    const col = Math.floor(i / perCol);
    const row = i % perCol;
    const x = x0 + col * colW;
    const y = contentTop + row * rowH;
    const pl = pill({ x, y: y + 4, text: w.short, fill: THEME.lime, ink: THEME.bg, size: 9, measure: m.anton });
    ops.push(...pl.ops);
    const pillCol = Math.min(104, colW * 0.4);
    const cx = x + Math.max(pillCol, pl.width + 8);
    ops.push(...playerCircle({ x: cx, y: y + 2, d: 24, color: w.color, initial: w.initial, bg: THEME.bg, ink: THEME.lime }));
    ops.push(text({ x: cx + 30, top: y + 2, lh: 24, text: w.name, size: 13, weight: 600, font: "spline", color: THEME.text }));
    ops.push(text({ x: x + colW - (cols === 2 && col === 0 ? 14 : 0) - 70, top: y + 2, lh: 24, text: w.display, size: 16, color: THEME.lime, align: "right", w: 70 }));
  });

  if (oRows.length) {
    let y = contentTop + winnerH(cols) + 8;
    oRows.forEach((row, ri) => {
      let x = x0;
      if (ri === 0) {
        ops.push(text({ x, top: y, lh: openPillH, text: "OPEN", size: 9, color: muted, ls: 1.5 }));
        x += 44;
      }
      row.forEach((g) => {
        const pl = pill({ x, y, text: g, fill: "transparent", ink: muted, outline: muted, dashed: true, size: openSize, measure: m.anton });
        ops.push(...pl.ops);
        x += pl.width + 5;
      });
      y += openPillH + 4;
    });
  }
  return ops;
}

const dim = (hex: string, alpha = "B3") => `${hex}${alpha}`;

/** Group winners as result modules, relabelled "DUNCAN · WORDLE" (max 24 chars). */
function winnerModules(model: TodayCard): ResultModule[] {
  return model.winners
    .filter((w) => w.module)
    .map((w) => {
      let label = `${w.name.toUpperCase()} · ${w.short.toUpperCase()}`;
      if (label.length > 24) label = `${w.name.toUpperCase().slice(0, Math.max(3, 24 - w.short.length - 4))}… · ${w.short.toUpperCase()}`.slice(0, 24);
      return { ...w.module!, label };
    });
}

/** Today card, player or group scope (handover §4.1). */
export function buildTodayCardOps(model: TodayCard, measurers: Measurers = approxMeasurers): Op[] {
  const bgColor = CARD_BG.today;
  const ink = inkOn(bgColor);
  const m = measurers;
  const ops: Op[] = [{ t: "rect", x: 0, y: 0, w: R(DESIGN_W), h: R(DESIGN_H), r: R(24), fill: bgColor }];

  // Meta row (LIVE is plain text, no pill)
  const metaSize = 13;
  ops.push(text({ x: MARGIN, top: 28, lh: 16, text: model.metaLeft, size: metaSize, color: ink, ls: 2 }));
  ops.push(
    text({
      x: MARGIN + COL - 300, top: 28, lh: 16, text: model.isLive ? `LIVE · ${model.metaRight}` : model.metaRight,
      size: metaSize, color: ink, ls: 2, align: "right", w: 300,
    }),
  );

  const empty = model.state === "empty";
  const group = model.scope === "group";

  // Hero
  let heroLines: Array<{ text: string; size: number }>;
  let outline = false;
  const hasBadge = !!model.verdict && !empty;
  let badgeR = 66;
  let badgeLow = false;
  if (empty) {
    const size = Math.min(150, Math.floor(COL / (7 * 0.52)));
    heroLines = [{ text: "NOTHING", size }, { text: "YET", size }];
    outline = true;
  } else {
    let hero = heroName(model.name, undefined, COL, model.state === "low" ? 190 : 180);
    if (hasBadge) {
      // A long name runs under the badge: refit into a narrower box so the badge covers only its tail
      const gw = m.anton(hero.text, hero.size);
      if (MARGIN + gw > 452 - 0.3 * 132) {
        const narrower = fitSize(hero.text, 404, 180);
        if (narrower >= 64) hero = { text: hero.text, size: Math.min(hero.size, narrower) };
        else {
          badgeR = 56;
          badgeLow = true;
        }
      }
    }
    heroLines = [hero];
  }
  const heroH = heroLines.reduce((a, l) => a + l.size * 0.88, 0);

  // Sentence
  // The badge hangs into the sentence rows: wrap the sentence clear of it
  const badgeCx = hasBadge ? placeSticker(MARGIN, 0, m.anton(heroLines[0].text, heroLines[0].size)).cx : 999;
  const sent = sentenceLines(model.sentence, m, Math.min(300, badgeCx - badgeR - 10 - MARGIN));
  const sentLH = sent.size * 1.2;
  // With the badge hanging below a very long name, keep the content under it clear of the badge
  const sentH = Math.max(sent.lines.length * sentLH, badgeLow ? 50 : 0);

  const mods: ResultModule[] = group ? (model.gamesCounted <= 3 ? winnerModules(model) : []) : model.modules;
  const gamesList = group && !empty && mods.length === 0 && model.winners.length > 0;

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
              // Open games use the missed style: dashed outline at 70% opacity
              const p = pill({ x, y: y0 + ri * (ph + 6), text: g, fill: "transparent", ink: dim(ink, "B3"), outline: dim(ink, "B3"), dashed: true, size: pillSize, measure: m.anton });
              x += p.width + 6;
              return p.ops;
            });
          }),
      };
      if (!rows.length) body = null;
    } else if (group) body = model.table.length ? tableBlock(model.table, model.gamesCounted, bgColor) : null;
    else body = model.byPlace.length ? placeBlock(model, pillSize, m) : null;

    const hasPanel = !empty && (mods.length > 0 || gamesList);
    const items: StackItem[] = [{ h: heroH }, { h: sentH }];
    if (body) items.push({ h: body.h });
    if (hasPanel) items.push({ flex: true, min: PANEL_MIN });
    const lay = stackLayout(items, { top: 60, bottom: PANEL_BOTTOM, gap: 18 });
    const fixed = items.reduce((a, it) => a + ("h" in it ? it.h : 0), 0) + 18 * (items.length - 1);
    const fits = !hasPanel || PANEL_BOTTOM - 60 - fixed >= PANEL_MIN;
    return { body, hasPanel, lay, fits };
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
  if (hasBadge && model.verdict) {
    const nameBottom = layout.y[0] + heroH;
    const first = heroLines[0];
    const pos = placeSticker(MARGIN, nameBottom, m.anton(first.text, first.size));
    const cy = badgeLow ? nameBottom + 20 : pos.cy;
    ops.push(...wavyBadge({ cx: pos.cx, cy, r: badgeR, text: model.verdict, fill: THEME.bg, ink: THEME.lime, outline: bgColor, rot: 8 }));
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
    const top = layout.y[idx];
    const height = PANEL_BOTTOM - top;
    ops.push(...(mods.length ? modulesPanel(mods, group ? 0 : model.moreCount, top, height, m) : gamesPanel(model, top, height, m)));
  }
  return ops;
}


// ---------------------------------------------------------------------------------------------
// Week card (handover §4.2)
// ---------------------------------------------------------------------------------------------

const CREAM = THEME.cream;

function weekNumeralColor(label: string): string {
  const n = parseInt(label, 10);
  return n === 1 ? THEME.lime : n === 2 ? THEME.cream : n === 3 ? THEME.sand : THEME.text;
}

/** Week card: black, place numeral, name, verdict badge, points-by-day matrix, streak and signature game. */
export function buildWeekCardOps(model: WeekCard, measurers: Measurers = approxMeasurers): Op[] {
  const m = measurers;
  const bg = CARD_BG.week;
  const ops: Op[] = [{ t: "rect", x: 0, y: 0, w: R(DESIGN_W), h: R(DESIGN_H), r: R(24), fill: bg }];
  const empty = model.state === "empty";

  // Meta
  ops.push(text({ x: MARGIN, top: 28, lh: 16, text: model.metaLeft, size: 13, color: THEME.muted, ls: 2 }));
  ops.push(
    text({
      x: MARGIN + COL - 320, top: 28, lh: 16, text: model.isLive ? `LIVE · ${model.metaRight}` : model.metaRight,
      size: 13, color: THEME.muted, ls: 2, align: "right", w: 320,
    }),
  );

  // Sentence
  const sent = sentenceLines(model.sentence, m);
  const sentLH = sent.size * 1.2;
  const sentH = sent.lines.length * sentLH;

  const hasStreak = !empty && !!model.streak;
  const hasSig = !empty && !!model.signature;
  const LOWER_H = 248;
  const BOTTOM = 650;

  // Hero: numeral left, name right (or the name alone when there is no place yet)
  let heroH: number;
  let drawHero: (y: number) => Op[];
  if (empty) {
    const h = heroName(model.name, undefined, COL, 150);
    heroH = h.size * 0.88;
    drawHero = (y) => [text({ x: MARGIN, top: y + h.size * HERO_DY, lh: heroH, text: h.text, size: h.size, color: THEME.text })];
  } else {
    const label = model.placeLabel;
    const wPerEm = m.anton(label, 100) / 100 || 1;
    const nSize = Math.min(215, Math.floor(250 / wPerEm));
    const nH = nSize * 0.88;
    const name = heroName(model.name, undefined, 212, 76);
    const nameH = name.size * 0.88;
    heroH = nH;
    drawHero = (y) => {
      const out: Op[] = [text({ x: MARGIN, top: y + nSize * HERO_DY, lh: nH, text: label, size: nSize, color: weekNumeralColor(label) })];
      const nameTop = y + 10;
      out.push(text({ x: 302, top: nameTop + name.size * HERO_DY, lh: nameH, text: name.text, size: name.size, color: THEME.cream }));
      if (model.verdict) {
        const gw = m.anton(name.text, name.size);
        const r = 62;
        const cx = Math.max(400, Math.min(452, 302 + gw - 6));
        const cy = nameTop + nameH + 50;
        out.push(...wavyBadge({ cx, cy, r, text: model.verdict, fill: THEME.pink, ink: THEME.bg, outline: bg, rot: -8 }));
      }
      return out;
    };
  }

  const items: StackItem[] = [{ h: heroH }, { spacer: true }, { h: sentH }];
  if (!empty) items.push({ h: LOWER_H });
  const lay = stackLayout(items, { top: 62, bottom: BOTTOM, gap: 18 });

  ops.push(...drawHero(lay.y[0]));
  sent.lines.forEach((ln, i) => {
    ops.push(text({ x: MARGIN, top: lay.y[2] + i * sentLH, lh: sentLH, text: ln, size: sent.size, weight: 500, font: "spline", color: CREAM }));
  });
  if (empty) return ops;

  // Lower block
  const y0 = lay.y[3];
  const rightW = (hasStreak ? 124 + 24 : 0) + (hasSig ? 124 + 24 : 0);
  const availW = COL - rightW;
  const full = hasStreak && hasSig;
  const d = full ? 22 : 26;
  const rowP = full ? 28 : 32;
  const colP = Math.min(rightW ? d + 22 : 70, (availW - d) / 6);
  const rows = 7;

  ops.push(text({ x: MARGIN, top: y0, lh: 14, text: "POINTS BY DAY", size: 11, color: THEME.muted, ls: 2 }));
  const dotsTop = y0 + 22;
  const bottomY = dotsTop + (rows - 1) * rowP + d;
  model.pointsByDay.forEach((day, c) => {
    const x = MARGIN + c * colP;
    const filled = day.future ? 0 : Math.min(rows, Math.ceil(day.points / Math.max(1, model.dotStep)));
    for (let r = 0; r < rows; r++) {
      const y = bottomY - d - r * rowP; // r = 0 is the bottom row
      if (day.future) {
        ops.push({ t: "circle", x: R(x), y: R(y), d: R(d), fill: "transparent", stroke: THEME.line, strokeWidth: R(1.5), dash: [R(3), R(3)] });
      } else {
        const on = r < filled;
        ops.push({ t: "circle", x: R(x), y: R(y), d: R(d), fill: !on ? THEME.surface2 : day.isBest ? THEME.lime : CREAM });
      }
    }
    ops.push(
      text({
        x: x - 4, top: bottomY + 8, lh: 14, text: day.day, size: 12, color: day.isBest ? THEME.lime : THEME.muted, align: "center", w: d + 8, ls: 1,
      }),
    );
  });

  // Streak stadium
  let rx = MARGIN + COL;
  const lowerBottom = y0 + LOWER_H;
  if (hasSig && model.signature) {
    const sg = model.signature;
    rx -= 124;
    const cx = rx + 62;
    const cy = lowerBottom - LOWER_H + 62;
    ops.push(...ring({ cx, cy, r: 62, thickness: 12, value: sg.won, max: sg.played, color: THEME.sky, track: THEME.surface2 }));
    ops.push(...gameIcon({ x: cx - 30, y: cy - 30, size: 60, slug: sg.slug }));
    ops.push(text({ x: rx, top: cy + 62 + 14, lh: 22, text: "YOUR GAME", size: 18, color: THEME.sky, ls: 0.5 }));
    const cap = wrap(sg.caption, 14, 124, m.spline).slice(0, 3);
    cap.forEach((ln, i) => ops.push(text({ x: rx, top: cy + 62 + 40 + i * 18, lh: 18, text: ln, size: 14, weight: 500, font: "spline", color: CREAM })));
    rx -= 24;
  }
  if (hasStreak && model.streak) {
    const st = model.streak;
    rx -= 124;
    ops.push({ t: "rect", x: R(rx), y: R(lowerBottom - LOWER_H), w: R(124), h: R(LOWER_H), r: R(62), fill: THEME.orange });
    const nSize = fitSize(String(st.n), 96, 112);
    const nH = nSize * 0.88;
    const nTop = lowerBottom - LOWER_H + 62;
    ops.push(text({ x: rx, top: nTop + nSize * HERO_DY, lh: nH, text: String(st.n), size: nSize, color: THEME.bg, align: "center", w: 124 }));
    const words = st.label.split(" ");
    words.forEach((wd, i) => ops.push(text({ x: rx, top: nTop + nH + 14 + i * 17, lh: 17, text: wd, size: 15, color: THEME.bg, align: "center", w: 124 })));
  }
  return ops;
}
