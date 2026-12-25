"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Play } from "lucide-react";
import { WRAPPED } from "@/r2/tokens";
import { Modal } from "./Modal";

/** Kept apart from the pill's "seen" flag, which is also set by visiting the page while it is still locked. */
export const WRAPPED_ANNOUNCED_KEY = `puzzleague.wrappedPopupShown.${WRAPPED.year}`;

/**
 * "Wrapped is live": shown once per device, the first time the app is opened after Wrapped opens.
 * `ready` is false while Wrapped is closed or another dialog is up. It never covers the Wrapped
 * page itself, but waits for the next other page. `/?wrapped=popup` previews it without marking it as shown.
 */
export function WrappedAnnounce({ ready, onWrapped }: { ready: boolean; onWrapped: boolean }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!ready || onWrapped) return;
    if (new URLSearchParams(window.location.search).get("wrapped") === "popup") {
      setOpen(true);
      return;
    }
    try {
      if (window.localStorage.getItem(WRAPPED_ANNOUNCED_KEY) === "1") return;
      window.localStorage.setItem(WRAPPED_ANNOUNCED_KEY, "1");
    } catch {
      return; // Storage is blocked: skip it rather than show it on every visit.
    }
    setOpen(true);
  }, [ready, onWrapped]);
  const close = () => setOpen(false);
  return (
    <Modal open={open} onClose={close} label="Wrapped is live" title={<>Wrapped &rsquo;{String(WRAPPED.year).slice(2)} is live</>} width={460} testId="r2-wrapped-announce">
      <p style={{ margin: "0 0 20px", fontSize: 16, fontWeight: 600, lineHeight: 1.4, color: "var(--r2-muted)" }}>
        Your year in puzzles is ready: your games, your streaks, your nemesis. The group has one too.
      </p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
        <Link href="/wrapped" data-autofocus className="r2-btn r2-btn-lime" style={{ flex: "1 1 180px", height: 52 }} onClick={close}>
          <Play size={16} aria-hidden /> See my Wrapped
        </Link>
        <button type="button" className="r2-btn r2-btn-outline" style={{ flex: "0 1 auto", height: 52 }} onClick={close}>
          Later
        </button>
      </div>
    </Modal>
  );
}
