import type { R2StatsBlock } from "@/lib/analytics/r2/stats-types";

export interface StatsRow {
  kind: "band" | "grid";
  blocks: R2StatsBlock[];
  cols: string;
  hero: boolean;
  key: string;
}

const T2 = ["1fr 1fr", "3fr 2fr", "2fr 3fr"];
const T3 = ["1fr 1fr 1fr", "3fr 2fr 2fr", "2fr 3fr 2fr"];

/**
 * Packs the blocks (already ordered and gated by the server) into rows:
 * a hero row (large + tall), then rows of matching heights (2/3 + 1/3, halves, thirds), with bands as their own rows.
 * Two neighbouring rows never share the same column template.
 */
export function packRows(blocks: R2StatsBlock[]): StatsRow[] {
  const queue = [...blocks];
  const rows: StatsRow[] = [];
  let last = "";
  const push = (kind: StatsRow["kind"], bs: R2StatsBlock[], cols: string, hero = false) => {
    rows.push({ kind, blocks: bs, cols, hero, key: bs.map((b) => b.id).join("+") });
    last = kind === "band" ? "band" : `${bs.length}:${cols}`;
  };

  const sizeAt = (i: number): string | undefined => queue[i]?.size;
  if (sizeAt(0) === "large") {
    const h = queue.shift()!;
    if (sizeAt(0) === "tall") push("grid", [h, queue.shift()!], "2fr 1fr", true);
    else push("grid", [h], "1fr", true);
  }

  while (queue.length) {
    if (sizeAt(0) === "band") {
      push("band", [queue.shift()!], "1fr");
      continue;
    }
    const run: R2StatsBlock[] = [];
    while (queue.length && sizeAt(0) !== "band") run.push(queue.shift()!);
    while (run.length) {
      // a lone block before a band would stretch across the page: pull the first block after the band up beside it
      if (run.length === 1 && sizeAt(0) === "band" && queue.length > 1 && sizeAt(1) !== "band") run.push(queue.splice(1, 1)[0]);
      const wide = (b?: R2StatsBlock) => b?.size === "wide" || b?.size === "large";
      let take = wide(run[0]) || wide(run[1]) ? 2 : 3;
      take = Math.min(take, run.length);
      if (run.length - take === 1) take = take === 3 ? 2 : run.length >= 3 && !wide(run[2]) ? 3 : take;
      const bs = run.splice(0, take);
      let cols = "1fr";
      // a block with nothing to sit beside keeps its natural width; the empty track stays empty
      if (bs.length === 1) cols = wide(bs[0]) ? "2fr 1fr" : "1fr 1fr";
      else if (bs.length === 2) {
        const [a, b] = bs;
        if (wide(a) && !wide(b)) cols = "2fr 1fr";
        else if (!wide(a) && wide(b)) cols = "1fr 2fr";
        else cols = T2.find((t) => `2:${t}` !== last) ?? T2[0];
      } else if (bs.length === 3) {
        cols = T3.find((t) => `3:${t}` !== last) ?? T3[0];
      }
      push("grid", bs, cols);
    }
  }
  return rows;
}
