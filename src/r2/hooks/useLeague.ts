"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { MEMBERSHIPS_EVENT, ROOM_HEADER, apiFetch, getActiveRoom, getMembership } from "@/lib/client/rooms";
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
  /** Week the week overview is about: a Monday date or an id like 2026-W47. */
  week?: string;
  feedLimit?: number;
  feedDate?: string;
  /** "feed" adds r2.feed (the selected day of the Feed page; `feedDate` picks the day, default today); "game" adds r2.game for `game`. */
  view?: "feed" | "stats" | "game" | "player";
}

/** Loosely typed /api/league payload; the v1 shape is large and pages narrow what they use. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type LeagueData = Record<string, any> & { todayDate: string; r2?: R2Payload };

interface Entry {
  data: LeagueData | null;
  error: string | null;
  at: number;
  stale: boolean;
}

/** External store: one entry per (room, me, params). Every mounted hook on a key re-renders when it changes. */
const store = new Map<string, Entry>();
const listeners = new Map<string, Set<() => void>>();
const anyListeners = new Set<() => void>();
const inflight = new Map<string, { gen: number; promise: Promise<void> }>();
/** Bumped by invalidateLeague(); results of requests started before the bump are discarded. */
let generation = 0;
/** Entries older than this are refetched in the background (stale-while-revalidate). */
const STALE_MS = 30_000;

function keyFor(room: string, me: string, p: LeagueParams): string {
  return [room, me, p.period ?? "week", p.start ?? "", p.end ?? "", p.player ?? "", p.game ?? "", p.gameDate ?? "", p.week ?? "", p.feedLimit ?? "", p.feedDate ?? "", p.view ?? ""].join("|");
}

function queryFor(me: string, p: LeagueParams): string {
  const q = new URLSearchParams({ v: "2", preset: p.period ?? "week" });
  if (p.start) q.set("start", p.start);
  if (p.end) q.set("end", p.end);
  if (p.player) {
    q.set("playerId", p.player);
    q.set("player", p.player);
  }
  if (p.game) q.set("gameSlug", p.game);
  if (p.gameDate) q.set("gameDate", p.gameDate);
  if (p.week) q.set("week", p.week);
  if (p.feedLimit) q.set("feedLimit", String(p.feedLimit));
  if (p.feedDate) q.set("feedDate", p.feedDate);
  if (p.view) q.set("view", p.view);
  if (me) q.set("me", me);
  return q.toString();
}

function notify(key: string) {
  storeVersion++;
  listeners.get(key)?.forEach((l) => l());
  anyListeners.forEach((l) => l());
}

function subscribeKey(key: string) {
  return (cb: () => void) => {
    let set = listeners.get(key);
    if (!set) listeners.set(key, (set = new Set()));
    set.add(cb);
    return () => {
      set!.delete(cb);
    };
  };
}

function put(key: string, e: Entry) {
  store.set(key, e);
  notify(key);
}

function fetchKey(key: string, room: string, me: string, p: LeagueParams): Promise<void> {
  const existing = inflight.get(key);
  if (existing && existing.gen === generation) return existing.promise;
  const gen = generation;
  const promise = (async () => {
    try {
      const res = await apiFetch(`/api/league?${queryFor(me, p)}`, { headers: room ? { [ROOM_HEADER]: room } : {} });
      if (!res.ok) throw new Error(`League request failed (${res.status})`);
      const data = (await res.json()) as LeagueData;
      if (gen !== generation) return; // invalidated while in flight: the mounted hooks refetch
      put(key, { data, error: null, at: Date.now(), stale: false });
    } catch (e) {
      if (gen !== generation) return;
      const prev = store.get(key);
      put(key, { data: prev?.data ?? null, error: e instanceof Error ? e.message : "Couldn't load the league.", at: prev?.at ?? 0, stale: false });
    }
  })().finally(() => {
    if (inflight.get(key)?.promise === promise) inflight.delete(key);
  });
  inflight.set(key, { gen, promise });
  return promise;
}

