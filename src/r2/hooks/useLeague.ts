"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MEMBERSHIPS_EVENT, ROOM_HEADER, apiFetch, getActiveRoom } from "@/lib/client/rooms";
import type { GameSlug, PeriodPreset } from "@/lib/types";
import type { R2Payload } from "@/lib/analytics/r2/types";

export interface LeagueParams {
  period?: PeriodPreset;
  start?: string;
  end?: string;
  /** Player the player page is about (server `playerId`). */
  player?: string;
  /** Game the game page is about (server `gameSlug`). */
  game?: GameSlug | string;
  /** Any past day for the game page leaderboard. */
  gameDate?: string;
}

/** Loosely typed /api/league payload; the v1 shape is large and pages narrow what they use. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type LeagueData = Record<string, any> & { todayDate: string; r2?: R2Payload };

interface CacheEntry {
  data: LeagueData;
  at: number;
}

const cache = new Map<string, CacheEntry>();
const inflight = new Map<string, Promise<LeagueData>>();
/** Entries older than this are refetched in the background (stale-while-revalidate). */
const STALE_MS = 30_000;

function keyFor(room: string, p: LeagueParams): string {
  return [room, p.period ?? "week", p.start ?? "", p.end ?? "", p.player ?? "", p.game ?? "", p.gameDate ?? ""].join("|");
}

function queryFor(p: LeagueParams): string {
  const q = new URLSearchParams({ v: "2", preset: p.period ?? "week" });
  if (p.start) q.set("start", p.start);
  if (p.end) q.set("end", p.end);
  if (p.player) q.set("playerId", p.player);
  if (p.game) q.set("gameSlug", p.game);
  if (p.gameDate) q.set("gameDate", p.gameDate);
  return q.toString();
}

async function load(key: string, room: string, p: LeagueParams): Promise<LeagueData> {
  const existing = inflight.get(key);
  if (existing) return existing;
  const req = (async () => {
    const res = await apiFetch(`/api/league?${queryFor(p)}`, { headers: room ? { [ROOM_HEADER]: room } : {} });
    if (!res.ok) throw new Error(`League request failed (${res.status})`);
    const data = (await res.json()) as LeagueData;
    cache.set(key, { data, at: Date.now() });
    return data;
  })().finally(() => inflight.delete(key));
  inflight.set(key, req);
  return req;
}

/** Drops every cached league payload (call after pasting or deleting a result). */
export function invalidateLeague(): void {
  cache.clear();
}

export interface UseLeague {
  data: LeagueData | null;
  error: string | null;
  loading: boolean;
  reload: () => Promise<void>;
}

/**
 * Fetches /api/league?v=2 for the active room. Cached in memory per (room, params); shows cached data
 * immediately and refreshes in the background when it is older than 30 seconds. Refetches on room change.
 */
export function useLeague(params: LeagueParams = {}): UseLeague {
  const [room, setRoom] = useState("");
  const key = keyFor(room, params);
  const [, force] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const latest = useRef(key);
  latest.current = key;
  const paramsRef = useRef(params);
  paramsRef.current = params;

  // Follow the active room (RoomShell fires this event on every membership/active change).
  useEffect(() => {
    const sync = () => setRoom(getActiveRoom());
    sync();
    window.addEventListener(MEMBERSHIPS_EVENT, sync);
    return () => window.removeEventListener(MEMBERSHIPS_EVENT, sync);
  }, []);

  const run = useCallback(
    async (force_ = false) => {
      if (!room) return;
      const k = keyFor(room, paramsRef.current);
      const hit = cache.get(k);
      if (hit && !force_ && Date.now() - hit.at < STALE_MS) {
        setLoading(false);
        return;
      }
      if (!hit) setLoading(true);
      try {
        await load(k, room, paramsRef.current);
        if (latest.current === k) {
          setError(null);
          setLoading(false);
          force((n) => n + 1);
        }
      } catch (e) {
        if (latest.current === k) {
          setError(e instanceof Error ? e.message : "Couldn't load the league.");
          setLoading(false);
        }
      }
    },
    [room]
  );

  useEffect(() => {
    void run(false);
  }, [key, run]);

  const reload = useCallback(async () => {
    cache.delete(keyFor(room, paramsRef.current));
    await run(true);
  }, [room, run]);

  const hit = room ? cache.get(key) : undefined;
  return { data: hit?.data ?? null, error, loading: loading && !hit, reload };
}
