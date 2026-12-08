"use client";

import React from "react";
import { ShareModal } from "@/r2/overlays/ShareModal";
import type { DatePeriod } from "@/lib/types";
import type { LeagueWeek } from "@/lib/analytics/feed";

/** Opens the r2 share modal for a league week (kind=league). */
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
  return <ShareModal isOpen={open} onClose={onClose} mode={final ? "final" : "league"} playerId={playerId} period={period} week={week as LeagueWeek} />;
}
