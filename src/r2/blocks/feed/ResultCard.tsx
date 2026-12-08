"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Zap } from "lucide-react";
import { PlayerCircle } from "@/r2/ui/PlayerCircle";
import { Chip } from "@/r2/ui/Chip";
import { ResultGraphic } from "@/r2/ui/result/ResultGraphic";
import { ScoreBar } from "@/r2/ui/result/ScoreBar";
import type { R2FeedLead, R2FeedResult } from "@/lib/analytics/r2/types";
import { ResultMenu } from "./ResultMenu";
import { shortAgo } from "./time";

export interface ResultCardProps {
  item: R2FeedResult;
  now: number;
  sameDay: boolean;
  index?: number;
  otherRooms: string[];
  onDelete: (item: R2FeedResult, everywhere: boolean) => Promise<void>;
}

/** One result: head (avatar, "Alex played Wordle", time, menu) over a panel in the game colour. */
export function ResultCard({ item, now, sameDay, index = 0, otherRooms, onDelete }: ResultCardProps) {
  const { player, game } = item;
  const [menuOpen, setMenuOpen] = useState(false);
  const placeShort = item.place.replace(/ so far$/, "");
  const caption = (
    <>
      {item.unit ? `${item.unit}${item.place ? " · " : ""}` : ""}
      {item.place ? (
        <>
          <span className="max-md:hidden">{item.place}</span>
          <span className="md:hidden">{placeShort}</span>
        </>
      ) : null}
    </>
  );
  const hasCaption = !!(item.unit || item.place);
  return (
    <article
      className="r2-fade-up"
      data-testid="r2-feed-result"
      data-game={game.slug}
      // The fade-up animation makes every card its own stacking context: lift the card whose menu is open above its neighbours.
      style={{ "--r2-i": Math.min(index, 8), position: "relative", zIndex: menuOpen ? 50 : undefined, background: "var(--r2-surface)", borderRadius: 20, padding: 16, display: "flex", flexDirection: "column", gap: 12 } as React.CSSProperties}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
        <PlayerCircle initials={player.initials} color={player.color} size={32} />
        <div style={{ flex: 1, minWidth: 0, fontSize: 15, lineHeight: 1.2, display: "flex", gap: 5, alignItems: "baseline", flexWrap: "wrap" }}>
          <Link href={`/test/players/${player.id}`} style={{ fontWeight: 700, color: "var(--r2-text)", textDecoration: "none" }}>
            {player.name}
          </Link>
          <span style={{ color: "var(--r2-muted)", fontWeight: 500 }}>played</span>
          <Link href={`/test/games/${game.slug}`} className="r2-feed-game" style={{ "--c": game.color, fontWeight: 700, textDecoration: "none" } as React.CSSProperties}>
            {game.name}
          </Link>
        </div>
        <span style={{ fontSize: 13, fontWeight: 600, color: "var(--r2-muted)", whiteSpace: "nowrap" }}>{shortAgo(item.at, now, sameDay)}</span>
        {item.mine ? <ResultMenu gameName={game.name} otherRooms={otherRooms} onDelete={(all) => onDelete(item, all)} onOpenChange={setMenuOpen} /> : <span style={{ width: 0 }} />}
      </div>
      <div
        style={{
          background: game.color,
          color: "var(--r2-ink)",
          borderRadius: 16,
          padding: "var(--r2-feed-pad)",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-end",
          gap: 20,
          minHeight: 88,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 10, minWidth: 0 }}>
          <ResultGraphic module={item.module} />
          {item.bar ? <ScoreBar fill={item.bar.fill} label={item.bar.label} index={index} /> : null}
        </div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 2, textAlign: "right", flex: "none" }}>
          {item.module.tag ? (
            <Chip tone="ink" display size="sm" style={{ marginBottom: 6 }}>
              {item.module.tag}
            </Chip>
          ) : null}
          <span className="r2-display r2-num" style={{ fontSize: item.score.length > 8 ? "calc(var(--r2-feed-score) * 0.5)" : item.score.length > 6 ? "calc(var(--r2-feed-score) * 0.7)" : "var(--r2-feed-score)", lineHeight: 0.95, whiteSpace: "nowrap" }}>
            {item.score}
          </span>
          {hasCaption ? <span style={{ fontSize: "var(--r2-fs-caption)", fontWeight: 700, lineHeight: 1.2 }}>{caption}</span> : null}
        </div>
      </div>
    </article>
  );
}

/** Lime strip: "Sam takes the lead · 14m". */
export function LeadStrip({ item, now, sameDay }: { item: R2FeedLead; now: number; sameDay: boolean }) {
  return (
    <div
      className="r2-fade-up"
      data-testid="r2-feed-lead"
      style={{ background: "var(--r2-lime)", color: "var(--r2-ink)", borderRadius: 16, height: 46, padding: "0 16px", display: "flex", alignItems: "center", gap: 10 }}
    >
      <Zap size={18} aria-hidden />
      <span style={{ fontSize: 15, fontWeight: 700 }}>{item.text}</span>
      <span style={{ fontSize: 13, fontWeight: 600, color: "var(--r2-ink-muted)" }}>{shortAgo(item.at, now, sameDay)}</span>
    </div>
  );
}
