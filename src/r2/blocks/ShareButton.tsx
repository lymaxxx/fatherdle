"use client";

import React, { useState } from "react";
import { Share } from "lucide-react";
import type { DatePeriod, GameSlug } from "@/lib/types";
import { addDays } from "@/lib/analytics/dates";
import { ShareModal } from "@/r2/overlays/ShareModal";

/** "Share card" button + the r2 share modal for a player or game card. Rendered at the end of a page's main column. */
export function ShareButton({ mode, playerId, gameSlug, todayDate }: { mode: "player" | "game"; playerId: string; gameSlug?: GameSlug; todayDate: string }) {
  const [open, setOpen] = useState(false);
  if (!todayDate) return null;
  // The lean player/game views carry no period: share the last 7 days ending today.
  const period: DatePeriod = { preset: "week", startDate: addDays(todayDate, -6), endDate: todayDate, label: "Last 7 days", prevStartDate: null, prevEndDate: null, prevLabel: null };
  return (
    <div style={{ display: "flex", justifyContent: "flex-end" }}>
      <button type="button" data-testid="r2-share-button" aria-label="Share card" onClick={() => setOpen(true)} className="r2-btn r2-btn-lime" style={{ height: 44 }}>
        <Share size={16} aria-hidden /> Share card
      </button>
      <ShareModal isOpen={open} onClose={() => setOpen(false)} mode={mode} playerId={playerId} gameSlug={gameSlug} period={period} />
    </div>
  );
}
