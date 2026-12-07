import React from "react";
import { R2_PLACE_VARS } from "@/r2/tokens";

export interface PlaceStripRow {
  id: string;
  label?: React.ReactNode;
  /** Place per column (1 = first). null = didn't play. */
  places: Array<number | null>;
}

export interface PlaceStripProps {
  rows: PlaceStripRow[];
  columns?: string[];
  cell?: number;
  gap?: number;
  /** Width reserved for row labels. */
  labelWidth?: number;
  className?: string;
}

/** players x days grid; each cell is coloured by the place (lime / cream / sand / dark) and carries the number. */
export function PlaceStrip({ rows, columns, cell = 32, gap = 4, labelWidth = 0, className }: PlaceStripProps) {
  return (
    <div className={className} style={{ display: "inline-flex", flexDirection: "column", gap }}>
      {columns ? (
        <div style={{ display: "flex", gap, paddingLeft: labelWidth ? labelWidth + gap : 0 }}>
          {columns.map((c, i) => (
            <span key={i} style={{ width: cell, textAlign: "center", fontFamily: "var(--r2-font-display)", fontSize: 11, letterSpacing: "0.05em", color: "var(--r2-muted)" }}>
              {c}
            </span>
          ))}
        </div>
      ) : null}
      {rows.map((r, ri) => (
        <div key={r.id} style={{ display: "flex", alignItems: "center", gap }}>
          {labelWidth ? <span style={{ width: labelWidth, flex: "none", fontSize: 13, fontWeight: 600, color: "var(--r2-text)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.label}</span> : null}
          {r.places.map((p, ci) => (
            <span
              key={ci}
              className="r2-fade-up r2-display"
              style={
                {
                  "--r2-i": ri + ci * 0.25,
                  width: cell,
                  height: cell,
                  borderRadius: Math.round(cell * 0.28),
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: Math.round(cell * 0.5),
                  lineHeight: 1,
                  background: p == null ? "transparent" : R2_PLACE_VARS[Math.min(p, 4) - 1],
                  border: p == null ? "1.5px dashed var(--r2-line)" : "none",
                  color: p != null && p >= 4 ? "var(--r2-text)" : "var(--r2-ink)",
                } as React.CSSProperties
              }
            >
              {p ?? ""}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}
