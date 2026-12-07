import React from "react";

export interface DensityCurveProps {
  /** Mean and standard deviation, normalised 0-1 over the game's fixed max (or the group min-max range). */
  mean: number;
  sd: number;
  /** Label for the average marker, e.g. "avg 742". */
  avgLabel?: string;
  minLabel?: string;
  maxLabel?: string;
  width?: number;
  height?: number;
  /** Stroke/fill colour; ink on coloured blocks. */
  color?: string;
  className?: string;
}

/**
 * Density curve per "Spec · Density curve": 41 samples, x = i/40*w, z = (x/w - mean)/sd,
 * y = (h-6) - exp(-z²/2)*(h-24). Fill 20% under the curve, 2px stroke, 2px avg marker with an "avg" label
 * at the top, min/max labels on the axis. Draws in, then the fill fades, then the marker drops.
 */
export function DensityCurve({ mean, sd, avgLabel, minLabel, maxLabel, width = 320, height = 96, color = "var(--r2-ink)", className }: DensityCurveProps) {
  const w = width;
  const h = height;
  const s = Math.max(sd, 0.02);
  const pts: Array<[number, number]> = [];
  for (let i = 0; i <= 40; i++) {
    const x = (i / 40) * w;
    const z = (x / w - mean) / s;
    pts.push([x, h - 6 - Math.exp((-z * z) / 2) * (h - 24)]);
  }
  const line = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
  const area = `${line}L${w} ${h}L0 ${h}Z`;
  const mx = Math.min(1, Math.max(0, mean)) * w;
  const right = mx > w * 0.72;
  const total = h + 16;
  return (
    <svg viewBox={`0 0 ${w} ${total}`} width="100%" style={{ display: "block", maxWidth: w, overflow: "visible" }} className={className} role="img" aria-label={`Distribution${avgLabel ? `, ${avgLabel}` : ""}`}>
      <path d={area} fill={color} fillOpacity={0.2} className="r2-curve-fill" />
      <path d={line} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" pathLength={1} className="r2-draw" />
      <g className="r2-curve-avg">
        <line x1={mx} x2={mx} y1={0} y2={h} stroke={color} strokeWidth={2} />
        {avgLabel ? (
          <text x={right ? mx - 5 : mx + 5} y={9} textAnchor={right ? "end" : "start"} fill={color} style={{ fontFamily: "var(--r2-font-body)", fontWeight: 700, fontSize: 10 }}>
            {avgLabel}
          </text>
        ) : null}
      </g>
      {minLabel ? (
        <text x={0} y={h + 13} fill={color} fillOpacity={0.65} style={{ fontFamily: "var(--r2-font-body)", fontWeight: 600, fontSize: 10 }}>
          {minLabel}
        </text>
      ) : null}
      {maxLabel ? (
        <text x={w} y={h + 13} textAnchor="end" fill={color} fillOpacity={0.65} style={{ fontFamily: "var(--r2-font-body)", fontWeight: 600, fontSize: 10 }}>
          {maxLabel}
        </text>
      ) : null}
    </svg>
  );
}
