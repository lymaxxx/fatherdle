import React, { useMemo } from "react";
import { cx } from "./cx";
import { CountNum } from "./CountNum";

export type StickerCorner = "tr" | "tl" | "br" | "bl";

export interface StickerProps {
  /** Pixel size of the badge (outer, without the stroke). */
  size?: number;
  /** Fill colour. Pink by default. */
  color?: string;
  /** Stroke colour: the colour of the surface it sits on, so it reads as a cut-out. 4-6px. */
  stroke?: string;
  strokeWidth?: number;
  /** wavy = scalloped verdict/streak/champion badge; burst = spiky record star. */
  shape?: "wavy" | "burst" | "star";
  /** Degrees. */
  rotate?: number;
  /** Centre content (ink). */
  children?: React.ReactNode;
  /**
   * Absolutely position over a corner of the nearest `position: relative` parent.
   * The sticker overhangs the corner by `overhang` (default 35% of its size).
   */
  corner?: StickerCorner;
  overhang?: number;
  /** Wavy shape: number of lobes (12) and depth 0-1 (0.07). The streak sticker uses ~16 lobes, deeper. */
  lobes?: number;
  amp?: number;
  /** Only the hero streak sticker sways. */
  sway?: boolean;
  className?: string;
  style?: React.CSSProperties;
  title?: string;
}

function wavyPath(lobes = 12, amp = 0.07): string {
  const pts: string[] = [];
  const N = 120;
  for (let i = 0; i <= N; i++) {
    const t = (i / N) * Math.PI * 2;
    const r = 12 * (1 - amp + amp * Math.cos(lobes * t));
    pts.push(`${i === 0 ? "M" : "L"}${(12 + r * Math.cos(t)).toFixed(2)} ${(12 + r * Math.sin(t)).toFixed(2)}`);
  }
  return pts.join("") + "Z";
}

/** Sharp-pointed champion star (design: 12 points, inner radius 78%). */
function starPath(points = 12, inner = 0.78): string {
  const pts: string[] = [];
  for (let i = 0; i < points * 2; i++) {
    const r = 12 * (i % 2 === 0 ? 1 : inner);
    const t = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
    pts.push(`${i === 0 ? "M" : "L"}${(12 + r * Math.cos(t)).toFixed(2)} ${(12 + r * Math.sin(t)).toFixed(2)}`);
  }
  return pts.join("") + "Z";
}

/** The burst from the design file (header Wrapped star), viewBox 0 0 24 24. */
const BURST = "M12 0l2.8 5.3 5.7-1.8-1.8 5.7 5.3 2.8-5.3 2.8 1.8 5.7-5.7-1.8-2.8 5.3-2.8-5.3-5.7 1.8 1.8-5.7-5.3-2.8 5.3-2.8-1.8-5.7 5.7 1.8z";

/** Wavy star sticker with a background-colour stroke. Pops in with a spring. */
export function Sticker({
  size = 64,
  color = "var(--r2-pink)",
  stroke = "var(--r2-bg)",
  strokeWidth = 5,
  shape = "wavy",
  rotate = 0,
  children,
  corner,
  overhang,
  sway = false,
  lobes,
  amp,
  className,
  style,
  title,
}: StickerProps) {
  const d = useMemo(() => (shape === "wavy" ? wavyPath(lobes, amp) : shape === "star" ? starPath(lobes ?? 12, 1 - (amp ?? 0.22)) : BURST), [shape, lobes, amp]);
  const o = overhang ?? Math.round(size * 0.35);
  const pos: React.CSSProperties = corner
    ? {
        position: "absolute",
        ...(corner[0] === "t" ? { top: -o } : { bottom: -o }),
        ...(corner[1] === "r" ? { right: -o } : { left: -o }),
      }
    : { position: "relative" };
  return (
    <span
      className={cx(sway ? "r2-sticker-sway" : "r2-sticker-pop", className)}
      title={title}
      style={
        {
          width: size,
          height: size,
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          flex: "none",
          "--r2-rot": `${rotate}deg`,
          transform: `rotate(${rotate}deg)`,
          ...pos,
          ...style,
        } as React.CSSProperties
      }
    >
      <svg
        viewBox="0 0 24 24"
        width={size}
        height={size}
        style={{ position: "absolute", inset: 0, overflow: "visible" }}
        aria-hidden
      >
        <path
          d={d}
          fill={color}
          stroke={stroke}
          strokeWidth={(strokeWidth * 24) / size}
          strokeLinejoin="round"
          paintOrder="stroke"
        />
      </svg>
      <span style={{ position: "relative", color: "var(--r2-ink)", textAlign: "center", lineHeight: 1 }}>{children}</span>
    </span>
  );
}

/** Champion sticker content: total big (0.38 x size), "PTS" small (0.12 x size), both Anton. */
export function PointsSticker({ points, size = 120, ...rest }: { points: number | string; size?: number } & Omit<StickerProps, "children" | "size">) {
  return (
    <Sticker size={size} {...rest}>
      <span style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: size * 0.01 }}>
        <span className="r2-display r2-num" style={{ fontSize: size * 0.38, lineHeight: 1 }}>
          {typeof points === "number" ? <CountNum value={points} /> : points}
        </span>
        <span className="r2-display" style={{ fontSize: size * 0.12, lineHeight: 1, letterSpacing: "0.08em" }}>
          PTS
        </span>
      </span>
    </Sticker>
  );
}
