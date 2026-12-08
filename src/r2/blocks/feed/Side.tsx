"use client";

import React from "react";
import { ClipboardPaste } from "lucide-react";
import { Card } from "@/r2/ui/Card";
import type { R2FeedDayLeader, R2FeedStandingRow } from "@/lib/analytics/r2/types";
import { PlayerCircle } from "@/r2/ui/PlayerCircle";

export function openPaste() {
  window.dispatchEvent(new Event("r2:paste"));
}

/** "Chris leads the day · 5 of 9 games counted · Alex 2 behind" with the leader's points on the right. */
export function LeaderCard({ leader }: { leader: R2FeedDayLeader }) {
  return (
    <div data-testid="r2-feed-leader" style={{ background: "var(--r2-surface)", borderRadius: 20, padding: "14px 20px 14px 16px", display: "flex", alignItems: "center", gap: 12 }}>
      <PlayerCircle initials={leader.player.initials} color={leader.player.color} size={40} />
      <div className="r2-feed-lead-text" style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 17, fontWeight: 700, lineHeight: 1.2 }}>{leader.title}</div>
        {leader.sub ? <div style={{ fontSize: 12, fontWeight: 500, color: "var(--r2-muted)", lineHeight: 1.3, marginTop: 2 }}>{leader.sub}</div> : null}
      </div>
      <span className="r2-display r2-num r2-feed-lead-num" style={{ fontSize: 40, lineHeight: 1, color: "var(--r2-lime)" }}>
        {leader.points}
      </span>
    </div>
  );
}

/** Small standings for the selected day: pill bars in the player colour, points after the bar. */
export function MiniStandings({ title, rows }: { title: string; rows: R2FeedStandingRow[] }) {
  const max = Math.max(1, ...rows.map((r) => r.points ?? 0));
  return (
    <section data-testid="r2-feed-standings" style={{ background: "var(--r2-surface)", borderRadius: "var(--r2-card-r)", padding: "var(--r2-card-pad)" }}>
      <h2 className="r2-display" style={{ margin: "0 0 14px", fontSize: 12, letterSpacing: "0.08em", color: "var(--r2-muted)", fontWeight: 400, textTransform: "uppercase" }}>
        {title}
      </h2>
      <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 14 }}>
        {rows.map((r, i) => {
          const pending = r.points == null;
          const frac = pending ? 0 : r.points! / max;
          return (
            <li key={r.player.id} style={{ display: "flex", alignItems: "center", gap: 14, height: 28 }}>
              <span className="r2-display" style={{ width: 14, fontSize: 18, lineHeight: 1, color: "var(--r2-muted)" }}>
                {r.rank}
              </span>
              <div style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 10 }}>
                <span
                  className={pending ? undefined : "r2-grow-w"}
                  style={
                    {
                      "--r2-i": i,
                      "--r2-w": pending ? "auto" : `max(calc(${frac.toFixed(4)} * (100% - 46px)), 76px)`,
                      width: pending ? "auto" : `max(calc(${frac.toFixed(4)} * (100% - 46px)), 76px)`,
                      minWidth: 76,
                      height: 28,
                      borderRadius: 99,
                      padding: "0 14px",
                      display: "flex",
                      alignItems: "center",
                      fontSize: 13,
                      fontWeight: 700,
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      background: pending ? "transparent" : r.player.color,
                      border: pending ? "1.5px dashed var(--r2-muted)" : "none",
                      color: pending ? "var(--r2-muted)" : "var(--r2-ink)",
                    } as React.CSSProperties
                  }
                >
                  {r.player.name}
                </span>
                <span className="r2-display r2-num" style={{ fontSize: 20, lineHeight: 1, flex: "none" }}>
                  {pending ? "-" : r.points}
                </span>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export function PasteNudge() {
  return (
    <Card color="var(--r2-lime)" padding={20}>
      <h2 className="r2-display" style={{ margin: 0, fontSize: 28, lineHeight: 1, textTransform: "uppercase", fontWeight: 400 }}>
        Played something?
      </h2>
      <p style={{ margin: "10px 0 14px", fontSize: 15, fontWeight: 600, lineHeight: 1.35 }}>Paste the share text and it lands here for everyone.</p>
      <button
        type="button"
        onClick={openPaste}
        style={{ display: "inline-flex", alignItems: "center", gap: 8, height: 44, padding: "0 18px", borderRadius: 99, border: 0, background: "var(--r2-ink)", color: "var(--r2-lime)", fontFamily: "var(--r2-font-body)", fontSize: 14, fontWeight: 700, cursor: "pointer" }}
      >
        <ClipboardPaste size={16} aria-hidden /> Paste result
      </button>
    </Card>
  );
}
