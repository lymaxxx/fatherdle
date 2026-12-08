import React from "react";

export interface DistributionBin {
  label: string;
  count: number;
  /** Highlight this column (e.g. where you are). */
  highlight?: boolean;
}

export interface DistributionColumnsProps {
  bins: DistributionBin[];
  height?: number;
  /** Column colour (ink on coloured blocks, a data colour on the surface). */
  color?: string;
  /** Text colour for counts/labels. */
  textColor?: string;
  gap?: number;
  className?: string;
}

/** Histogram: rounded columns, the count above each, the label below. Heights share one scale. */
export function DistributionColumns({ bins, height = 120, color = "var(--r2-ink)", textColor = "var(--r2-ink)", gap = 6, className }: DistributionColumnsProps) {
  const max = Math.max(1, ...bins.map((b) => b.count));
  return (
    <div className={className} style={{ display: "flex", alignItems: "flex-end", gap, height: height + 40 }} role="img" aria-label="Distribution">
      {bins.map((b, i) => {
        const h = b.count === 0 ? 3 : Math.max(8, (b.count / max) * height);
        return (
          <div key={i} style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", gap: 4 }}>
            <span className="r2-display r2-num" style={{ fontSize: 14, lineHeight: 1, color: textColor, opacity: b.count === 0 ? 0.65 : 1 }}>
              {b.count}
            </span>
            <span
              className="r2-grow-y"
              style={{ "--r2-i": i, width: "100%", height: h, borderRadius: "8px 8px 3px 3px", background: color, opacity: b.highlight === false ? 0.35 : b.count === 0 ? 0.25 : b.highlight ? 1 : 0.85 } as React.CSSProperties}
            />
            <span style={{ fontSize: 10, fontWeight: 600, color: textColor, opacity: 0.65, lineHeight: 1 }}>{b.label}</span>
          </div>
        );
      })}
    </div>
  );
}
