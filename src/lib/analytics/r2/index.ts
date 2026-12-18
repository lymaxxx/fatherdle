import type { R2Context, R2Payload } from "./types";
import { buildLeague } from "./league";
import { buildWeek } from "./week";
import { buildFeed } from "./feed";
import { buildStats } from "./stats";
import { buildGame } from "./game";
import { buildPlayer } from "./player";
import { buildWrapped } from "../wrapped";

export type { R2Context, R2Payload } from "./types";

/**
 * Builds the extra blocks the v2 redesign needs. One module per page in this folder; only called when `?v=2`.
 * `league` is only built for the league/default view without a week (it recomputes today's board).
 * `feed` is only built when the request is the feed view (`view=feed`); the route then skips everything else
 * (lean payload: `{ r2: { feed }, todayDate, room, players }`). Later views should do the same.
 * `week` is only built when the request names a week (the week overview page).
 */
export function buildR2(ctx: R2Context): R2Payload {
  const out: R2Payload = {};
  // League block: only for the League page (default view). Feed, week overview and the shell don't need it.
  if (!ctx.feed && !ctx.week && (!ctx.view || ctx.view === "league")) out.league = buildLeague(ctx);
  if (ctx.week) {
    const week = buildWeek(ctx, ctx.week);
    if (week) out.week = week;
  }
  if (ctx.feed) out.feed = buildFeed(ctx);
  // Statistics (step 4): lean view=stats only.
  if (ctx.view === "stats") out.stats = buildStats(ctx);

  // Game block (`view=game`): the route skips everything else (lean payload: { r2: { game }, todayDate, room, players }).
  if (ctx.view === "game" && ctx.gameSlug !== undefined) out.game = buildGame(ctx);
  // Player block (`view=player`): lean payload like the game view.
  if (ctx.view === "player") out.player = buildPlayer(ctx);
  // Wrapped '26 (`view=wrapped`): lean payload like the game view.
  if (ctx.view === "wrapped") {
    const wrapped = buildWrapped(ctx);
    if (wrapped) out.wrapped = wrapped;
  }
  return out;
}
