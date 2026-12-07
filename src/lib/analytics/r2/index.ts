import type { R2Context, R2Payload } from "./types";

export type { R2Context, R2Payload } from "./types";

/**
 * Builds the extra blocks the v2 redesign needs. Returns `{}` for now; later steps add `league`, `week`,
 * `stats`, `game` and `player` here (one module per page in this folder). Only called when `?v=2`.
 */
export function buildR2(ctx: R2Context): R2Payload {
  void ctx;
  return {};
}
