import React from "react";
import { Card } from "@/r2/ui/Card";
import { Avatar, BlockTitle } from "./shared";
import type { R2GamePage } from "@/lib/analytics/r2/game-types";

/** Today's top three as compact result panels in the game colour, then who else posted and who is still to play. */
export function TodayBlock({ today, color }: { today: NonNullable<R2GamePage["today"]>; color: string }) {
  return (
    <Card as="section" padding={20} style={{ display: "flex", flexDirection: "column", gap: 12, flex: "1 1 460px", maxWidth: "100%" }}>
      <BlockTitle>Today</BlockTitle>
      <div className="r2-game-panels">
        {today.panels.map((p, i) => (
          <div
            key={p.player.id}
            className="r2-game-panel r2-fade-up"
            data-testid="r2-game-panel"
            style={{ "--r2-i": i, background: color, color: "var(--r2-ink)", borderRadius: 16, padding: 14, display: "flex", flexDirection: "column", gap: 6, minWidth: 0, boxShadow: p.you ? "inset 0 0 0 2px var(--r2-ink)" : undefined } as React.CSSProperties}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
              <span className="max-md:hidden" style={{ display: "inline-flex" }}>
                <Avatar player={p.player} size={24} />
              </span>
              <span style={{ fontSize: 13, fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{p.player.name}</span>
            </div>
            <span className="r2-display r2-num" style={{ fontSize: p.score.length > 7 ? 28 : p.score.length > 5 ? 36 : 44, lineHeight: 1, whiteSpace: "nowrap" }}>
              {p.score}
            </span>
            <span style={{ fontSize: 12, fontWeight: 700, lineHeight: 1.2 }}>
              {p.unit ? `${p.unit} · ` : ""}
              {p.place}
            </span>
          </div>
        ))}
      </div>
      {today.note ? <p style={{ margin: 0, fontSize: "var(--r2-fs-caption)", fontWeight: 600, color: "var(--r2-muted)", lineHeight: 1.35 }}>{today.note}</p> : null}
    </Card>
  );
}
