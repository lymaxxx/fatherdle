import React from "react";

export interface PlayerCircleProps {
  /** Initial(s) shown inside. */
  initials?: string;
  /** Fill colour (player colour). */
  color?: string;
  /** px, or a CSS length such as a var() (then the ring/stroke use the large-size values). */
  size?: number | string;
  /** lime = 1st place ring; ink = plain outline; none. */
  ring?: "none" | "lime" | "ink";
  /** Dashed "+N" circle (people who haven't posted). Overrides initials/color. */
  more?: number;
  /** Text for the dashed circle instead of "+N" (e.g. "−4" for people who haven't posted). */
  moreLabel?: string;
  /** Colour of the gap between the circle and its lime ring (the surface it sits on). Default: page background. */
  ringGap?: string;
  /** Stroke of the circle itself (2px ink in the design). */
  stroke?: boolean;
  className?: string;
  title?: string;
  style?: React.CSSProperties;
}

/** Circle = player. Initials in Spline 800 on the player colour with a 2px ink stroke. */
export function PlayerCircle({
  initials = "?",
  color = "var(--r2-sand)",
  size = 36,
  ring = "none",
  more,
  moreLabel,
  ringGap = "var(--r2-bg)",
  stroke = true,
  className,
  title,
  style,
}: PlayerCircleProps) {
  const isMore = more !== undefined;
  const big = typeof size === "string" || size >= 32;
  const sw = big ? 2 : 1.5;
  return (
    <span
      className={className}
      title={title}
      style={{
        width: size,
        height: size,
        borderRadius: 99,
        flex: "none",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        background: isMore ? "transparent" : color,
        border: isMore ? `1.5px dashed var(--r2-muted)` : stroke ? `${sw}px solid var(--r2-ink)` : "none",
        color: isMore ? "var(--r2-muted)" : "var(--r2-ink)",
        fontFamily: "var(--r2-font-body)",
        fontWeight: 800,
        fontSize:
          typeof size === "string"
            ? `calc(${size} * ${isMore ? 0.34 : 0.42})`
            : Math.max(8, Math.round(size * (isMore ? 0.34 : 0.42))),
        lineHeight: 1,
        boxShadow:
          ring === "lime"
            ? `0 0 0 ${big ? 2 : 1.5}px ${ringGap}, 0 0 0 ${big ? 4 : 3}px var(--r2-lime)`
            : ring === "ink"
            ? "0 0 0 2px var(--r2-ink)"
            : undefined,
        ...style,
      }}
    >
      {isMore ? moreLabel ?? `+${more}` : initials}
    </span>
  );
}
