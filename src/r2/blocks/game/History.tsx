import React from "react";
import { Card } from "@/r2/ui/Card";
import { R2_PLACE_VARS } from "@/r2/tokens";
import { placeMark } from "@/lib/analytics/r2/common";
import { Avatar, BlockTitle, Takeaway } from "./shared";
import type { R2GameHistory } from "@/lib/analytics/r2/game-types";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const label = (d: string) => `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]}`;
const ord = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th"}`;

/** Place per day: lime 1st, cream 2nd, sand 3rd, dark 4th and later, dashed = no result. Numbers on desktop, colour only on phone. */
export function HistoryBlock({ history, today }: { history: R2GameHistory; today: string }) {
  const last = history.days[history.days.length - 1];
  return (
    <Card as="section" padding={20} style={{ display: "flex", flexDirection: "column", gap: 12, flex: "1 1 520px", maxWidth: "100%" }}>
      <BlockTitle>Last 14 days</BlockTitle>
      {history.sentence ? <Takeaway>{history.sentence}</Takeaway> : null}
      <div style={{ display: "flex", flexDirection: "column", gap: 4, overflow: "hidden" }} data-testid="r2-game-history">
        {history.rows.map((row, ri) => (
          <div key={row.player.id} className="r2-hist-row" style={{ display: "flex", alignItems: "center", gap: 4 }}>
            <span style={{ marginRight: 2, display: "inline-flex" }}>
              <Avatar player={row.player} size={24} ring={row.you} />
            </span>
            {row.places.map((p, ci) => {
              const none = p == null;
              const bg = none ? "transparent" : R2_PLACE_VARS[Math.min(Math.max(p, 1), 4) - 1];
              return (
                <span
                  key={ci}
                  className="r2-hist-cell r2-fade-up"
                  title={`${row.player.name} · ${label(history.days[ci])} · ${none ? "no result" : `${row.tied[ci] ? "=" : ""}${ord(p)}${history.counted[ci] ? "" : " (did not count)"}`}`}
                  style={
                    {
                      "--r2-i": ri * 0.5 + ci * 0.1,
                      opacity: none || history.counted[ci] ? 1 : 0.35,
                      background: bg,
                      border: none ? "1px dashed var(--r2-line)" : "none",
                      color: !none && p >= 4 ? "var(--r2-muted)" : "var(--r2-ink)",
                    } as React.CSSProperties
                  }
                >
                  <span className="max-md:hidden">{none ? "" : placeMark(p, !!row.tied[ci])}</span>
                </span>
              );
            })}
          </div>
        ))}
        <div style={{ display: "flex", justifyContent: "space-between", paddingLeft: 30, fontSize: 11, fontWeight: 600, color: "var(--r2-muted)", marginTop: 2 }} className="r2-hist-axis">
          <span>{label(history.days[0])}</span>
          <span>{last === today ? "Today" : label(last)}</span>
        </div>
      </div>
      {history.more > 0 ? <Takeaway>{`+${history.more} more ${history.more === 1 ? "player" : "players"} not shown.`}</Takeaway> : null}
    </Card>
  );
}
