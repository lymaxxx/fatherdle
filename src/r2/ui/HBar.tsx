import React from "react";

export interface HBarProps {
  label?: React.ReactNode;
  value: number;
  /** Scale maximum (fixed game max, or the group max). */
  max: number;
  /** Text shown at the end of the bar. */
  valueLabel?: React.ReactNode;
  color?: string;
  /** Track colour. */
  track?: string;
  labelWidth?: number;
  height?: number;
  /** Text colour for label and value (ink on coloured blocks). */
  textColor?: string;
  index?: number;
  className?: string;
  /** Longest the track gets in px (bars in rows stop short of filling a wide column). */
  trackMaxWidth?: number;
}

/** Horizontal bar against a fixed max, value label at the end. */
export function HBar({ label, value, max, valueLabel, color = "var(--r2-lime)", track = "var(--r2-surface2)", labelWidth = 110, height = 14, textColor = "var(--r2-text)", index = 0, className, trackMaxWidth }: HBarProps) {
  const pct = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  return (
    <div className={className} style={{ display: "flex", alignItems: "center", gap: 12 }}>
      {label !== undefined ? (
        <span style={{ width: labelWidth, flex: "none", fontSize: 13, fontWeight: 600, color: textColor, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{label}</span>
      ) : null}
      <span style={{ flex: trackMaxWidth ? `0 1 ${trackMaxWidth}px` : 1, minWidth: 0, height, borderRadius: 99, background: track, overflow: "hidden", display: "block" }}>
        <span className="r2-grow-x" style={{ "--r2-i": index, display: "block", height: "100%", width: `${pct * 100}%`, borderRadius: 99, background: color } as React.CSSProperties} />
      </span>
      <span className="r2-display r2-num" style={{ flex: "none", minWidth: 36, textAlign: "right", fontSize: 18, lineHeight: 1, color: textColor }}>
        {valueLabel ?? value}
      </span>
    </div>
  );
}
