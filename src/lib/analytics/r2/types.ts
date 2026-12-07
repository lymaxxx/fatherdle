import type { DatePeriod, GameSlug, Player, Submission } from "@/lib/types";

/** Everything the r2 builders can see. Built once per /api/league?v=2 request from data the route already loaded. */
export interface R2Context {
  todayDate: string;
  players: Player[];
  /** All submissions, already filtered by each game's disabled-from date. */
  submissions: Submission[];
  period: DatePeriod;
  /** Games active on `date` for this room. */
  scope: (date: string) => GameSlug[];
  /** Games active today. */
  activeGames: GameSlug[];
  /** The player the page is about (query `playerId`), when known. */
  playerId?: string;
  gameSlug?: GameSlug;
}

/** Placeholders for the blocks later steps add. Each is filled by its own module in this folder. */
export interface R2League {}
export interface R2Week {}
export interface R2Stats {}
export interface R2Game {}
export interface R2Player {}

/** The `r2` object added to /api/league when `?v=2`. Keys are optional until their step lands. */
export interface R2Payload {
  league?: R2League;
  week?: R2Week;
  stats?: R2Stats;
  game?: R2Game;
  player?: R2Player;
}
