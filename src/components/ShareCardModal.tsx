import React, { useState } from "react";
import { Download, Share2, X } from "lucide-react";
import type { DatePeriod, GameSlug } from "@/lib/types";
import { CARD_H, CARD_W } from "@/lib/share/render";
import { OpsCanvas, ScaledCard } from "@/components/ShareCanvas";
import type { LeagueWeek } from "@/lib/analytics/feed";
import { cardFileName, cardQuery, exportCard, ShareMode, useShareCard } from "@/lib/client/useShareCard";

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
  const query = cardQuery({ mode, wholeDay, playerId, period, week, gameSlug });
  const { ops: sceneOps, loading, errored } = useShareCard(isOpen, query);

  if (!isOpen) return null;

  const handleDownloadSvgCard = (useWebShare = false) => exportCard(sceneOps, cardFileName(mode, period, week), useWebShare);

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
