"use client";

import React from "react";
import { Share2 } from "lucide-react";
import { Card } from "@/r2/ui/Card";
import { PlayerCircle } from "@/r2/ui/PlayerCircle";
import { PlaceStrip } from "@/r2/ui/PlaceStrip";
import { Sticker } from "@/r2/ui/Sticker";
import { FitTitle } from "@/r2/blocks/game/Hero";
import { pcolor } from "@/r2/blocks/game/shared";
import { STREAK_MIN } from "@/lib/analytics/r2/player";
import type { R2PlayerHero } from "@/lib/analytics/r2/player-types";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const shortDate = (d: string) => `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]}`;

function StreakSticker({ days, size, corner, color, overhang, top }: { days: number; size: number; corner: "br" | "tr"; color: string; overhang: number; top?: number }) {
  return (
    <Sticker size={size} shape="burst" color={color} stroke="var(--r2-bg)" strokeWidth={5} rotate={-10} corner={corner} overhang={overhang} style={top !== undefined ? { top } : undefined} sway title={`${days} wins in a row`}>
      <span className="r2-display" style={{ display: "flex", flexDirection: "column", alignItems: "center", fontSize: size * 0.17, lineHeight: 0.95, letterSpacing: "0.02em" }}>
        <span>{days} WINS</span>
        <span>IN A ROW</span>
      </span>
    </Sticker>
  );
}

/** Hero in the player's colour: avatar, auto-fit name, strengths, last 14 days, this week's finish, streak sticker. */
export function PlayerHeroBlock({ hero, state, onShare }: { hero: R2PlayerHero; state: "ok" | "new"; onShare?: () => void }) {
  const color = pcolor(hero.player);
  const streak = state === "ok" && hero.streak >= STREAK_MIN ? hero.streak : 0;
  const isNew = state === "new";
  const titles = hero.days.map((d, i) => `${shortDate(d)}${hero.places[i] ? ` · ${hero.tied[i] ? "=" : ""}${hero.places[i]}` : hero.dim[i] ? " · didn't count" : " · no result"}`);
  // The sticker must read against the hero: lime on everything but a lime hero.
  const stickerColor = color.toLowerCase() === "#e6eb5e" ? "var(--r2-pink)" : "var(--r2-lime)";
  return (
    <Card color={color} oversized="tr" padding="var(--r2-pl-pad)" as="section" style={{ overflow: "visible" }}>
      <div className="r2-pl-hero" data-testid="r2-player-hero">
        <div className={streak ? "area-head r2-pl-streak" : "area-head"}>
          <PlayerCircle initials={hero.player.initials} color={color} size="var(--r2-pl-av)" ringGap={color} title={hero.player.name} />
          <FitTitle name={hero.player.name} short={hero.player.name} upper={false} />
          {onShare ? (
            <button type="button" onClick={onShare} aria-label="Share player card" data-testid="r2-share-button" style={{ flex: "none", width: 44, height: 44, borderRadius: 99, border: 0, background: "var(--r2-ink)", color: "var(--r2-lime)", display: "inline-flex", alignItems: "center", justifyContent: "center", cursor: "pointer", padding: 0 }}>
              <Share2 size={18} aria-hidden />
            </button>
          ) : null}
        </div>
        {isNew ? (
          hero.week.place ? (
            <div style={{ gridColumn: "1 / -1", display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
              <span style={{ fontSize: 14, fontWeight: 700 }}>this week</span>
              <span className="r2-display" style={{ fontSize: "var(--r2-pl-place)", lineHeight: 0.9 }}>
                {hero.week.place}
              </span>
              <span className="r2-display r2-num" style={{ fontSize: 32, lineHeight: 1 }}>
                {hero.week.points} PTS
              </span>
            </div>
          ) : hero.results > 0 ? (
            <div style={{ gridColumn: "1 / -1", fontSize: 14, fontWeight: 700 }}>
              {hero.results} {hero.results === 1 ? "result" : "results"}
            </div>
          ) : null
        ) : (
          <>
            <div className="area-left">
              {hero.strengths.length ? (
                <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                  <span className="r2-display r2-pl-label">STRENGTHS</span>
                  {hero.strengths.map((s) => (
                    <span key={s} className="r2-pl-chip">
                      {s}
                    </span>
                  ))}
                </div>
              ) : null}
              <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                <span className="r2-display r2-pl-label">LAST 14 DAYS</span>
                <span className="max-md:hidden">
                  <PlaceStrip rows={[{ id: "me", places: hero.places, dim: hero.dim, tied: hero.tied, titles }]} cell={32} gap={4} onColour />
                </span>
                <span className="md:hidden">
                  <PlaceStrip rows={[{ id: "me", places: hero.places, dim: hero.dim, tied: hero.tied, titles }]} cell={19} gap={3} onColour />
                </span>
              </div>
            </div>
            <div className="md:hidden" style={{ display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap", marginTop: -6 }}>
              {hero.week.place ? (
                <>
                  <span className="r2-display" style={{ fontSize: "var(--r2-pl-place)", lineHeight: 0.9 }}>
                    {hero.week.place}
                  </span>
                  <span style={{ fontSize: 14, fontWeight: 700 }}>this week · {hero.week.points} pts</span>
                </>
              ) : (
                <span style={{ fontSize: 14, fontWeight: 700, color: "var(--r2-ink-muted)" }}>no results yet this week</span>
              )}
            </div>
            <div className="area-week max-md:hidden" style={{ marginRight: streak ? 56 : 0 }}>
              <span style={{ fontSize: 14, fontWeight: 700, marginBottom: 2 }}>this week</span>
              {hero.week.place ? (
                <span style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
                  <span className="r2-display" style={{ fontSize: "var(--r2-pl-place, 84px)", lineHeight: 0.9 }}>
                    {hero.week.place}
                  </span>
                  <span className="r2-display r2-num" style={{ fontSize: 32, lineHeight: 1 }}>
                    {hero.week.points} PTS
                  </span>
                </span>
              ) : (
                <span style={{ fontSize: 15, fontWeight: 700, color: "var(--r2-ink-muted)" }}>no results yet</span>
              )}
            </div>
          </>
        )}
      </div>
      {streak ? (
        <>
          <span className="max-md:hidden">
            <StreakSticker days={streak} size={104} corner="br" color={stickerColor} overhang={32} />
          </span>
          <span className="md:hidden">
            <StreakSticker days={streak} size={76} corner="tr" color={stickerColor} overhang={14} top={-34} />
          </span>
        </>
      ) : null}
    </Card>
  );
}
