"use client";

import { useMemo } from "react";
import { useRooms } from "@/components/rooms-context";
import { useRoomSnapshot } from "@/r2/hooks/useLeague";
import { playerColorOf } from "@/r2/tokens";
import type { Player } from "@/lib/types";

export interface ShellData {
  roomName: string;
  roomCode: string;
  players: Player[];
  todayDate: string;
  /** The player this device is signed in as, in the active room. */
  me: Player | null;
  meColor: string;
  firstGame: string;
  reload: () => Promise<void>;
}

/** Everything the header/dock need: room, who "me" is, today, the first active game. Shares useLeague's cache. */
export function useShellData(): ShellData {
  const rooms = useRooms();
  const { data, reload } = useRoomSnapshot();
  const membership = rooms?.memberships.find((m) => m.code === rooms.active);
  return useMemo(() => {
    const players: Player[] = data?.players ?? [];
    const me = players.find((p) => p.id === membership?.playerId) ?? null;
    return {
      roomName: data?.room?.name ?? membership?.roomName ?? "",
      roomCode: rooms?.active ?? "",
      players,
      todayDate: data?.todayDate ?? new Date().toISOString().slice(0, 10),
      me,
      meColor: me ? playerColorOf(me) : "var(--r2-surface2)",
      firstGame: data?.games?.[0]?.slug ?? data?.room?.activeGames?.[0] ?? "maptap",
      reload,
    };
  }, [data, membership, rooms?.active, reload]);
}
