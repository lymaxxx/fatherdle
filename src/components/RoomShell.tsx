"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { RoomsContext, RoomsContextValue } from "@/components/rooms-context";
import { APP_WORDMARK } from "@/lib/constants";
import {
  GATE_EVENT,
  LEGACY_IDENTITY_KEY,
  MEMBERSHIPS_EVENT,
  Membership,
  RoomRequestError,
  fetchLegacyCode,
  fetchRoomInfo,
  getActiveRoom,
  getMembership,
  getMemberships,
  joinRoomRequest,
  removeMembership,
  sanitizeCodeInput,
  setActiveRoom,
  upsertMembership,
} from "@/lib/client/rooms";
import { RoomGate, GateResult } from "@/components/RoomGate";
import { FatherdleApp, NavTab } from "@/components/FatherdleApp";
import type { GameSlug } from "@/lib/types";

const LEGACY_GONE = "Your league is now a room — ask your admin for the code";

interface GateState {
  mode: "join" | "create";
  prefill?: string;
  error?: string;
}

/** Decides between the room gate and the app, and owns this device's room memberships. */
export function RoomShell({ initialTab, initialGameSlug }: { initialTab?: NavTab; initialGameSlug?: GameSlug } = {}) {
  const [booted, setBooted] = useState(false);
  const [memberships, setMemberships] = useState<Membership[]>([]);
  const [active, setActive] = useState("");
  const [gate, setGate] = useState<GateState | null>(null);
  const [pendingPick, setPendingPick] = useState(false);
  /** A room the server said it can't find. We never drop a membership without the user's say-so. */
  const [missing, setMissing] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const bootRan = useRef(false);

  const sync = useCallback(() => {
    setMemberships(getMemberships());
    setActive(getActiveRoom());
  }, []);

  const enter = useCallback(
    (r: GateResult) => {
      upsertMembership({ code: r.code, roomName: r.name });
      setActiveRoom(r.code);
      setPendingPick(!getMembership(r.code)?.playerId);
      setGate(null);
      sync();
    },
    [sync]
  );

  // Boot: deep link, legacy auto-join, or restore the saved room.
  useEffect(() => {
    if (bootRan.current) return;
    bootRan.current = true;
    (async () => {
      const url = new URL(window.location.href);
      const deep = url.searchParams.has("room") ? sanitizeCodeInput(url.searchParams.get("room") || "") : "";
      if (url.searchParams.has("room")) {
        url.searchParams.delete("room");
        window.history.replaceState(null, "", url.pathname + (url.search || "") + url.hash);
      }
      let list = getMemberships();
      if (deep) {
        try {
          const r = await joinRoomRequest(deep);
          enter({ code: r.code, name: r.name });
          setBooted(true);
          return;
        } catch (e) {
          setGate({ mode: "join", prefill: deep, error: e instanceof RoomRequestError ? e.message : "Couldn't join that room." });
        }
      } else if (list.length === 0 && window.localStorage.getItem(LEGACY_IDENTITY_KEY)) {
        // Existing users keep their league: they land in the original room, as the same player.
        try {
          const legacy = await fetchLegacyCode();
          if (!legacy) throw new Error("no legacy code");
          const r = await joinRoomRequest(legacy);
          upsertMembership({ code: r.code, roomName: r.name, playerId: window.localStorage.getItem(LEGACY_IDENTITY_KEY) || "" });
          setActiveRoom(r.code);
        } catch {
          setGate({ mode: "join", error: LEGACY_GONE });
        }
        list = getMemberships();
      }
      list = getMemberships();
      const saved = getActiveRoom();
      if (list.length > 0 && !list.some((m) => m.code === saved)) setActiveRoom(list[0].code);
      if (list.length === 0) setGate((g) => g ?? { mode: "join" });
      sync();
      setBooted(true);
    })();
  }, [enter, sync]);

  useEffect(() => {
    window.addEventListener(MEMBERSHIPS_EVENT, sync);
    return () => window.removeEventListener(MEMBERSHIPS_EVENT, sync);
  }, [sync]);

  // The server says the room is missing or gone. Never remove a membership on our own: the user decides.
  useEffect(() => {
    const onGate = (e: Event) => {
      const { reason, room } = (e as CustomEvent<{ reason: string; room: string }>).detail || { reason: "", room: "" };
      if (reason === "unknown-room" && room && getMembership(room)) {
        setMissing(room);
        return;
      }
      if (reason === "no-room") setGate((g) => g ?? { mode: "join" });
    };
    window.addEventListener(GATE_EVENT, onGate);
    return () => window.removeEventListener(GATE_EVENT, onGate);
  }, []);

  const retryMissing = async () => {
    if (!missing) return;
    setRetrying(true);
    const info = await fetchRoomInfo(missing);
    setRetrying(false);
    if (info) {
      setMissing(null);
      setReloadKey((k) => k + 1);
    }
  };

  const removeMissing = () => {
    if (!missing) return;
    const left = removeMembership(missing);
    setMissing(null);
    sync();
    if (left.length === 0) setGate({ mode: "join" });
  };

  const ctx = useMemo<RoomsContextValue>(
    () => ({
      memberships,
      active,
      pendingPick,
      clearPendingPick: () => setPendingPick(false),
      switchRoom: (code) => {
        setActiveRoom(code);
        setGate(null);
        sync();
      },
      leaveRoom: (code) => {
        const left = removeMembership(code);
        sync();
        if (left.length === 0) setGate({ mode: "join" });
      },
      openGate: (mode) => setGate({ mode }),
    }),
    [memberships, active, pendingPick, sync]
  );

  if (!booted) {
    return (
      <div className="min-h-screen bg-bg text-text flex items-center justify-center">
        <div className="flex items-center gap-3">
          <div className="w-3.5 h-3.5 rounded-full bg-lime animate-pulse" />
          <span className="text-sm font-bold tracking-widest uppercase">{APP_WORDMARK}</span>
        </div>
      </div>
    );
  }

  if (missing && !gate) {
    const name = getMembership(missing)?.roomName;
    return (
      <div className="min-h-screen bg-bg text-text flex items-center justify-center px-6">
        <div className="max-w-sm w-full text-center space-y-4" role="alert">
          <h1 className="text-xl font-bold">Couldn&apos;t find room {missing}</h1>
          <p className="text-sm text-muted">
            {name ? `${name} didn't answer as expected. ` : ""}It may be a temporary problem. Retry first; remove it only if
            you know the room is gone.
          </p>
          <div className="flex gap-3 justify-center">
            <button
              onClick={retryMissing}
              disabled={retrying}
              className="px-5 py-2.5 rounded-xl bg-lime text-black font-bold text-sm disabled:opacity-60"
            >
              {retrying ? "Retrying..." : "Retry"}
            </button>
            <button onClick={removeMissing} className="px-5 py-2.5 rounded-xl bg-surface2 border-[1.5px] border-line text-sm font-semibold">
              Remove
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (gate || !active) {
    return (
      <RoomGate
        key={`${gate?.mode}-${gate?.prefill ?? ""}`}
        memberships={memberships}
        initialMode={gate?.mode ?? "join"}
        initialCode={gate?.prefill}
        initialError={gate?.error}
        onJoined={enter}
        onClose={active && memberships.some((m) => m.code === active) ? () => setGate(null) : undefined}
      />
    );
  }

  return (
    <RoomsContext.Provider value={ctx}>
      <FatherdleApp key={`${active}-${reloadKey}`} initialTab={initialTab} initialGameSlug={initialGameSlug} />
    </RoomsContext.Provider>
  );
}
