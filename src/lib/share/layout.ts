/** Pure share-card layout helpers (handover §3). All units are the 540x675 design scale unless noted. */

export const DESIGN_W = 540;
export const DESIGN_H = 675;
/** Export scale: design px -> 1080x1350 px. */
export const S = 2;

/** Anton caps width is about 0.52 x fontSize per letter (conservative). */
export const fitSize = (text: string, boxWidth: number, max: number, min = 0): number =>
  Math.max(min, Math.min(max, Math.floor(boxWidth / (text.length * 0.52))));

export type NumberMode = "full" | "tight" | "round";

const trim1 = (n: number) => n.toFixed(1);

export function formatNumber(n: number, mode: NumberMode = "full"): string {
  if (mode === "tight" && Math.abs(n) >= 10000) return `${trim1(n / 1000)}K`;
  if (mode === "round" && Math.abs(n) >= 1000) return `${trim1(n / 1000)}k`;
  return Math.round(n).toLocaleString("en-US");
}

export type StackItem = { h: number } | { spacer: true } | { flex: true; min?: number };

/** Resolved y and height per item. Spacers and flex items split whatever room is left. */
export function stackLayout(
  items: StackItem[],
  { top, bottom, gap }: { top: number; bottom: number; gap: number },
): { y: number[]; h: number[] } {
  const isFlex = (it: StackItem) => "spacer" in it || "flex" in it;
  const fixed = items.reduce((a, it) => a + ("h" in it ? it.h : 0), 0);
  const gaps = gap * Math.max(0, items.length - 1);
  const left = bottom - top - fixed - gaps;
  const flexes = items.filter(isFlex).length;
  const share = flexes && left > 0 ? left / flexes : 0;
  const y: number[] = [];
  const h: number[] = [];
  let cur = top;
  for (const it of items) {
    const ih = "h" in it ? it.h : "flex" in it ? Math.max(it.min ?? 0, share) : share;
    y.push(cur);
    h.push(ih);
    cur += ih + gap;
  }
  return { y, h };
}

/** y of each item in the stack. */
export const stack = (items: StackItem[], opts: { top: number; bottom: number; gap: number }): number[] =>
  stackLayout(items, opts).y;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Sticker centre: x = clamp(nameLeft + glyphWidth, 380, 452), y = name bottom - 8. */
export function placeSticker(nameLeft: number, nameBottom: number, glyphWidth: number): { cx: number; cy: number } {
  return { cx: clamp(nameLeft + glyphWidth, 380, 452), cy: nameBottom - 8 };
}

/** Approximate rendered width of Anton caps text. */
export const glyphWidth = (text: string, size: number) => text.length * 0.5 * size;

const shortName = (name: string) => {
  const parts = name.trim().split(/\s+/);
  return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0]}.` : parts[0];
};

/** Hero name text and size. Names are never truncated; below 48px fall back to nickname or "First L.". */
export function heroName(name: string, nickname: string | undefined, box: number, max: number): { text: string; size: number } {
  const full = name.toUpperCase();
  const size = fitSize(full, box, max);
  if (size >= 48) return { text: full, size };
  const alt = (nickname?.trim() ? nickname : shortName(name)).toUpperCase();
  return { text: alt, size: fitSize(alt, box, max) };
}

/** Game title beside the icon: full name, else shortName when the full name would drop below `min`. */
export function gameTitle(name: string, short: string, box = 386, max = 112, min = 48): { text: string; size: number } {
  const full = name.toUpperCase();
  const size = fitSize(full, box, max);
  if (size >= min) return { text: full, size };
  const s = short.toUpperCase();
  return { text: s, size: fitSize(s, box, max, min) };
}

/** Greedy word wrap. `measure` defaults to a conservative 0.5 x size per character. */
export function wrap(text: string, size: number, maxWidth: number, measure: (t: string, size: number) => number = (t, s) => t.length * 0.5 * s): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (cur && measure(next, size) > maxWidth) {
      lines.push(cur);
      cur = w;
    } else cur = next;
  }
  if (cur) lines.push(cur);
  return lines;
}
