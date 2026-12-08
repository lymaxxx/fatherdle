"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { WrappedForce, wrappedCountdown, wrappedForceFromSearch, wrappedOpensIn, wrappedVisibility, type WrappedVisibility } from "@/r2/wrapped";

export const WRAPPED_SEEN_KEY = "puzzleague.wrappedSeen";

export interface WrappedState {
  visibility: WrappedVisibility;
  /** Forced by ?wrapped=1 / ?wrapped=locked. */
  force: WrappedForce;
  /** The Wrapped page was opened on this device. */
  seen: boolean;
  onWrapped: boolean;
  countdown: string;
  /** Phone dock line: "12d 04h" (hours and minutes below 24h). */
  opensIn: string;
}

/** Shared by the desktop header pill and the phone dock pill: visibility, seen flag and countdown. */
export function useWrapped(todayDate: string): WrappedState {
  const pathname = usePathname() || "/test";
  const [force, setForce] = useState<WrappedForce>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    setForce(wrappedForceFromSearch(window.location.search));
    try {
      setSeen(window.localStorage.getItem(WRAPPED_SEEN_KEY) === "1");
    } catch {
      /* ignore */
    }
  }, [pathname]);
  const onWrapped = pathname.startsWith("/test/wrapped");
  useEffect(() => {
    if (!onWrapped) return;
    try {
      window.localStorage.setItem(WRAPPED_SEEN_KEY, "1");
    } catch {
      /* ignore */
    }
  }, [onWrapped]);
  return { visibility: wrappedVisibility(todayDate, force), force, seen, onWrapped, countdown: wrappedCountdown(todayDate), opensIn: wrappedOpensIn(todayDate) };
}
