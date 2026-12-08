import React from "react";

export interface PlaceColumn {
  /** Label under the column, e.g. "WK 44". */
  label: string;
  /** Finishing place (1 = first). null = didn't play (empty slot). */
  place: number | null;
  /** In progress: dashed outline instead of a solid fill. */
  live?: boolean;
}

export interface PlaceColumnsProps {
  columns: PlaceColumn[];
  /** Width of one column (px). */
  width?: number;
  /** Height of the 1st-place column (px); others scale down. */
  maxHeight?: number;
  className?: string;
}

const FILL = ["var(--r2-place-1)", "var(--r2-place-2)", "var(--r2-place-3)", "var(--r2-place-4)"];

/**
 * Finish by period: rounded-top columns, taller for a better place (1st lime, 2nd cream, 3rd sand, 4th+ surface2),
 * the place number on top inside the column, a small Anton label underneath. Reused by the player page.
 */
export function PlaceColumns({ columns, width = 36, maxHeight = 64, className }: PlaceColumnsProps) {
  const h = (p: number) => Math.round(maxHeight * [1, 0.76, 0.56, 0.38][Math.min(Math.max(p, 1), 4) - 1]);
  return (
    <div className={className} style={{ display: "flex", alignItems: "flex-end", gap: 8 }}>
      {columns.map((c, i) => (
        <div key={i} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6, width }}>
          {c.place == null ? (
            <span style={{ width, height: 18, borderRadius: "8px 8px 4px 4px", border: "1.5px dashed var(--r2-line)" }} />
          ) : (
            <span
              className="r2-grow-y r2-display"
              style={
                {
                  "--r2-i": i,
                  width,
                  height: h(c.place),
                  borderRadius: "10px 10px 4px 4px",
                  background: c.live ? "transparent" : FILL[Math.min(c.place, 4) - 1],
                  // 4th+ is surface-on-surface when filled: a live column then needs a visible outline
                  border: c.live ? `1.5px dashed ${c.place >= 4 ? "var(--r2-muted)" : FILL[Math.min(c.place, 4) - 1]}` : "none",
                  color: c.live ? "var(--r2-text)" : c.place >= 4 ? "var(--r2-text)" : "var(--r2-ink)",
                  display: "flex",
                  alignItems: "flex-start",
                  justifyContent: "center",
                  paddingTop: 6,
                  fontSize: 16,
                  lineHeight: 1,
                  transformOrigin: "bottom",
                } as React.CSSProperties
              }
            >
              {c.place}
            </span>
          )}
          <span className="r2-display" style={{ fontSize: 10, letterSpacing: "0.05em", color: "var(--r2-muted)", lineHeight: 1, whiteSpace: "nowrap" }}>
            {c.label}
          </span>
        </div>
      ))}
    </div>
  );
}
