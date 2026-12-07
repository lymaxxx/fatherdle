"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Share2, X } from "lucide-react";
import { PlayerCircle } from "@/r2/ui/PlayerCircle";
import { PointsSticker } from "@/r2/ui/Sticker";
import { playerColorOf } from "@/r2/tokens";
import { nameList, plural } from "@/lib/analytics/r2/common";
import type { R2Recap } from "@/lib/analytics/r2/types";

const KEY = "puzzleague.recapDismissed";

export function recapDismissed(weekId: string): boolean {
  try {
    return window.localStorage.getItem(KEY) === weekId;
  } catch {
    return false;
  }
}

/** Monday only: last week's champion on a lime hero (the one oversized corner of the page). Dismissible per week. */
export function MondayRecap({ recap, onShare }: { recap: R2Recap; onShare?: () => void }) {
  const [hidden, setHidden] = React.useState(true);
  React.useEffect(() => setHidden(recapDismissed(recap.weekId)), [recap.weekId]);
  if (hidden) return null;
  const champ = recap.champions[0];
  const colour = playerColorOf({ color: champ.color, slug: champ.name.toLowerCase() });
  const names = nameList(recap.champions.map((c) => c.name));
  const sentence =
    recap.champions.length > 1
      ? `shared the title on ${recap.points} · took ${plural(recap.daysWon, "day")}`
      : `${recap.margin > 0 ? `won by ${recap.margin} · ` : ""}took ${recap.daysWon} of 7 days`;
  const dismiss = () => {
    try {
      window.localStorage.setItem(KEY, recap.weekId);
    } catch {
      /* ignore */
    }
    setHidden(true);
  };
  return (
    <section
      data-testid="r2-monday-recap"
      style={{
        position: "relative",
        background: colour,
        color: "var(--r2-ink)",
        borderRadius: "0 0 40px 0",
        padding: "28px var(--r2-margin) 32px",
        margin: "calc(var(--r2-section-gap) * -1) calc(var(--r2-margin) * -1) var(--r2-section-gap)",
      }}
    >
      <div className="r2-display" style={{ fontSize: 22, letterSpacing: "0.02em", textTransform: "uppercase" }}>
        Week {recap.number} champion{recap.champions.length > 1 ? "s" : ""}
      </div>
      <h2
        className="r2-display"
        style={{ margin: "4px 0 0", fontSize: "var(--r2-recap-name, clamp(72px, 15vw, 240px))", lineHeight: 0.9, textTransform: "uppercase", overflowWrap: "anywhere" }}
      >
        {names}
      </h2>
      <p style={{ margin: "14px 0 0", fontSize: "var(--r2-fs-sentence)", fontWeight: 700 }}>{sentence}</p>
      {recap.runnersUp.length > 0 ? (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 14 }}>
          {recap.runnersUp.map((r) => (
            <span key={r.player.id} style={{ display: "inline-flex", alignItems: "center", gap: 8, height: 36, padding: "0 14px 0 4px", borderRadius: 99, background: "rgba(18,18,18,0.12)", fontWeight: 700, fontSize: 14 }}>
              <PlayerCircle initials={r.player.initials} color={playerColorOf({ color: r.player.color, slug: r.player.name.toLowerCase() })} size={26} stroke />
              <span className="r2-display" style={{ fontSize: 16 }}>{r.rank}</span>
              {r.player.name}
            </span>
          ))}
        </div>
      ) : null}
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 20 }}>
        <Link href={`/test/league/${recap.weekId}`} style={{ display: "inline-flex", alignItems: "center", gap: 8, height: 48, padding: "0 22px", borderRadius: 99, background: "var(--r2-ink)", color: "var(--r2-lime)", fontWeight: 700, fontSize: 15, textDecoration: "none" }}>
          See the week <ArrowRight size={16} aria-hidden />
        </Link>
        {onShare ? (
          <button type="button" onClick={onShare} style={{ display: "inline-flex", alignItems: "center", gap: 8, height: 48, padding: "0 22px", borderRadius: 99, background: "transparent", border: "2px solid var(--r2-ink)", color: "var(--r2-ink)", fontWeight: 700, fontSize: 15, cursor: "pointer" }}>
            Share card <Share2 size={16} aria-hidden />
          </button>
        ) : null}
      </div>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss"
        style={{ position: "absolute", top: 24, right: "var(--r2-margin)", width: 46, height: 46, borderRadius: 99, border: "2px solid var(--r2-ink)", background: "transparent", color: "var(--r2-ink)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}
      >
        <X size={20} aria-hidden />
      </button>
      <div className="max-md:hidden" style={{ position: "absolute", right: 70, bottom: -90 }}>
        <PointsSticker points={recap.points} size={320} stroke="var(--r2-bg)" strokeWidth={8} shape="star" lobes={12} amp={0.22} rotate={8} />
      </div>
    </section>
  );
}
