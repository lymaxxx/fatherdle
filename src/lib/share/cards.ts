import type { Op } from "./render";
import type { GameCard, LeagueCard, MonthCard, ResultModule, TodayCard, TodayTableRow, WeekCard } from "../analytics/cards";
import { TROPHY } from "./render";
import { DESIGN_H, DESIGN_W, S, fitSize, heroName, stackLayout, wrap, type StackItem } from "./layout";
import { CARD_BG, THEME, inkOn, placeFill } from "./theme";
import { daySquare, gameIcon, pill, playerCircle, ring, wavyBadge, type MeasureFn } from "./primitives";
import { MODULE_H, VISUAL_H, layoutModule } from "./modules";
import { SLOT_H, burstFitsBeside, specialOps } from "./special";
import { starBurst } from "./primitives";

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
  // With one or two counted games the dots only repeat the points: drop the column
  const showDots = gamesCounted > 2;
  return {
    h,
    draw: (y0) => {
      const ops: Op[] = [
        ...(showDots ? [text({ x: 212, top: y0, lh: headH, text: "GAMES WON", size: 10, color: dim, ls: 1.5 })] : []),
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
        for (let k = 0; showDots && k < dots; k++) {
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


/** Badge centre x: the badge overlaps the end of the name (about 0.12 of its last glyph, plus the wavy edge and outline), clamped to the card. */
export const stickerCx = (right: number, r: number, lastGlyph: number) => Math.max(340, Math.min(452, right + r - 0.12 * lastGlyph));

/**
 * Hero name sized for a hero badge hanging off its end. With real (measured) glyph widths the badge
 * is placed so it covers at most 30% of the last glyph; when even the right-most placement would cover
 * more, the name is refitted into a narrower box (about 404), and below 64px the badge drops under it.
 */
export function heroForBadge(
  name: string, m: Measurers, box: number, max: number, badgeR: number, nameLeft = MARGIN,
): { text: string; size: number; badgeR: number; low: boolean; cx: number } {
  let hero = heroName(name, undefined, box, max);
  const info = (h: { text: string; size: number }) => {
    const gw = m.anton(h.text, h.size);
    const last = m.anton(h.text.slice(-1), h.size) || h.size * 0.45;
    return { gw, last, right: nameLeft + gw };
  };
  const tooLong = (h: { text: string; size: number }) => {
    const { right, last } = info(h);
    return right + badgeR - 0.12 * last > 452.5;
  };
  let guard = 0;
  while (tooLong(hero) && guard++ < 10) {
    const { gw, last } = info(hero);
    const maxRight = 452 - badgeR + 0.12 * last;
    const next = Math.floor(hero.size * Math.min(0.98, (maxRight - nameLeft) / gw));
    if (next < 64) {
      const r = Math.min(badgeR, 56);
      return { ...hero, badgeR: r, low: true, cx: stickerCx(nameLeft + gw, r, last) };
    }
    hero = { text: hero.text, size: next };
  }
  const { right, last } = info(hero);
  return { ...hero, badgeR, low: false, cx: stickerCx(right, badgeR, last) };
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
  let heroBadgeCx = 999;
  if (empty) {
    const size = Math.min(150, Math.floor(COL / (7 * 0.52)));
    heroLines = [{ text: "NOTHING", size }, { text: "YET", size }];
    outline = true;
  } else {
    let hero: { text: string; size: number } = heroName(model.name, undefined, COL, model.state === "low" ? 190 : 180);
    if (hasBadge) {
      const h = heroForBadge(model.name, m, COL, model.state === "low" ? 190 : 180, badgeR);
      hero = h;
      badgeR = h.badgeR;
      badgeLow = h.low;
      heroBadgeCx = h.cx;
    }
    heroLines = [hero];
  }
  const heroH = heroLines.reduce((a, l) => a + l.size * 0.88, 0);

  // Sentence
  // The badge hangs into the sentence rows: wrap the sentence clear of it
  const badgeCx = hasBadge ? heroBadgeCx : 999;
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
    const cy = badgeLow ? nameBottom + 20 : nameBottom - 8;
    ops.push(...wavyBadge({ cx: heroBadgeCx, cy, r: badgeR, text: model.verdict, fill: THEME.bg, ink: THEME.lime, outline: bgColor, rot: 8 }));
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
        const cy = nameTop + nameH + r - 8;
        out.push(...wavyBadge({ cx, cy, r, text: model.verdict, fill: THEME.pink, ink: THEME.bg, outline: bg, rot: -8 }));
      }
      return out;
    };
  }

  // Non-empty: hero, spacer, sentence, 26, lower block (the sentence sits on the lower block)
  const items: StackItem[] = empty
    ? [{ h: heroH }, { h: sentH }]
    : [{ h: heroH }, { spacer: true }, { h: sentH }, { h: 26 }, { h: LOWER_H }];
  const lay = stackLayout(items, { top: 62, bottom: BOTTOM, gap: empty ? 18 : 0 });
  const sentY = lay.y[empty ? 1 : 2];

  ops.push(...drawHero(lay.y[0]));
  sent.lines.forEach((ln, i) => {
    ops.push(text({ x: MARGIN, top: sentY + i * sentLH, lh: sentLH, text: ln, size: sent.size, weight: 500, font: "spline", color: CREAM }));
  });
  if (empty) return ops;

  // Lower block
  const y0 = lay.y[4];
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


// ---------------------------------------------------------------------------------------------
// Month / All-time card (handover §4.3)
// ---------------------------------------------------------------------------------------------

const INK = THEME.bg;
const RIVAL_W = 156;
const CAL_W = 312;
const PANEL_PAD_X = 22;
const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];

/** Largest size at which `text` is at most `box` wide (measured), capped at `max`. */
const fitMeasured = (text: string, m: Measurers, box: number, max: number) =>
  Math.floor(Math.min(max, box / Math.max(0.01, m.anton(text, 100) / 100)));

/** "10x 1st" style key with coloured dots, laid out in one row. */
function placeKey(items: Array<{ n: number; label: string; fill: string }>, x: number, y: number, maxW: number, m: Measurers): Op[] {
  const shown = items.filter((i) => i.n > 0);
  if (!shown.length) return [];
  let size = 13;
  const widthAt = (sz: number) => shown.reduce((a, i) => a + 10 + 6 + m.spline(`${i.n}× ${i.label}`, sz), 0) + 14 * (shown.length - 1);
  while (widthAt(size) > maxW && size > 9) size -= 1;
  const ops: Op[] = [];
  let cx = x;
  for (const i of shown) {
    const label = `${i.n}× ${i.label}`;
    ops.push({ t: "circle", x: R(cx), y: R(y + 2), d: R(10), fill: i.fill });
    ops.push(text({ x: cx + 16, top: y - 2, lh: 18, text: label, size, weight: 500, font: "spline", color: THEME.cream }));
    cx += 16 + m.spline(label, size) + 14;
  }
  return ops;
}

function calendarPanel(cal: NonNullable<MonthCard["calendar"]>, x: number, top: number, w: number, h: number, m: Measurers): Op[] {
  const ops: Op[] = [{ t: "rect", x: R(x), y: R(top), w: R(w), h: R(h), r: R(26), fill: INK }];
  const innerW = w - PANEL_PAD_X * 2;
  const wide = w !== CAL_W;
  // Label pinned to the top, key pinned to the bottom, header + grid centred between them
  const labelY = top + 20;
  const keyY = top + h - 22 - 12;
  ops.push(text({ x: x + PANEL_PAD_X, top: labelY, lh: 16, text: `${cal.monthLabel} BY PLACE`, size: 12, color: THEME.muted, ls: 2 }));
  // Whole leading weeks before the player's first result are dropped, not drawn blank
  let lead = 0;
  while (lead < cal.days.length && cal.days[lead].place === "blank") lead++;
  const skipRows = Math.floor((cal.firstWeekday + lead) / 7);
  const skip = skipRows * 7;
  const rows = Math.ceil((cal.firstWeekday + cal.days.length - skip) / 7);
  const headH = 16;
  const headGap = 8;
  const regionTop = labelY + 16 + 6;
  const regionBottom = keyY - 8;
  const maxPitch = wide ? 57 : 39;
  const rowPitch = Math.min(maxPitch, (regionBottom - regionTop - headH - headGap + 5) / rows);
  const colPitch = Math.min(maxPitch, (innerW + 5) / 7);
  const sq = Math.max(20, Math.min(wide ? 52 : 34, rowPitch - 5, colPitch - 5));
  const pitch = Math.min(rowPitch, colPitch);
  const gridH = headH + headGap + rows * pitch - (pitch - sq);
  const headTop = regionTop + Math.max(0, (regionBottom - regionTop - gridH) / 2);
  const gridTop = headTop + headH + headGap;
  const gx = x + PANEL_PAD_X;
  WEEKDAYS.forEach((d, i) => {
    ops.push(text({ x: gx + i * pitch, top: headTop, lh: headH, text: d, size: 11, color: THEME.muted, align: "center", w: sq }));
  });
  cal.days.forEach((d, i) => {
    const slot = cal.firstWeekday + i - skip;
    if (slot < 0) return;
    const dx = gx + (slot % 7) * pitch;
    const dy = gridTop + Math.floor(slot / 7) * pitch;
    ops.push(...daySquare({ x: dx, y: dy, size: sq, place: d.place }));
    if (d.place === "blank") return;
    const onPlace = typeof d.place === "number" && d.place <= 3;
    ops.push(text({ x: dx, top: dy, lh: sq, text: String(d.date), size: sq * 0.38, weight: 700, font: "spline", color: onPlace ? INK : THEME.muted, align: "center", w: sq }));
  });
  const c = cal.counts;
  ops.push(
    ...placeKey(
      [
        { n: c.first, label: "1st", fill: THEME.lime },
        { n: c.second, label: "2nd", fill: THEME.cream },
        { n: c.third, label: "3rd", fill: THEME.sand },
        { n: c.fourthPlus, label: "4th+", fill: THEME.surface2 },
      ],
      x + PANEL_PAD_X, keyY, innerW, m,
    ),
  );
  return ops;
}

/** All time: one cell per completed league week, coloured by podium place. */
function trophyPanel(trophies: NonNullable<MonthCard["trophies"]>, x: number, top: number, w: number, h: number, m: Measurers): Op[] {
  const ops: Op[] = [{ t: "rect", x: R(x), y: R(top), w: R(w), h: R(h), r: R(26), fill: INK }];
  const innerW = w - PANEL_PAD_X * 2;
  ops.push(text({ x: x + PANEL_PAD_X, top: top + 20, lh: 16, text: "WEEKS BY FINISH", size: 12, color: THEME.muted, ls: 2 }));
  const gridTop0 = top + 52;
  const avail = h - 52 - 50;
  let c = 56;
  let cols = 1;
  let rows = 1;
  let shown = trophies;
  for (; c >= 24; c -= 2) {
    cols = Math.max(1, Math.floor((innerW + 6) / (c + 6)));
    rows = Math.ceil(trophies.length / cols);
    if (rows * (c + 6) - 6 <= avail) break;
  }
  const maxCells = cols * Math.max(1, Math.floor((avail + 6) / (c + 6)));
  if (trophies.length > maxCells) shown = trophies.slice(-maxCells);
  rows = Math.ceil(shown.length / cols);
  const gridW = Math.min(shown.length, cols) * (c + 6) - 6;
  const gx = x + PANEL_PAD_X;
  const gridH = rows * (c + 6) - 6;
  const gridTop = gridTop0 + Math.max(0, (avail - gridH) / 2);
  shown.forEach((t, i) => {
    const dx = gx + (i % cols) * (c + 6);
    const dy = gridTop + Math.floor(i / cols) * (c + 6);
    ops.push(...daySquare({ x: dx, y: dy, size: c, place: t.place }));
    ops.push(text({ x: dx, top: dy, lh: c, text: t.weekLabel, size: c * 0.34, color: t.place ? INK : THEME.muted, align: "center", w: c }));
  });
  const n = (p: number) => trophies.filter((t) => t.place === p).length;
  ops.push(
    ...placeKey(
      [
        { n: n(1), label: "1st", fill: THEME.lime },
        { n: n(2), label: "2nd", fill: THEME.cream },
        { n: n(3), label: "3rd", fill: THEME.sand },
        { n: trophies.filter((t) => t.place === null).length, label: "4th+", fill: THEME.surface2 },
      ],
      x + PANEL_PAD_X, top + h - 22 - 12, innerW, m,
    ),
  );
  return ops;
}

function rivalColumn(rv: NonNullable<MonthCard["rival"]>, x: number, top: number, h: number, bg: string, m: Measurers): Op[] {
  const ops: Op[] = [text({ x, top, lh: 16, text: "THE RIVAL", size: 12, color: INK, ls: 2 })];
  const circleD = 40;
  const avail = h - 26 - circleD - 10;
  const gapN = 14;
  let nSize = Math.floor(Math.min(120, (avail - gapN) / 1.76));
  const won = String(rv.won);
  const lost = String(rv.lost);
  const wordW = m.anton("LOST", 20) + 4;
  const wide = () => Math.max(m.anton(won, nSize), m.anton(lost, nSize));
  while (wide() + 10 + wordW > RIVAL_W && nSize > 40) nSize -= 4;
  const nH = nSize * 0.88;
  const numTop = top + 26;
  const wx = x + wide() + 10;
  const rows: Array<[string, string, string]> = [[won, "WON", INK], [lost, "LOST", `${INK}73`]];
  rows.forEach(([num, word, color], i) => {
    const y = numTop + i * (nH + gapN);
    ops.push(text({ x, top: y + nSize * HERO_DY, lh: nH, text: num, size: nSize, color }));
    const wh = 20 * 0.88;
    ops.push(text({ x: wx, top: y + nH - wh + 20 * HERO_DY, lh: wh, text: word, size: 20, color }));
  });
  const cy = top + h - circleD;
  const circ = playerCircle({ x, y: cy, d: circleD, color: rv.color, initial: rv.initial, bg, ink: INK });
  circ[0] = { t: "circle", x: R(x), y: R(cy), d: R(circleD), fill: rv.color, stroke: INK, strokeWidth: R(2) };
  ops.push(...circ);
  const clip = (t: string, size: number, maxW: number) => {
    let out = t;
    while (out.length > 3 && m.spline(out, size) > maxW) out = `${out.slice(0, -2)}…`;
    return out;
  };
  const tx = x + circleD + 8;
  const tw = RIVAL_W - circleD - 8;
  ops.push(text({ x: tx, top: cy + 2, lh: 18, text: clip(`vs ${rv.name}`, 15, tw), size: 15, weight: 600, font: "spline", color: INK }));
  ops.push(text({ x: tx, top: cy + 20, lh: 18, text: clip(`${rv.shared} shared days`, 15, tw), size: 15, weight: 500, font: "spline", color: INK }));
  return ops;
}

export function buildMonthCardOps(model: MonthCard, measurers: Measurers = approxMeasurers): Op[] {
  const m = measurers;
  const bg = CARD_BG.month;
  const ops: Op[] = [{ t: "rect", x: 0, y: 0, w: R(DESIGN_W), h: R(DESIGN_H), r: R(24), fill: bg }];
  ops.push(text({ x: MARGIN, top: 28, lh: 16, text: model.metaLeft, size: 13, color: INK, ls: 2 }));
  ops.push(
    text({
      x: MARGIN + COL - 320, top: 28, lh: 16, text: model.isLive && model.period !== "all" ? `LIVE · ${model.metaRight}` : model.metaRight,
      size: 13, color: INK, ls: 2, align: "right", w: 320,
    }),
  );

  const sent = sentenceLines(model.sentence, m, 300);
  const sentLH = sent.size * 1.2;
  const sentH = sent.lines.length * sentLH;
  const pbH = model.pb ? 26 : 0;
  const hasPanel = !!(model.calendar || (model.trophies && model.trophies.length));
  const hasRival = !!model.rival;
  const gap = 18;
  const TOP = 60;
  const BOTTOM_MIN = 230;

  // Hero: leave BOTTOM_MIN for the bottom block
  const heroMax = Math.min(190, Math.floor((PANEL_BOTTOM - TOP - sentH - pbH - gap * (model.pb ? 3 : 2) - (hasPanel || hasRival ? BOTTOM_MIN : 0)) / 0.88));
  const badgeR = 60;
  const persona = model.persona;
  let hero: { text: string; size: number };
  let r = badgeR;
  let heroCx = 420;
  if (persona) {
    const h = heroForBadge(model.name, m, 400, heroMax, badgeR);
    hero = h;
    r = h.badgeR;
    heroCx = h.cx;
  } else hero = heroName(model.name, undefined, COL, heroMax);
  const heroH = hero.size * 0.88;

  const items: StackItem[] = [{ h: heroH }, { h: sentH }];
  if (model.pb) items.push({ h: pbH });
  items.push({ flex: true, min: 0 });
  const lay = stackLayout(items, { top: TOP, bottom: PANEL_BOTTOM, gap });

  ops.push(text({ x: MARGIN, top: lay.y[0] + hero.size * HERO_DY, lh: heroH, text: hero.text, size: hero.size, color: INK }));
  if (persona) {
    const cx = heroCx;
    ops.push(...wavyBadge({ cx, cy: Math.max(lay.y[0] + heroH * 0.42, 60 + r + 4), r, text: persona.lines, fill: THEME.cream, ink: INK, outline: bg, rot: 9 }));
  }
  sent.lines.forEach((ln, i) => {
    ops.push(text({ x: MARGIN, top: lay.y[1] + i * sentLH, lh: sentLH, text: ln, size: sent.size, weight: 500, font: "spline", color: INK }));
  });
  if (model.pb) ops.push(...pill({ x: MARGIN, y: lay.y[2], text: model.pb.text, fill: THEME.hot, ink: INK, size: 13, measure: m.anton }).ops);

  if (!hasPanel && !hasRival) return ops;
  // The bottom block is flex:1: it starts right after the PB pill / sentence and runs to the bottom margin
  const top = lay.y[items.length - 1];
  const panelH = PANEL_BOTTOM - top;
  const panelW = hasRival ? CAL_W : COL;
  if (hasPanel) {
    if (model.calendar) ops.push(...calendarPanel(model.calendar, MARGIN, top, panelW, panelH, m));
    else if (model.trophies) ops.push(...trophyPanel(model.trophies, MARGIN, top, panelW, panelH, m));
  }
  if (model.rival) {
    const rx = hasPanel ? MARGIN + CAL_W + 16 : MARGIN;
    ops.push(...rivalColumn(model.rival, rx, top, panelH, bg, m));
  }
  return ops;
}

// ---------------------------------------------------------------------------------------------
// League card (handover §4.4)
// ---------------------------------------------------------------------------------------------

export function buildLeagueCardOps(model: LeagueCard, measurers: Measurers = approxMeasurers): Op[] {
  const m = measurers;
  const bg = CARD_BG.league;
  const ops: Op[] = [{ t: "rect", x: 0, y: 0, w: R(DESIGN_W), h: R(DESIGN_H), r: R(24), fill: bg }];
  ops.push(text({ x: MARGIN, top: 28, lh: 16, text: model.metaLeft, size: 13, color: INK, ls: 2 }));
  ops.push(
    text({
      x: MARGIN + COL - 320, top: 28, lh: 16, text: model.isLive ? `LIVE · ${model.metaRight}` : model.metaRight,
      size: 13, color: INK, ls: 2, align: "right", w: 320,
    }),
  );

  const empty = model.state === "empty";
  const rows = empty ? [] : model.rows.slice(0, 8);
  const n = rows.length;
  const headH = 16;
  const HEAD_GAP = 6; // header + gap = 22
  const TABLE_BOTTOM = 640;
  const TABLE_GAP = 24;
  const minTableH = n ? headH + HEAD_GAP + n * 36 : 0;
  const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

  // Title (cream); the trophy circle sits top-right on final cards only
  const title = model.title;
  const titleSize = Math.max(48, fitMeasured(title, m, model.isLive ? 440 : 384, 104));
  const titleTop = 54;
  const titleH = titleSize * 0.88;
  ops.push(text({ x: MARGIN, top: titleTop + titleSize * HERO_DY, lh: titleH, text: title, size: titleSize, color: CREAM }));
  if (!model.isLive) {
    const tcx = 466;
    const tcy = 90;
    ops.push({ t: "circle", x: R(tcx - 46), y: R(tcy - 46), d: R(92), fill: INK });
    ops.push({ t: "icon", x: R(tcx - 23), y: R(tcy - 23), size: R(46), color: THEME.lime, paths: TROPHY });
  }

  // Sentence first (its height bounds the name), then the name
  let sent = sentenceLines(model.sentence, m, 320);
  let sentLH = sent.size * 1.2;
  let sentH = sent.lines.length * sentLH;
  const nameTop = titleTop + titleH + 14;
  const names = (model.names.length ? model.names : [model.name]).map((nm) => nm.toUpperCase());
  const nLines = Math.min(names.length, 3);
  const lineGap = 6;
  // The hero name is fitted assuming the minimum table height; any leftover goes to the table rows
  const availName = TABLE_BOTTOM - minTableH - (n ? TABLE_GAP : 0) - sentH - 20 - nameTop;
  const maxByHeight = Math.floor((availName - lineGap * (nLines - 1)) / (0.88 * nLines));
  const maxSize = Math.min(nLines === 1 ? 168 : nLines === 2 ? 104 : 72, maxByHeight);
  let lines = nLines === 1 ? [heroName(names[0], undefined, 330, 168).text] : names.slice(0, 3);
  let size = Math.max(40, Math.min(...lines.map((l) => fitMeasured(l, m, 330, maxSize))));
  if (nLines === 1) {
    const alt = heroName(model.names[0] ?? model.name, undefined, 330, maxSize);
    lines = [alt.text];
    size = Math.max(40, Math.min(fitMeasured(alt.text, m, 330, maxSize), maxSize));
  }
  const lineH = size * 0.88;
  const nameBlockH = lineH * lines.length + lineGap * (lines.length - 1);
  lines.forEach((l, i) => {
    const y = nameTop + i * (lineH + lineGap);
    ops.push(text({ x: MARGIN, top: y + size * HERO_DY, lh: lineH, text: l, size, color: INK }));
  });

  // Verdict badge: overlaps the end of the widest name line, centred on the first line
  let badgeBox: { x: number; y: number; w: number; h: number } | null = null;
  if (model.verdict && !empty) {
    const widest = Math.max(...lines.map((l) => m.anton(l, size)));
    const r = 62;
    const cx = Math.min(452, MARGIN + widest + 0.8 * r);
    const cy = nameTop + 0.5 * lineH;
    badgeBox = { x: cx - r - 8, y: cy - r - 8, w: 2 * r + 16, h: 2 * r + 16 };
    ops.push(...wavyBadge({ cx, cy, r, text: model.verdict, fill: THEME.lime, ink: INK, outline: bg, rot: -8 }));
  }

  const sentTop = nameTop + nameBlockH + 20;
  // A badge hanging below the name must not sit on the sentence: wrap the sentence clear of it
  if (badgeBox && badgeBox.y + badgeBox.h > sentTop) {
    sent = sentenceLines(model.sentence, m, Math.max(190, badgeBox.x - 10 - MARGIN));
    sentLH = sent.size * 1.2;
    sentH = sent.lines.length * sentLH;
  }
  sent.lines.forEach((ln, i) => {
    ops.push(text({ x: MARGIN, top: sentTop + i * sentLH, lh: sentLH, text: ln, size: sent.size, weight: 500, font: "spline", color: INK }));
  });
  if (!rows.length) return ops;

  // Table anchored 24 below the sentence; leftover space stays at the bottom
  const t0 = sentTop + sentH + TABLE_GAP;
  const rh = clamp(Math.floor((TABLE_BOTTOM - t0 - (headH + HEAD_GAP)) / n), 36, 52);
  const days = Math.max(1, ...rows.map((r) => r.daysTotal));
  const pitch = 13;
  const dotsEnd = 458;
  const dotsX = dotsEnd - days * pitch + (pitch - 9);
  const dim = "#12121299";
  ops.push(text({ x: dotsX, top: t0, lh: headH, text: "DAYS WON", size: 10, color: dim, ls: 1.5 }));
  ops.push(text({ x: 412, top: t0, lh: headH, text: "PTS", size: 10, color: dim, ls: 1.5, align: "right", w: 100 }));
  const numSize = Math.round(rh * 0.55);
  rows.forEach((r, i) => {
    const y = t0 + headH + HEAD_GAP + i * rh;
    const leader = r.rank === 1;
    const fg = leader ? THEME.lime : INK;
    const ph = rh - 4;
    if (leader) ops.push({ t: "rect", x: R(MARGIN), y: R(y), w: R(COL), h: R(ph), r: R(ph / 2), fill: INK });
    else ops.push({ t: "rect", x: R(MARGIN), y: R(y + ph - 1), w: R(COL), h: R(1), fill: "#12121233" });
    const cy = y + ph / 2;
    const numH = numSize * 0.88;
    ops.push(text({ x: MARGIN + 18, top: cy - numH / 2 + numSize * HERO_DY, lh: numH, text: String(r.rank), size: numSize, color: fg }));
    ops.push(text({ x: MARGIN + 50, top: cy - 12, lh: 24, text: r.name, size: rh >= 44 ? 18 : 16, weight: 600, font: "spline", color: fg }));
    for (let k = 0; k < r.daysTotal; k++) {
      ops.push({
        t: "circle", x: R(dotsX + k * pitch), y: R(cy - 4.5), d: R(9),
        fill: k < r.daysWon ? fg : leader ? "#E6EB5E40" : "#12121233",
      });
    }
    ops.push(text({ x: 412, top: cy - numH / 2 + numSize * HERO_DY, lh: numH, text: String(r.points), size: numSize, color: fg, align: "right", w: 92 }));
  });
  return ops;
}

// ---------------------------------------------------------------------------------------------
// Game card (handover section 4.5)
// ---------------------------------------------------------------------------------------------

export interface Rect { x: number; y: number; w: number; h: number }

export interface GameCardLayout {
  ops: Op[];
  /** Design-unit bounds of the elements that must not be covered by the record burst. */
  ring: Rect | null;
  slot: Rect | null;
  burst: Rect | null;
  /** Number of star bursts drawn (at most 1). */
  stars: number;
}

const intersects = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const GAME_TRACK = "#5F8DB9";

export function layoutGameCard(model: GameCard, measurers: Measurers = approxMeasurers): GameCardLayout {
  const m = measurers;
  const bg = CARD_BG.game;
  const ops: Op[] = [{ t: "rect", x: 0, y: 0, w: R(DESIGN_W), h: R(DESIGN_H), r: R(24), fill: bg }];
  ops.push(text({ x: MARGIN, top: 28, lh: 16, text: model.metaLeft, size: 13, color: INK, ls: 2 }));
  ops.push(
    text({
      x: MARGIN + COL - 320, top: 28, lh: 16, text: model.isLive && model.period !== "all" ? `LIVE · ${model.metaRight}` : model.metaRight,
      size: 13, color: INK, ls: 2, align: "right", w: 320,
    }),
  );

  // Icon + title, the title vertically centred on the icon
  const ICON = 84;
  const iconY = 64;
  const rowCy = iconY + ICON / 2;
  // A title-end record burst needs room to overlap only the last glyph: refit the title narrower
  const hasTitleBurst = !!model.record && !(model.special && burstFitsBeside(model.special.kind));
  const titleBox = hasTitleBurst ? 277 : 386;
  const full = model.name.toUpperCase();
  let title = { text: full, size: fitMeasured(full, m, titleBox, 112) };
  if (title.size < 48) {
    const sh = model.short.toUpperCase();
    title = { text: sh, size: Math.max(48, fitMeasured(sh, m, titleBox, 112)) };
  }
  const titleLH = title.size * 0.88;
  const titleX = MARGIN + ICON + 14;
  const titleTop = rowCy - titleLH / 2;
  const titleBottom = titleTop + titleLH;
  ops.push(...gameIcon({ x: MARGIN, y: iconY, size: ICON, slug: model.slug }));
  ops.push(text({ x: titleX, top: titleTop + title.size * HERO_DY, lh: titleLH, text: title.text, size: title.size, color: INK }));

  const slot = model.special;
  const record = model.record;
  const cellBurst = !!record && !!slot && burstFitsBeside(slot.kind);
  const titleBurst = !!record && !cellBurst;
  const BURST_R = 59;

  // Special slot, bottom-anchored (removed entirely when null: the stack closes up)
  const slotBottom = 650;
  const slotRect: Rect | null = slot ? { x: MARGIN, y: slotBottom - SLOT_H, w: cellBurst && slot.kind !== "maptapRings" ? COL * 0.75 : COL, h: SLOT_H } : null;
  const limit = slotRect ? slotRect.y - 14 : 640;

  // Record burst
  let burst: Rect | null = null;
  let burstOps: Op[] = [];
  const burstBox = (cx: number, cy: number): Rect => ({ x: cx - BURST_R, y: cy - BURST_R, w: BURST_R * 2, h: BURST_R * 2 });
  if (record) {
    let cx: number;
    let cy: number;
    if (cellBurst && slotRect) {
      cx = MARGIN + COL - (COL * 0.25) / 2;
      cy = slotRect.y + SLOT_H / 2;
    } else {
      const last = m.anton(title.text.slice(-1), title.size) || title.size * 0.45;
      const right = titleX + m.anton(title.text, title.size);
      cx = Math.max(340, Math.min(MARGIN + COL - BURST_R + 2, right + BURST_R - 0.12 * last));
      cy = titleBottom - 8;
    }
    burst = burstBox(cx, cy);
    burstOps = starBurst({ cx, cy, r: BURST_R, text: record.lines, fill: THEME.cream, ink: INK, outline: bg, rot: -10 });
    // outline is 2.5 design px in the card colour
  }

  // Win-share ring, right-aligned. It steps down if a title-end burst would sit on it.
  const RING_D = 226;
  const ringX = MARGIN + COL - RING_D;
  let ring: Rect | null = null;
  const win = model.winner;
  if (win && win.played > 0) {
    let ringY = 176;
    if (titleBurst && burst) {
      const probe = () => ({ x: ringX, y: ringY, w: RING_D, h: RING_D });
      while (intersects(probe(), burst) && ringY < limit - RING_D) ringY += 2;
    }
    ring = { x: ringX, y: ringY, w: RING_D, h: RING_D };
  }

  // Sentence + rest list on the left
  const midTop = 196;
  const sentW = ring ? 240 : COL;
  const sent = sentenceLines(model.sentence, m, sentW);
  const sentLH = sent.size * 1.2;
  sent.lines.forEach((ln, i) => {
    ops.push(text({ x: MARGIN, top: midTop + i * sentLH, lh: sentLH, text: ln, size: sent.size, weight: 500, font: "spline", color: INK }));
  });
  const sentBottom = midTop + sent.lines.length * sentLH;

  if (ring && win) {
    const cx = ring.x + RING_D / 2;
    const cy = ring.y + RING_D / 2;
    const r = RING_D / 2;
    const thick = r * (1 - 0.66);
    const base = { t: "arc" as const, cx: R(cx), cy: R(cy), r: R(r), thickness: R(thick) };
    ops.push({ ...base, start: 0, end: 1, color: GAME_TRACK });
    ops.push({ ...base, start: 0, end: Math.min(1, win.won / win.played), color: INK });
    const nm = win.name.toUpperCase();
    const ns = Math.max(24, fitMeasured(nm, m, 128, 54));
    const nh = ns * 0.88;
    ops.push(text({ x: cx - 70, top: cy - nh / 2 - 10 + ns * HERO_DY, lh: nh, text: nm, size: ns, color: INK, align: "center", w: 140 }));
    ops.push(text({ x: cx - 70, top: cy + nh / 2 - 6, lh: 20, text: `won ${win.won} of ${win.played} days`, size: 15, weight: 600, font: "spline", color: INK, align: "center", w: 140 }));
  }

  const rest = model.rest;
  if (rest.length && model.daysTotal > 0) {
    const labelY = sentBottom + 22;
    ops.push(text({ x: MARGIN, top: labelY, lh: 14, text: "DAYS WON · THE REST", size: 12, color: INK, ls: 2 }));
    const listTop = labelY + 26;
    const avail = limit - listTop;
    const maxRows = Math.max(1, Math.floor(avail / 26));
    const shown = rest.slice(0, maxRows);
    const pitch = Math.max(26, Math.min(44, Math.floor(avail / shown.length)));
    const circle = pitch >= 38 ? 32 : pitch >= 32 ? 28 : 24;
    const nameSize = pitch >= 38 ? 18 : 16;
    const nameW = Math.min(96, Math.max(...shown.map((r) => m.spline(r.name, nameSize))));
    const dotsX = MARGIN + circle + 12 + nameW + 14;
    const dotsMaxW = (ring ? ring.x - 14 : MARGIN + COL) - dotsX;
    const n = model.daysTotal;
    const dpitch = Math.min(19, dotsMaxW / n);
    const barMode = dpitch < 5;
    shown.forEach((r, i) => {
      const cy = listTop + pitch * i + pitch / 2;
      const c = playerCircle({ x: MARGIN, y: cy - circle / 2, d: circle, color: r.color, initial: r.initial, bg, ink: INK });
      c[0] = { t: "circle", x: R(MARGIN), y: R(cy - circle / 2), d: R(circle), fill: r.color, stroke: INK, strokeWidth: R(2) };
      ops.push(...c);
      ops.push(text({ x: MARGIN + circle + 12, top: cy - 12, lh: 24, text: r.name, size: nameSize, weight: 600, font: "spline", color: INK }));
      if (barMode) {
        ops.push({ t: "rect", x: R(dotsX), y: R(cy - 4), w: R(dotsMaxW), h: R(8), r: R(4), fill: "#12121230" });
        if (r.won > 0) ops.push({ t: "rect", x: R(dotsX), y: R(cy - 4), w: R(Math.max(8, (dotsMaxW * r.won) / n)), h: R(8), r: R(4), fill: INK });
      } else {
        const d = Math.min(13, dpitch * 0.7);
        for (let k = 0; k < n; k++) {
          ops.push({ t: "circle", x: R(dotsX + k * dpitch), y: R(cy - d / 2), d: R(d), fill: k < r.won ? INK : "#12121230" });
        }
      }
    });
  }

  if (slot && slotRect) {
    ops.push(...specialOps(slot, slotRect, { cells: cellBurst ? 4 : 3, gameShort: model.short, m }));
  }
  ops.push(...burstOps);
  return { ops, ring, slot: slotRect, burst, stars: burst ? 1 : 0 };
}

export function buildGameCardOps(model: GameCard, measurers: Measurers = approxMeasurers): Op[] {
  return layoutGameCard(model, measurers).ops;
}
