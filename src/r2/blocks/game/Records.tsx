import React from "react";
import { Card } from "@/r2/ui/Card";
import { Sticker } from "@/r2/ui/Sticker";
import { BlockTitle } from "./shared";
import type { R2GameRecord } from "@/lib/analytics/r2/game-types";

/** Best ever (and best round) with holder and date. A burst sticker only when a record fell this week. */
export function RecordsBlock({ records }: { records: R2GameRecord[] }) {
  const fresh = records.some((r) => r.fresh);
  return (
    <Card as="section" padding={20} style={{ display: "flex", flexDirection: "column", gap: 12, flex: "0 1 360px", width: "100%", maxWidth: 360 }}>
      {fresh ? (
        <Sticker shape="burst" size={76} color="var(--r2-lime)" stroke="var(--r2-bg)" strokeWidth={5} rotate={10} corner="tr" overhang={26} title="New record this week">
          <span className="r2-display" style={{ fontSize: 14, lineHeight: 0.95, display: "block" }}>
            NEW
            <br />
            BEST
          </span>
        </Sticker>
      ) : null}
      <BlockTitle>Records</BlockTitle>
      {records.map((r) => (
        <div key={r.label} className="r2-game-rec" data-testid="r2-game-record">
          <span className="max-md:hidden" style={{ fontSize: 13, fontWeight: 600, color: "var(--r2-muted)" }}>
            {r.label}
          </span>
          <div style={{ display: "flex", alignItems: "flex-end", gap: 8, minWidth: 0 }}>
            <span className="r2-display r2-num" style={{ fontSize: "var(--r2-rec-size, 40px)", lineHeight: 1, whiteSpace: "nowrap" }}>
              {r.value}
            </span>
            <span className="max-md:hidden" style={{ fontSize: 13, fontWeight: 600, color: "var(--r2-muted)", paddingBottom: 3 }}>
              {r.who.name} · {r.date}
              {r.extra ? ` · ${r.extra}` : ""}
            </span>
          </div>
          <span className="md:hidden" style={{ display: "flex", flexDirection: "column", gap: 1 }}>
            <span style={{ fontSize: 13, fontWeight: 800 }}>{r.label}</span>
            <span style={{ fontSize: 12, fontWeight: 600, color: "var(--r2-muted)" }}>
              {r.who.name} · {r.date}
              {r.extra ? ` · ${r.extra}` : ""}
            </span>
          </span>
        </div>
      ))}
    </Card>
  );
}
