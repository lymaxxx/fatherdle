import React from "react";
import { R2_PLACE_VARS } from "@/r2/tokens";

export interface PlaceStripRow {
  id: string;
  label?: React.ReactNode;
  /** Place per column (1 = first). null = didn't play. */
  places: Array<number | null>;
  /** Posted that day but nothing counted: a greyed-out empty cell (35%), no number. */
  dim?: boolean[];
  /** Per column: this place is shared with another player ("=1"). */
  tied?: boolean[];
  /** Hover / screen-reader text per column (e.g. the date). */
  titles?: string[];
}

export interface PlaceStripProps {
  rows: PlaceStripRow[];
  columns?: string[];
  cell?: number;
  /** Cell width when wider than tall (the week overview grid: 84 x 40). */
  cellWidth?: number;
  gap?: number;
  /** Width reserved for row labels. */
  labelWidth?: number;
  /** On a coloured block: cells get a 1.5px ink stroke and 4th+ are transparent with an ink outline. */
  onColour?: boolean;
  className?: string;
}

/** players x days grid; each cell is coloured by the place (lime / cream / sand / dark) and carries the number. */
export function PlaceStrip({ rows, columns, cell = 32, cellWidth, gap = 4, labelWidth = 0, onColour = false, className }: PlaceStripProps) {
  return (
    <div className={className} style={{ display: "inline-flex", flexDirection: "column", gap }}>
      {columns ? (
        <div style={{ display: "flex", gap, paddingLeft: labelWidth ? labelWidth + gap : 0 }}>
          {columns.map((c, i) => (
            <span key={i} style={{ width: cellWidth ?? cell, textAlign: "center", fontFamily: "var(--r2-font-display)", fontSize: 11, letterSpacing: "0.05em", color: onColour ? "var(--r2-ink-muted)" : "var(--r2-muted)" }}>
              {c}
            </span>
          ))}
        </div>
      ) : null}
      {rows.map((r, ri) => (
        <div key={r.id} style={{ display: "flex", alignItems: "center", gap }}>
          {labelWidth ? <span style={{ width: labelWidth, flex: "none", fontSize: 13, fontWeight: 600, color: "var(--r2-text)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.label}</span> : null}
          {r.places.map((p, ci) => r.dim?.[ci] ? (
            <span key={ci} aria-label="Didn't count" title={r.titles?.[ci]} style={{ width: cellWidth ?? cell, height: cell, borderRadius: Math.round(cell * 0.28), flex: "none", opacity: 0.35, background: onColour ? "transparent" : "var(--r2-surface2)", border: `1.5px solid ${onColour ? "var(--r2-ink)" : "var(--r2-line)"}` }} />
          ) : (
            <span
              key={ci}
              title={r.titles?.[ci]}
              className="r2-fade-up r2-display"
              style={
                {
                  "--r2-i": ri + ci * 0.25,
                  width: cellWidth ?? cell,
                  height: cell,
                  borderRadius: Math.round(cell * 0.28),
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: Math.max(10, Math.round(cell * 0.5)),
                  position: "relative",
                  lineHeight: 1,
                  background: p == null || p <= 0 ? "transparent" : onColour && p >= 4 ? "transparent" : R2_PLACE_VARS[Math.min(Math.max(p, 1), 4) - 1],
                  border:
                    p == null || p <= 0
                      ? `1.5px dashed ${onColour ? "var(--r2-ink-muted)" : "var(--r2-line)"}`
                      : onColour
                      ? "1.5px solid var(--r2-ink)"
                      : "none",
                  color: p != null && p >= 4 && !onColour ? "var(--r2-text)" : "var(--r2-ink)",
                } as React.CSSProperties
              }
            >
              {p != null && p > 0 && r.tied?.[ci] ? (
                <span aria-hidden style={{ position: "absolute", top: Math.max(1, Math.round(cell * 0.06)), left: Math.max(2, Math.round(cell * 0.12)), fontFamily: "var(--r2-font-body)", fontWeight: 800, fontSize: Math.max(9, Math.round(cell * 0.34)), lineHeight: 1 }}>=</span>
              ) : null}
              {p != null && p > 0 ? p : ""}
              {p != null && p > 0 && r.tied?.[ci] ? <span className="sr-only">tied</span> : null}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}
