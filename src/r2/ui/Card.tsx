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
export function Card({ children, color, oversized, padding = 20, className, style, as: Tag = "div" }: CardProps) {
  const R = 20;
  const O = 40;
  let radius: string | number = R;
  if (oversized) {
    const corner = oversized === true ? "br" : oversized;
    radius = `${corner === "tl" ? O : R}px ${corner === "tr" ? O : R}px ${corner === "br" ? O : R}px ${corner === "bl" ? O : R}px`;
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
