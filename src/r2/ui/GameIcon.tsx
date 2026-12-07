import React from "react";
import { gameIconOf } from "@/r2/tokens";

export interface GameIconProps {
  slug: string;
  /** Square size in px (24, 32, 40, 48, 64, 96 ...). */
  size?: number;
  className?: string;
  title?: string;
}

/**
 * Game icon (handover §4): rounded square (radius 14/48), Anton ink letters, fill = base colour with four
 * edge-aligned linear gradients (edge -> transparent over 38%). Never a radial fill, never a circle.
 */
export function GameIcon({ slug, size = 48, className, title }: GameIconProps) {
  const { code, base, edge, fg } = gameIconOf(slug);
  const lines = code.split("\n");
  const letters = lines.join("").length;
  const fontSize = size * (lines.length > 1 || letters >= 3 ? 21 : letters === 2 ? 27 : 32) / 48;
  const g = (dir: string) => `linear-gradient(${dir}, ${edge}, transparent 38%)`;
  return (
    <span
      className={["r2-icon", className].filter(Boolean).join(" ")}
      title={title}
      aria-hidden={title ? undefined : true}
      style={{
        width: size,
        height: size,
        borderRadius: (size * 14) / 48,
        flex: "none",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: base,
        backgroundImage: [g("to bottom"), g("to top"), g("to right"), g("to left")].join(","),
        color: fg,
        fontFamily: "var(--r2-font-display)",
        fontWeight: 400,
        fontSize,
        lineHeight: lines.length > 1 ? 0.9 : 1,
        letterSpacing: (0.4 * size) / 48,
        textAlign: "center",
        userSelect: "none",
      }}
    >
      {lines.length > 1 ? (
        <span style={{ display: "block" }}>
          {lines.map((l) => (
            <span key={l} style={{ display: "block" }}>
              {l}
            </span>
          ))}
        </span>
      ) : (
        code
      )}
    </span>
  );
}
