"use client";

import React from "react";
import { ShareCardModal } from "@/components/ShareCardModal";
import type { DatePeriod } from "@/lib/types";
import type { LeagueWeek } from "@/lib/analytics/feed";

/**
 * Opens v1's share-card modal for a league week (kind=league). Stopgap until the r2 share modal (step 7):
 * wrapped in the same overlay layer as the other v1 overlays so it follows the theme.
 */
export function ShareWeekModal({
  open,
  onClose,
  week,
  final,
  period,
  playerId,
}: {
  open: boolean;
  onClose: () => void;
  week: { startDate: string; endDate: string };
  final: boolean;
  period: DatePeriod;
  playerId: string;
}) {
  if (!open) return null;
  return (
    <div className="r2-v1-overlays">
      <ShareCardModal isOpen onClose={onClose} mode={final ? "final" : "league"} playerId={playerId} period={period} week={week as LeagueWeek} />
    </div>
  );
}
