import React from "react";

export interface ChipProps {
  children: React.ReactNode;
  /** neutral (surface2) | ink (dark pill on colour) | lime | outline | on-colour (ink at 12%) */
  tone?: "neutral" | "ink" | "lime" | "outline" | "on-colour";
  size?: "sm" | "md";
  /** Anton caps (for YOU / COUNTS style tags) instead of Spline labels. */
  display?: boolean;
  icon?: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}

const TONES: Record<NonNullable<ChipProps["tone"]>, React.CSSProperties> = {
  neutral: { background: "var(--r2-surface2)", color: "var(--r2-text)" },
  ink: { background: "var(--r2-ink)", color: "var(--r2-paper)" },
  lime: { background: "var(--r2-lime)", color: "var(--r2-ink)" },
  outline: { background: "transparent", color: "var(--r2-text)", boxShadow: "inset 0 0 0 1.5px currentColor" },
  "on-colour": { background: "rgba(18,18,18,0.12)", color: "var(--r2-ink)" },
};

/** Small pill label. */
export function Chip({ children, tone = "neutral", size = "md", display = false, icon, className, style }: ChipProps) {
  const h = size === "sm" ? 18 : 26;
  return (
    <span
      className={className}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 4,
        height: h,
        padding: size === "sm" ? "0 7px" : "0 11px",
        borderRadius: 99,
        fontFamily: display ? "var(--r2-font-display)" : "var(--r2-font-body)",
        fontWeight: display ? 400 : 700,
        fontSize: display ? (size === "sm" ? 10 : 12) : size === "sm" ? 10 : 12,
        letterSpacing: display ? "0.06em" : 0,
        whiteSpace: "nowrap",
        lineHeight: 1,
        ...TONES[tone],
        ...style,
      }}
    >
      {icon}
      {children}
    </span>
  );
}

/** COUNTS (lime) or PENDING (outline) for a game that counts once half the active players post. */
export function StatusChip({ counts, label }: { counts: boolean; label?: string }) {
  return counts ? (
    <Chip tone="lime" display size="sm" style={{ height: 20 }}>
      {label ?? "COUNTS"}
    </Chip>
  ) : (
    <Chip tone="outline" display size="sm" style={{ height: 20 }}>
      {label ?? "PENDING"}
    </Chip>
  );
}
