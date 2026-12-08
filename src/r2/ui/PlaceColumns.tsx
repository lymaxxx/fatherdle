import React from "react";

export interface PlaceColumn {
  /** Label under the column, e.g. "WK 44". */
  label: string;
  /** Finishing place (1 = first). null = didn't play (empty slot). */
  place: number | null;
  /** In progress: dashed outline instead of a solid fill. */
  live?: boolean;
  /** Shared place: the number reads "=1". */
  tied?: boolean;
}

export interface PlaceColumnsProps {
  columns: PlaceColumn[];
  /** Width of one column (px). */
  width?: number;
  /** Height of the 1st-place column (px); others scale down. */
  maxHeight?: number;
  /** Print "1ST" instead of "1". */
  ordinal?: boolean;
  className?: string;
}

const SUFFIX = ["ST", "ND", "RD"];
function placeText(place: number, tied: boolean | undefined, ordinal: boolean): string {
  const v = place % 100;
  const suffix = v >= 11 && v <= 13 ? "TH" : SUFFIX[(place % 10) - 1] ?? "TH";
  return `${tied ? "=" : ""}${place}${ordinal ? suffix : ""}`;
}

const FILL = ["var(--r2-place-1)", "var(--r2-place-2)", "var(--r2-place-3)", "var(--r2-place-4)"];

/**
 * Finish by period: rounded-top columns, taller for a better place (1st lime, 2nd cream, 3rd sand, 4th+ surface2),
 * the place number on top inside the column, a small Anton label underneath. Reused by the player page.
 */
export function PlaceColumns({ columns, width = 36, maxHeight = 64, ordinal = false, className }: PlaceColumnsProps) {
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
                  // the live outline is always muted: the place colours vanish on a light surface
                  border: c.live ? `1.5px dashed var(--r2-muted)` : "none",
                  color: c.live ? "var(--r2-text)" : c.place >= 4 ? "var(--r2-text)" : "var(--r2-ink)",
                  display: "flex",
                  alignItems: "flex-start",
                  justifyContent: "center",
                  paddingTop: 6,
                  fontSize: width < 44 && ordinal ? 11 : width < 36 ? Math.max(11, Math.round(width * 0.42)) : 16,
                  position: "relative",
                  lineHeight: 1,
                  transformOrigin: "bottom",
                } as React.CSSProperties
              }
            >
              {c.tied ? <span aria-hidden style={{ position: "absolute", top: 3, left: 4, fontFamily: "var(--r2-font-body)", fontWeight: 800, fontSize: 10, lineHeight: 1 }}>=</span> : null}
              {placeText(c.place, false, ordinal)}
              {c.tied ? <span className="sr-only">tied</span> : null}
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
