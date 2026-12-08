import React from "react";

export interface ScoreBarProps {
  /** 0-1 */
  fill: number;
  /** "of 1,000", "out of 6 guesses" */
  label: string;
  index?: number;
}

/** Progress bar under a result graphic: ink fill on an ink 20% track, against the game's fixed maximum. */
export function ScoreBar({ fill, label, index = 0 }: ScoreBarProps) {
  return (
    <div style={{ width: "var(--r2-rg-w, 200px)", maxWidth: "100%", display: "flex", flexDirection: "column", gap: 4 }}>
      <span style={{ display: "block", height: 8, borderRadius: 99, background: "rgba(18,18,18,0.2)", overflow: "hidden" }}>
        <span
          className="r2-grow-x"
          style={{ "--r2-i": index, display: "block", height: "100%", width: `${Math.max(0, Math.min(1, fill)) * 100}%`, borderRadius: 99, background: "var(--r2-ink)" } as React.CSSProperties}
        />
      </span>
      <span style={{ fontSize: 11, fontWeight: 700, lineHeight: 1.1, color: "var(--r2-ink)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
        {/* "out of 6 guesses" is "out of 6" on the phone */}
        <span className="max-md:hidden">{label}</span>
        <span className="md:hidden">{label.replace(/ guesses$/, "")}</span>
      </span>
    </div>
  );
}
