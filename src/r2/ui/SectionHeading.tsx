import React from "react";

export interface SectionHeadingProps {
  children: string;
  /** Optional one-sentence explainer under the heading (Spline 500, muted). */
  sentence?: React.ReactNode;
  right?: React.ReactNode;
  /** Colour override for use on a coloured block (default text). */
  color?: string;
  className?: string;
}

/** Section heading: Anton h2 (32 / 26), caps, plus an optional sentence. */
export function SectionHeading({ children, sentence, right, color, className }: SectionHeadingProps) {
  return (
    <div className={className} style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 16 }}>
      <div style={{ minWidth: 0 }}>
        <h2 className="r2-display" style={{ margin: 0, fontSize: "var(--r2-fs-h2)", lineHeight: 1, textTransform: "uppercase", color: color ?? "var(--r2-text)" }}>
          {children}
        </h2>
        {sentence ? (
          <p style={{ margin: "8px 0 0", fontSize: "var(--r2-fs-caption)", fontWeight: 500, color: color ? "var(--r2-ink-muted)" : "var(--r2-muted)", lineHeight: 1.3 }}>{sentence}</p>
        ) : null}
      </div>
      {right ? <div style={{ flex: "none" }}>{right}</div> : null}
    </div>
  );
}
