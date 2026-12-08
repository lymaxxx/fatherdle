import React from "react";

export interface CardProps {
  children: React.ReactNode;
  /** Coloured fill (a token var or a data colour). Default is the surface. */
  color?: string;
  /** Radius: 20 normally. `oversized` makes the 40 hero corner (one per screen, hero blocks only). */
  oversized?: boolean | "tl" | "tr" | "br" | "bl";
  padding?: number | string;
  className?: string;
  style?: React.CSSProperties;
  as?: "div" | "section" | "article";
}

/** Surface container, radius 20. Ink text on a coloured fill; text colour on the surface. */
export function Card({ children, color, oversized, padding = "var(--r2-card-pad, 20px)", className, style, as: Tag = "div" }: CardProps) {
  const R = "var(--r2-card-r, 20px)";
  const O = "var(--r2-hero-corner, 40px)"; // 40 desktop, 32 phone
  let radius: string | number = R;
  if (oversized) {
    const corner = oversized === true ? "br" : oversized;
    radius = `${corner === "tl" ? O : R} ${corner === "tr" ? O : R} ${corner === "br" ? O : R} ${corner === "bl" ? O : R}`;
  }
  return (
    <Tag
      className={className}
      style={{
        background: color ?? "var(--r2-surface)",
        color: color ? "var(--r2-ink)" : "var(--r2-text)",
        borderRadius: radius,
        padding,
        position: "relative",
        ...style,
      }}
    >
      {children}
    </Tag>
  );
}
