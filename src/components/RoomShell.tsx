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

const LEGACY_ROOM_CODE = "DADS";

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
          const r = await joinRoomRequest(LEGACY_ROOM_CODE);
          upsertMembership({ code: r.code, roomName: r.name, playerId: window.localStorage.getItem(LEGACY_IDENTITY_KEY) || "" });
          setActiveRoom(r.code);
        } catch {
          /* fall through to the gate */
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

  // The server says the room is missing or gone: back to the gate.
  useEffect(() => {
    const onGate = (e: Event) => {
      const { reason, room } = (e as CustomEvent<{ reason: string; room: string }>).detail || { reason: "", room: "" };
      if (reason === "unknown-room" && room) removeMembership(room);
      const left = getMemberships();
      sync();
      if (left.length === 0 || reason === "no-room") {
        setGate({ mode: "join", error: reason === "unknown-room" ? "That room no longer exists." : "" });
      }
    };
    window.addEventListener(GATE_EVENT, onGate);
    return () => window.removeEventListener(GATE_EVENT, onGate);
  }, [sync]);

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
      <FatherdleApp key={active} initialTab={initialTab} initialGameSlug={initialGameSlug} />
    </RoomsContext.Provider>
  );
}
