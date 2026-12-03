"use client";

import { createContext, useContext } from "react";
import type { Membership } from "@/lib/client/rooms";

export interface RoomsContextValue {
  memberships: Membership[];
  active: string;
  /** True once after joining a room with no player picked yet; the app asks "who are you?". */
  pendingPick: boolean;
  clearPendingPick: () => void;
  switchRoom: (code: string) => void;
  leaveRoom: (code: string) => void;
  openGate: (mode: "join" | "create") => void;
}

export const RoomsContext = createContext<RoomsContextValue | null>(null);
export const useRooms = () => useContext(RoomsContext);
