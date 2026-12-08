"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/client/rooms";
import type { DatePeriod, GameSlug } from "@/lib/types";
import type { ShareCardModel } from "@/lib/analytics/cards";
import { ANTON, CARD_H, CARD_W, DM, drawOps, type Op } from "@/lib/share/render";
import {
  buildGameCardOps,
  buildLeagueCardOps,
  buildMonthCardOps,
  buildTodayCardOps,
  buildWeekCardOps,
  type Measurers,
} from "@/lib/share/cards";
import type { LeagueWeek } from "@/lib/analytics/feed";

export type ShareMode = "league" | "final" | "day" | "player" | "game";

const DAY_MS = 86400000;

/** The /api/share-card query for what a share modal is showing. */
export function cardQuery(o: { mode: ShareMode; wholeDay: boolean; playerId: string; period: DatePeriod; week?: LeagueWeek; gameSlug?: GameSlug }): string {
  const { mode, period, playerId } = o;
  const spanDays = Math.round((Date.parse(`${period.endDate}T12:00:00Z`) - Date.parse(`${period.startDate}T12:00:00Z`)) / DAY_MS) + 1;
  const range = `${period.startDate}..${period.endDate}`;
  const q = (kind: string, extra: Record<string, string | undefined>) =>
    `kind=${kind}&${Object.entries(extra)
      .filter(([, v]) => v)
      .map(([k, v]) => `${k}=${encodeURIComponent(v as string)}`)
      .join("&")}`;
  if (mode === "day") return q(o.wholeDay ? "todayGroup" : "today", { player: playerId, date: period.endDate });
  if (mode === "league" || mode === "final") {
    if (!o.week) return "";
    return q("league", { date: mode === "final" ? o.week.endDate : o.week.startDate });
  }
  if (mode === "game") {
    if (!o.gameSlug) return "";
    const preset = period.preset === "today" || period.preset === "week" || period.preset === "month" || period.preset === "all";
    return q("game", { game: o.gameSlug, period: preset ? period.preset : range, date: period.endDate });
  }
  // Player periods
  const weekSized = period.preset === "week" || (period.preset === "custom" && spanDays >= 2 && spanDays <= 7);
  if (weekSized) return q("week", { player: playerId, date: period.endDate, period: period.preset === "week" ? "week" : range });
  if (period.preset === "all") return q("all", { player: playerId, date: period.endDate, period: "all" });
  return q("month", { player: playerId, date: period.endDate, period: period.preset === "month" ? "month" : range });
}

export function buildOps(card: ShareCardModel, m: Measurers): Op[] {
  switch (card.kind) {
    case "week":
      return buildWeekCardOps(card, m);
    case "month":
      return buildMonthCardOps(card, m);
    case "league":
      return buildLeagueCardOps(card, m);
    case "game":
      return buildGameCardOps(card, m);
    default:
      return buildTodayCardOps(card, m);
  }
}

/** Real glyph widths from the browser once the card fonts are loaded. */
export function canvasMeasurers(): Measurers {
  const ctx = document.createElement("canvas").getContext("2d");
  if (!ctx) return { anton: (t, s) => t.length * 0.42 * s, spline: (t, s) => t.length * 0.5 * s };
  const m = (font: string) => (t: string, size: number) => {
    ctx.font = `${font.replace("SIZE", `${size}`)}`;
    return ctx.measureText(t).width;
  };
  return { anton: m(`400 SIZEpx ${ANTON}`), spline: m(`500 SIZEpx ${DM}`) };
}

/** Fetches the card for the query and builds its draw ops once the brand fonts are ready. */
export function useShareCard(isOpen: boolean, query: string) {
  const [fontsReady, setFontsReady] = useState(false);
  const [loaded, setLoaded] = useState<{ query: string; card: ShareCardModel | null } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    Promise.all([
      document.fonts.load("400 100px Anton"),
      document.fonts.load(`500 20px ${DM}`),
      document.fonts.load(`600 20px ${DM}`),
      document.fonts.load(`700 20px ${DM}`),
    ])
      .catch(() => undefined)
      .finally(() => !cancelled && setFontsReady(true));
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !query) return;
    let cancelled = false;
    apiFetch(`/api/share-card?${query}`)
      .then((r) => (r.ok ? (r.json() as Promise<ShareCardModel>) : Promise.reject(new Error(String(r.status)))))
      .then((card) => !cancelled && setLoaded({ query, card }))
      .catch(() => !cancelled && setLoaded({ query, card: null }));
    return () => {
      cancelled = true;
    };
  }, [isOpen, query]);

  const current = loaded?.query === query ? loaded : null;
  const errored = !!current && !current.card;
  const ops: Op[] = isOpen && current?.card && fontsReady ? buildOps(current.card, canvasMeasurers()) : [];
  return { ops, loading: ops.length === 0, errored };
}

/** Paints the ops to a 1080x1350 PNG and downloads it, or opens the native share sheet with it. */
export async function exportCard(ops: Op[], fileName: string, useWebShare = false): Promise<void> {
  if (ops.length === 0) return;
  // Make sure the brand fonts are ready before painting to canvas.
  try {
    await Promise.all([
      document.fonts.load(`500 20px ${DM}`),
      document.fonts.load(`600 20px ${DM}`),
      document.fonts.load(`700 20px ${DM}`),
      document.fonts.load("400 100px Anton"),
    ]);
  } catch {
    // fall back to system fonts
  }
  const canvas = document.createElement("canvas");
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  drawOps(ctx, ops);

  const download = () => {
    const link = document.createElement("a");
    link.download = fileName;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };
  if (!useWebShare) {
    download();
    return;
  }
  canvas.toBlob(async (blob) => {
    const file = blob ? new File([blob], fileName, { type: "image/png" }) : null;
    if (file && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: "Fatherdle" });
      } catch {
        // User cancelled the share sheet.
      }
    } else {
      download();
    }
  }, "image/png");
}

export function cardFileName(mode: ShareMode, period: DatePeriod, week?: LeagueWeek): string {
  return `fatherdle-${mode}-${week && (mode === "league" || mode === "final") ? week.startDate : period.endDate}.png`;
}
