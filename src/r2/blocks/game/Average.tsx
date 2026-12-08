import React from "react";
import { Card } from "@/r2/ui/Card";
import { BlockTitle, Takeaway, pcolor } from "./shared";
import type { R2GameAverage } from "@/lib/analytics/r2/game-types";

/** Horizontal bars per player in the player colour, against the game's fixed maximum (or the best average). */
export function AverageBlock({ average }: { average: R2GameAverage }) {
  return (
    <Card as="section" padding={20} style={{ display: "flex", flexDirection: "column", gap: 10, flex: "0 1 420px", width: "100%", maxWidth: 420 }}>
      <BlockTitle>
        {average.maxLabel ? (
          <>
            <span className="max-md:hidden">Average</span>
            <span className="md:hidden">Average out of {average.maxLabel}</span>
          </>
        ) : (
          "Average"
        )}
      </BlockTitle>
      <span className={average.maxLabel ? "max-md:hidden" : undefined}>
        <Takeaway>{average.caption}</Takeaway>
      </span>
      <div style={{ display: "grid", gridTemplateColumns: "max-content minmax(0, 1fr)", columnGap: 10, rowGap: 10, alignItems: "center", paddingTop: 2 }} data-testid="r2-game-average">
        {average.rows.map((r, i) => (
          <React.Fragment key={r.player.id}>
            <span style={{ fontSize: 13, fontWeight: r.you ? 800 : 600, color: "var(--r2-text)", whiteSpace: "nowrap", maxWidth: 96, overflow: "hidden", textOverflow: "ellipsis" }}>{r.player.name}</span>
            <span style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
              <span
                className="r2-grow-x"
                style={{ "--r2-i": i, display: "block", height: 18, width: `${Math.max(8, r.fill * 220)}px`, maxWidth: "calc(100% - 56px)", flex: "none", borderRadius: 99, background: pcolor(r.player), boxShadow: "inset 0 0 0 1.5px var(--r2-ink)" } as React.CSSProperties}
              />
              <span className="r2-display r2-num" style={{ fontSize: 18, lineHeight: 1, color: "var(--r2-text)" }}>
                {r.label}
              </span>
            </span>
          </React.Fragment>
        ))}
      </div>
    </Card>
  );
}
