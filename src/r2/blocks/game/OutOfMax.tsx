"use client";

import React, { useLayoutEffect, useRef, useState } from "react";
import { Card } from "@/r2/ui/Card";
import { Avatar, BlockTitle, Takeaway } from "./shared";
import type { R2GameOutOfMax, R2GameRounds } from "@/lib/analytics/r2/game-types";

const DOT = 36;
const PAD = 22;
const LANES = [0, -1, 1, -2, 2];

/** Assigns each dot a lane (0 = on the axis, -1 above, +1 below ...) so neighbours never overlap. */
function lanesFor(pcts: number[], width: number): number[] {
  const order = pcts.map((p, i) => ({ p, i })).sort((a, b) => a.p - b.p);
  const placed: Array<{ x: number; lane: number }> = [];
  const out = new Array<number>(pcts.length).fill(0);
  for (const { p, i } of order) {
    const x = PAD + p * Math.max(1, width - PAD * 2);
    const lane = LANES.find((l) => !placed.some((o) => o.lane === l && Math.abs(o.x - x) < DOT + 2)) ?? 0;
    placed.push({ x, lane });
    out[i] = lane;
  }
  return out;
}

/** Player averages as dots on a fixed axis, a line for the group average of every result. */
export function OutOfMaxPlot({ plot, color }: { plot: R2GameOutOfMax; color: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(900);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    setWidth(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  const lanes = lanesFor(plot.dots.map((d) => d.pct), width);
  const up = Math.max(0, ...lanes.map((l) => -l));
  const down = Math.max(0, ...lanes.map((l) => l));
  const STEP = DOT + 2;
  const axisY = 34 + up * STEP + DOT / 2;
  const height = axisY + DOT / 2 + down * STEP + 34;
  const x = (pct: number) => `calc(${PAD}px + (100% - ${PAD * 2}px) * ${pct})`;
  return (
    <div ref={ref} style={{ position: "relative", width: "100%", height }} role="img" aria-label={plot.dots.map((d) => `${d.player.name} ${d.label}`).join(", ") + `, group ${plot.group.label}`} data-testid="r2-game-plot">
      <div style={{ position: "absolute", left: PAD, right: PAD, top: axisY - 2, height: 4, borderRadius: 99, background: "var(--r2-surface2)" }} />
      {/* group average */}
      <div style={{ position: "absolute", left: x(plot.group.pct), top: axisY - 30 - up * STEP, height: 30 + 22 + up * STEP + 6, width: 2, background: color, transform: "translateX(-1px)" }} />
      <span className="r2-display r2-game-gc" style={{ position: "absolute", left: x(plot.group.pct), top: axisY - 48 - up * STEP, marginLeft: 6, fontSize: 11, letterSpacing: "0.08em", whiteSpace: "nowrap", "--gc": color } as React.CSSProperties} data-gc>
        GROUP AVG {plot.group.label}
      </span>
      {plot.dots.map((d, i) => (
        <span
          key={d.player.id}
          className="r2-dot-pop"
          title={`${d.player.name} ${d.label}`}
          style={{ "--r2-i": i, position: "absolute", left: x(d.pct), top: axisY - DOT / 2 + lanes[i] * STEP, marginLeft: -DOT / 2 } as React.CSSProperties}
        >
          <Avatar player={d.player} size={DOT} ring={d.you} />
        </span>
      ))}
      {plot.ticks.map((t) => (
        <span key={t.value} className="r2-display r2-num" style={{ position: "absolute", left: x(t.pct), bottom: 0, transform: "translateX(-50%)", fontSize: 12, letterSpacing: "0.04em", color: "var(--r2-muted)" }}>
          {t.label}
        </span>
      ))}
    </div>
  );
}

/** "BY ROUND" bars: a fixed track, the average in the game colour, the number in Anton. */
export function RoundsRow({ rounds, color, inline }: { rounds: R2GameRounds; color: string; inline: boolean }) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "10px 24px" }} data-testid="r2-game-rounds">
      {inline ? <span className="r2-display" style={{ fontSize: 12, letterSpacing: "0.08em", color: "var(--r2-muted)" }}>{rounds.title}</span> : null}
      {rounds.rows.map((r, i) => (
        <div key={r.label} style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ fontSize: 13, fontWeight: 600, whiteSpace: "nowrap", minWidth: 84 }}>{r.label}</span>
          <span style={{ display: "block", width: 120, height: 12, borderRadius: 99, background: "var(--r2-surface2)", overflow: "hidden" }}>
            <span className="r2-grow-x" style={{ "--r2-i": i, display: "block", height: "100%", width: `${Math.max(3, r.fill * 100)}%`, borderRadius: 99, background: color } as React.CSSProperties} />
          </span>
          <span className="r2-display r2-num" style={{ fontSize: 16, lineHeight: 1 }}>
            {r.display}
          </span>
        </div>
      ))}
    </div>
  );
}

export function OutOfMaxBlock({ plot, rounds, color }: { plot: R2GameOutOfMax; rounds: R2GameRounds | null; color: string }) {
  return (
    <Card as="section" padding="var(--r2-panel-pad, 24px)" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <BlockTitle>{plot.title}</BlockTitle>
      <Takeaway strong>{plot.sentence}</Takeaway>
      <OutOfMaxPlot plot={plot} color={color} />
      {rounds ? <RoundsRow rounds={rounds} color={color} inline /> : null}
    </Card>
  );
}

/** By-round split as a block of its own (GeoGuessr and Whenography have no plot to hang it under). */
export function RoundsBlock({ rounds, color }: { rounds: R2GameRounds; color: string }) {
  return (
    <Card as="section" padding={20} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <BlockTitle>{rounds.title}</BlockTitle>
      {rounds.caption ? <Takeaway>{rounds.caption}</Takeaway> : null}
      <RoundsRow rounds={rounds} color={color} inline={false} />
    </Card>
  );
}
