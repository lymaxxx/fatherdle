"use client";

import React, { useEffect, useRef, useState } from "react";
import { Download, Share2 } from "lucide-react";
import type { DatePeriod, GameSlug } from "@/lib/types";
import type { LeagueWeek } from "@/lib/analytics/feed";
import { CARD_H, CARD_W } from "@/lib/share/render";
import { OpsCanvas } from "@/components/ShareCanvas";
import { cardFileName, cardQuery, exportCard, ShareMode, useShareCard } from "@/lib/client/useShareCard";
import { Modal } from "./Modal";

const KIND: Record<ShareMode, string> = { league: "League week", final: "Final standings", day: "Today", player: "Player", game: "Game" };

/** Fits the fixed 1080x1350 card into the width it is given. */
function Scaled({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.4);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setScale(el.clientWidth / CARD_W);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={ref} style={{ width: "100%", height: CARD_H * scale, position: "relative", overflow: "hidden", borderRadius: 24, border: "1px solid var(--r2-line)", background: "var(--r2-surface2)" }}>
      <div style={{ width: CARD_W, height: CARD_H, transform: `scale(${scale})`, transformOrigin: "top left" }}>{children}</div>
    </div>
  );
}

export interface ShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode: ShareMode;
  playerId: string;
  period: DatePeriod;
  week?: LeagueWeek;
  gameSlug?: GameSlug;
}

/** r2 share modal: the same /api/share-card model and canvas renderer as v1, in the r2 skin. */
export function ShareModal({ isOpen, onClose, mode, playerId, period, week, gameSlug }: ShareModalProps) {
  const [wholeDay, setWholeDay] = useState(false);
  const query = cardQuery({ mode, wholeDay, playerId, period, week, gameSlug });
  const { ops, loading, errored } = useShareCard(isOpen, query);
  const name = cardFileName(mode, period, week);

  return (
    <Modal open={isOpen} onClose={onClose} label="Share card" title="Share" width={920} testId="r2-share-modal">
      <div style={{ display: "flex", flexWrap: "wrap", gap: 28, alignItems: "flex-start" }}>
        <div style={{ flex: "1 1 280px", maxWidth: 480, minWidth: 0, margin: "0 auto", width: "100%" }}>
          <Scaled>
            {loading ? (
              <div className={errored ? undefined : "animate-pulse"} style={{ width: CARD_W, height: CARD_H, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 56, fontWeight: 700, color: "var(--r2-muted)", background: "var(--r2-surface2)" }}>
                {errored ? "Couldn't load this card" : ""}
              </div>
            ) : (
              <OpsCanvas ops={ops} />
            )}
          </Scaled>
        </div>
        <div style={{ flex: "1 1 240px", minWidth: 0, display: "flex", flexDirection: "column", gap: 20 }}>
          <p style={{ margin: 0, fontSize: 15, color: "var(--r2-muted)", lineHeight: 1.45 }}>Pick a card. It only shows what&apos;s true for that period.</p>
          <div>
            <div className="r2-label" style={{ marginBottom: 8 }}>Card</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {mode === "day" ? (
                ([[false, "My day"], [true, "Whole day"]] as const).map(([v, l]) => (
                  <button key={l} type="button" aria-pressed={wholeDay === v} onClick={() => setWholeDay(v)} style={chip(wholeDay === v)}>{l}</button>
                ))
              ) : (
                <span style={chip(true)}>{KIND[mode]}</span>
              )}
            </div>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: "auto" }}>
            <button type="button" className="r2-btn r2-btn-outline" disabled={ops.length === 0} onClick={() => void exportCard(ops, name, false)} data-testid="r2-share-download">
              <Download size={18} aria-hidden /> Download
            </button>
            <button type="button" className="r2-btn r2-btn-lime" disabled={ops.length === 0} onClick={() => void exportCard(ops, name, true)} data-testid="r2-share-send">
              <Share2 size={18} aria-hidden /> Share
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}

function chip(on: boolean): React.CSSProperties {
  return { display: "inline-flex", alignItems: "center", minHeight: 44, padding: "0 18px", borderRadius: 99, border: 0, background: on ? "var(--r2-lime)" : "transparent", color: on ? "var(--r2-ink)" : "var(--r2-text)", boxShadow: on ? "none" : "inset 0 0 0 1.5px var(--r2-line)", fontFamily: "var(--r2-font-body)", fontSize: 14, fontWeight: 700, cursor: "pointer" };
}
