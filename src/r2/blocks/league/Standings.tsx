"use client";

import React from "react";
import Link from "next/link";
import { StandingsBar } from "@/r2/ui/StandingsBar";
import { playerColorOf } from "@/r2/tokens";
import type { R2StandingRow } from "@/lib/analytics/r2/types";

export interface StandingsProps {
  rows: R2StandingRow[];
  /** "week": sub-line "5 counted · 3 wins" + day dots. "today": "5 of 9 counted · 3 wins". "final": "7 counted · 4 days won". */
  mode: "week" | "today" | "final";
  /** Counted games today (today mode sub-line). */
  countedTotal?: number;
  /** Rows beyond this many small rows are cut, my row pinned. */
  maxSmall?: number;
  /** Bars link to the player page. */
  link?: boolean;
  /** Reserve this fraction of the right edge for something else (the week overview sticker). */
  className?: string;
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function subline(r: R2StandingRow, mode: StandingsProps["mode"], countedTotal?: number): string | undefined {
  if (r.points == null) return undefined;
  if (mode === "final") return `${r.counted} counted${r.daysWon ? ` · ${plural(r.daysWon, "day")} won` : ""}`;
  const counted = mode === "today" && countedTotal != null ? `${r.counted} of ${countedTotal} counted` : `${r.counted} counted`;
  return r.wins > 0 ? `${counted} · ${plural(r.wins, "win")}` : counted;
}

const placeOf = (r: R2StandingRow) => (r.tied ? `=${r.rank}` : r.rank);

/**
 * League table (handover §6). Up to 9 players are all big pill rows; from 10, the top five are big and the rest
 * small rows: two columns on desktop (own shared scale), one column on phone (the big rows' scale).
 * One scale per group: the leader's bar plus points reach the right edge. No card behind it.
 */
export function Standings({ rows, mode, countedTotal, maxSmall = 12, link = true, className }: StandingsProps) {
  const many = rows.length >= 10;
  const big = many ? rows.slice(0, 5) : rows;
  let small = many ? rows.slice(5) : [];
  let pinned: R2StandingRow | null = null;
  if (small.length > maxSmall) {
    const me = small.findIndex((r) => r.you);
    small = small.slice(0, maxSmall);
    if (me >= maxSmall) pinned = rows[5 + me];
  }
  const maxPts = Math.max(0, ...rows.map((r) => r.points ?? 0));
  const scale = maxPts > 0 ? 1 / maxPts : 1;
  const digits = Math.max(1, String(maxPts).length);
  const smallMax = Math.max(0, ...small.map((r) => r.points ?? 0));
  const smallScale = smallMax > 0 ? 1 / smallMax : 1;
  const smallDigits = Math.max(1, String(smallMax).length);
  const anyTie = rows.some((r) => r.tied);

  const wrap = (r: R2StandingRow, node: React.ReactNode) =>
    link ? (
      <Link key={r.player.id} href={`/test/players/${r.player.id}`} style={{ display: "block", color: "inherit", textDecoration: "none" }}>
        {node}
      </Link>
    ) : (
      <div key={r.player.id}>{node}</div>
    );

  const bar = (r: R2StandingRow, i: number, size: "big" | "small", sc: number, dg: number) =>
    wrap(
      r,
      <StandingsBar
        place={placeOf(r)}
        name={r.player.name}
        color={playerColorOf({ color: r.player.color, slug: r.player.name.toLowerCase() })}
        initials={r.player.initials}
        points={r.points}
        subline={size === "big" ? subline(r, mode, countedTotal) : undefined}
        days={mode === "week" && r.days.length ? r.days : undefined}
        size={size}
        state={r.points == null ? "pending" : r.you ? "you" : "default"}
        scale={sc}
        digits={dg}
        index={i}
      />
    );

  return (
    <div className={[anyTie ? "r2-place-wide" : "", className].filter(Boolean).join(" ")} data-testid="r2-standings">
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--r2-bar-row-gap, 16px)" }}>
        {big.map((r, i) => bar(r, i, "big", scale, digits))}
      </div>
      {small.length > 0 ? (
        <div style={{ marginTop: 32 }}>
          <div className="r2-display" style={{ fontSize: 12, letterSpacing: "0.08em", color: "var(--r2-muted)", marginBottom: 14, lineHeight: 1, textTransform: "uppercase" }}>
            Ranks {small[0].rank}–{small[small.length - 1].rank}
          </div>
          {/* desktop: two columns, shared small scale */}
          <div
            className="r2-small-cols max-md:hidden"
            style={{ ["--r2-rows" as string]: Math.ceil(small.length / 2) } as React.CSSProperties}
          >
            {small.map((r, i) => bar(r, i, "small", smallScale, smallDigits))}
          </div>
          {/* phone: single column on the big rows' scale */}
          <div className="md:hidden">
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {small.map((r, i) => bar(r, i, "small", scale, digits))}
            </div>
          </div>
          {pinned ? (
            <div style={{ marginTop: 12 }}>
              <div style={{ color: "var(--r2-muted)", fontSize: 12, marginBottom: 6 }}>…</div>
              {bar(pinned, 0, "small", scale, digits)}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
