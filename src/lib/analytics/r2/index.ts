import type { R2Context, R2Payload } from "./types";
import { buildLeague } from "./league";
import { buildWeek } from "./week";
import { buildFeed } from "./feed";

export type { R2Context, R2Payload } from "./types";

/**
 * Builds the extra blocks the v2 redesign needs. One module per page in this folder; only called when `?v=2`.
 * `feed` is only built when the request is the feed view (`view=feed`).
 * `week` is only built when the request names a week (the week overview page).
 */
export function buildR2(ctx: R2Context): R2Payload {
  const out: R2Payload = { league: buildLeague(ctx) };
  if (ctx.week) {
    const week = buildWeek(ctx, ctx.week);
    if (week) out.week = week;
  }
  if (ctx.feed) out.feed = buildFeed(ctx);
  return out;
}