/** Marks every cached payload stale (call after pasting or deleting a result). Mounted hooks refetch right away. */
export function invalidateLeague(): void {
  generation++;
  inflight.clear();
  for (const [k, e] of store) store.set(k, { ...e, stale: true });
  storeVersion++;
  for (const k of listeners.keys()) listeners.get(k)?.forEach((l) => l());
  anyListeners.forEach((l) => l());
}

export interface UseLeague {
  data: LeagueData | null;
  error: string | null;
  loading: boolean;
  reload: () => Promise<void>;
}

function useRoomAndMe(): { room: string; me: string } {
  const [state, setState] = useState({ room: "", me: "" });
  useEffect(() => {
    const sync = () => {
      const room = getActiveRoom();
      const me = room ? getMembership(room)?.playerId ?? "" : "";
      setState((s) => (s.room === room && s.me === me ? s : { room, me }));
    };
    sync();
    window.addEventListener(MEMBERSHIPS_EVENT, sync);
    return () => window.removeEventListener(MEMBERSHIPS_EVENT, sync);
  }, []);
  return state;
}

/**
 * Fetches /api/league?v=2 for the active room. Cached in an external store per (room, me, params); shows cached data
 * immediately and refreshes in the background when it is older than 30 seconds or invalidated. Refetches on room change.
 */
export function useLeague(params: LeagueParams = {}): UseLeague {
  const { room, me } = useRoomAndMe();
  const key = room ? keyFor(room, me, params) : "";
  const paramsRef = useRef(params);
  paramsRef.current = params;
  const entry = useSyncExternalStore(
    useCallback((cb: () => void) => (key ? subscribeKey(key)(cb) : () => {}), [key]),
    () => (key ? store.get(key) : undefined),
    () => undefined
  );

  const hasData = !!entry?.data;
  const stale = !!entry?.stale;
  useEffect(() => {
    if (!key) return;
    const e = store.get(key);
    if (e && !e.data && e.error) return; // failed: wait for reload()
    if (!e?.data || e.stale || Date.now() - e.at > STALE_MS) void fetchKey(key, room, me, paramsRef.current);
  }, [key, room, me, hasData, stale]);

  const reload = useCallback(async () => {
    if (!key) return;
    const prev = store.get(key);
    store.set(key, { data: prev?.data ?? null, error: null, at: prev?.at ?? 0, stale: true });
    notify(key);
    await fetchKey(key, room, me, paramsRef.current);
  }, [key, room, me]);

  return { data: entry?.data ?? null, error: entry?.data ? null : entry?.error ?? null, loading: !key || (!entry?.data && !entry?.error), reload };
}

/**
 * The freshest cached payload for the active room, whatever its params. The shell uses this so it never makes a
 * second request when a page already loaded the league; it fetches the default view itself only if nothing
 * else did within a short grace period.
 */
export function useRoomSnapshot(): { data: LeagueData | null; reload: () => Promise<void> } {
  const { room, me } = useRoomAndMe();
  const snap = useSyncExternalStore(
    (cb) => {
      anyListeners.add(cb);
      return () => {
        anyListeners.delete(cb);
      };
    },
    () => version(),
    () => 0
  );
  void snap;
  let best: Entry | undefined;
  if (room) {
    for (const [k, e] of store) {
      if (!k.startsWith(`${room}|`) || !e.data) continue;
      if (!best || e.at > best.at) best = e;
    }
  }
  const has = !!best;
  useEffect(() => {
    if (!room || has) return;
    const t = setTimeout(() => {
      const anyInflight = [...inflight.keys()].some((k) => k.startsWith(`${room}|`));
      if (!anyInflight && ![...store.keys()].some((k) => k.startsWith(`${room}|`))) void fetchKey(keyFor(room, me, {}), room, me, {});
    }, 200);
    return () => clearTimeout(t);
  }, [room, me, has]);
  const reload = useCallback(async () => {
    if (!room) return;
    invalidateLeague();
  }, [room]);
  return { data: best?.data ?? null, reload };
}

let storeVersion = 0;
function version(): number {
  return storeVersion;
}
