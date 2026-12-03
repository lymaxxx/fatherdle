"use client";

import { apiFetch } from "@/lib/client/rooms";
import React, { useEffect, useRef, useState } from "react";
import { Download, Share2, X } from "lucide-react";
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

type ShareMode = "league" | "final" | "day" | "player" | "game";

const DAY_MS = 86400000;

/** The /api/share-card query for what the modal is showing. */
function cardQuery(o: { mode: ShareMode; wholeDay: boolean; playerId: string; period: DatePeriod; week?: LeagueWeek; gameSlug?: GameSlug }): string {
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

function buildOps(card: ShareCardModel, m: Measurers): Op[] {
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

export function ShareCardModal({
  isOpen,
  onClose,
  mode,
  playerId,
  period,
  week,
  gameSlug,
}: {
  isOpen: boolean;
  onClose: () => void;
  mode: ShareMode;
  playerId: string;
  period: DatePeriod;
  week?: LeagueWeek;
  gameSlug?: GameSlug;
}) {
  const [wholeDay, setWholeDay] = useState(false);
  const [fontsReady, setFontsReady] = useState(false);
  const [loaded, setLoaded] = useState<{ query: string; card: ShareCardModel | null } | null>(null);

  const query = cardQuery({ mode, wholeDay, playerId, period, week, gameSlug });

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

  if (!isOpen) return null;

  const current = loaded?.query === query ? loaded : null;
  const errored = !!current && !current.card;
  const sceneOps: Op[] = current?.card && fontsReady ? buildOps(current.card, canvasMeasurers()) : [];
  const loading = sceneOps.length === 0;

  const handleDownloadSvgCard = async (useWebShare = false) => {
    if (sceneOps.length === 0) return;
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
    // Generate a 1080x1350 PNG using Canvas so the user gets a real 4:5 share image
    const canvas = document.createElement("canvas");
    canvas.width = CARD_W;
    canvas.height = CARD_H;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    drawOps(ctx, sceneOps);

    const fileName = `fatherdle-${mode}-${week && (mode === "league" || mode === "final") ? week.startDate : period.endDate}.png`;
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
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4">
      <div className="w-full max-w-md flex flex-col gap-3">
        <div className="flex items-center justify-between text-text px-1">
          <span className="text-sm font-bold whitespace-nowrap">Share card · 4:5</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleDownloadSvgCard(true)}
              className="px-3.5 py-1.5 rounded-full border border-line text-text text-xs font-bold flex items-center gap-1.5"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Share</span>
            </button>
            <button
              type="button"
              onClick={() => handleDownloadSvgCard(false)}
              className="px-3.5 py-1.5 rounded-full bg-lime text-[#121212] text-xs font-bold flex items-center gap-1.5 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download PNG</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-full bg-surface text-muted hover:text-text"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {mode === "day" && (
          <div className="flex gap-2 justify-center">
            {[
              [false, "My day"],
              [true, "Whole day"],
            ].map(([v, l]) => (
              <button
                key={String(l)}
                type="button"
                onClick={() => setWholeDay(v as boolean)}
                className={`px-4 py-1.5 rounded-full text-xs font-bold ${
                  wholeDay === v ? "bg-text text-[#121212]" : "border border-line text-muted"
                }`}
              >
                {l as string}
              </button>
            ))}
          </div>
        )}
        <ScaledCard>
          {loading ? (
            <div
              style={{ width: CARD_W, height: CARD_H }}
              className={`bg-surface flex items-center justify-center text-muted text-5xl font-bold ${errored ? "" : "animate-pulse"}`}
            >
              {errored ? "Couldn't load this card" : ""}
            </div>
          ) : (
            <OpsCanvas ops={sceneOps} />
          )}
        </ScaledCard>
      </div>
    </div>
  );
}

/** Real glyph widths from the browser once the card fonts are loaded. */
function canvasMeasurers(): Measurers {
  const ctx = document.createElement("canvas").getContext("2d");
  if (!ctx) return { anton: (t, s) => t.length * 0.42 * s, spline: (t, s) => t.length * 0.5 * s };
  const m = (font: string) => (t: string, size: number) => {
    ctx.font = `${font.replace("SIZE", `${size}`)}`;
    return ctx.measureText(t).width;
  };
  return { anton: m(`400 SIZEpx ${ANTON}`), spline: m(`500 SIZEpx ${DM}`) };
}

/** Fits a fixed 1080x1350 card into whatever width the modal has. */
function ScaledCard({ children }: { children: React.ReactNode }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.4);
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const update = () => setScale(el.clientWidth / CARD_W);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div
      ref={wrapRef}
      style={{ height: CARD_H * scale }}
      className="w-full relative overflow-hidden rounded-[24px] shadow-2xl border border-line"
    >
      <div
        style={{
          width: CARD_W,
          height: CARD_H,
          transform: `scale(${scale})`,
          transformOrigin: "top left",
        }}
      >
        {children}
      </div>
    </div>
  );
}

/** Preview: paints the very same ops the PNG export uses onto a canvas, so the two always match. */
function OpsCanvas({ ops }: { ops: Op[] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, CARD_W, CARD_H);
    ctx.fillStyle = "#121212";
    ctx.fillRect(0, 0, CARD_W, CARD_H);
    drawOps(ctx, ops);
  }, [ops]);
  return <canvas ref={ref} width={CARD_W} height={CARD_H} style={{ width: CARD_W, height: CARD_H, display: "block" }} />;
}
