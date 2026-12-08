"use client";

import React, { useLayoutEffect, useRef, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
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
  className?: string;
  /** Phone: how many small rows show before "Show all N" (default 5, so ranks 6-10). */
  phoneSmall?: number;
  /** Tie week: final sublines also show game wins ("7 counted · 3 wins · 2 days won"). */
  tieWeek?: boolean;
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function subline(r: R2StandingRow, mode: StandingsProps["mode"], countedTotal?: number, tieWeek?: boolean): string | undefined {
  if (r.points == null) return undefined;
  if (mode === "final") {
    const wins = tieWeek && r.wins > 0 ? ` · ${plural(r.wins, "win")}` : "";
    return `${r.counted} counted${wins}${r.daysWon ? ` · ${plural(r.daysWon, "day")} won` : ""}`;
  }
  const counted = mode === "today" && countedTotal != null ? `${r.counted} of ${countedTotal} counted` : `${r.counted} counted`;
  return r.wins > 0 ? `${counted} · ${plural(r.wins, "win")}` : counted;
}

/** Level rows keep the standard place column: a small "=" tucked in front of the number. */
const placeOf = (r: R2StandingRow): React.ReactNode =>
  r.tied ? (
    <>
      <span style={{ fontSize: "0.5em", marginRight: 1, verticalAlign: "0.35em" }}>=</span>
      {r.rank}
    </>
  ) : (
    r.rank
  );

/**
 * FLIP on rank change: rows tagged `data-flip` slide from their old position to the new one (400ms) and the climber
 * pulses once. Skipped on first paint, under prefers-reduced-motion, and when nothing moved.
 */
function useFlip(root: React.RefObject<HTMLElement | null>, order: string) {
  const prev = useRef<Map<string, { x: number; y: number; rank: number }>>(new Map());
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const reduce = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const next = new Map<string, { x: number; y: number; rank: number }>();
    el.querySelectorAll<HTMLElement>("[data-flip]").forEach((n) => {
      if (n.offsetParent === null) return; // hidden twin (desktop/phone)
      const r = n.getBoundingClientRect();
      next.set(n.dataset.flip!, { x: r.left, y: r.top, rank: Number(n.dataset.rank) });
    });
    if (!reduce && prev.current.size) {
      el.querySelectorAll<HTMLElement>("[data-flip]").forEach((n) => {
        const a = prev.current.get(n.dataset.flip!);
        const b = next.get(n.dataset.flip!);
        if (!a || !b || (a.x === b.x && a.y === b.y) || typeof n.animate !== "function") return;
        n.animate([{ transform: `translate(${a.x - b.x}px, ${a.y - b.y}px)` }, { transform: "none" }], { duration: 400, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
        if (b.rank < a.rank) {
          n.classList.remove("r2-pulse");
          void n.offsetWidth;
          n.classList.add("r2-pulse");
        }
      });
    }
    prev.current = next;
  }, [root, order]);
}

/**
 * League table (handover §6). Up to 9 players are all big pill rows; from 10, the top five are big and the rest
 * small rows: two columns on desktop (own shared scale), one column on phone (the big rows' scale).
 * One scale per group: the leader's bar plus points reach the right edge. No card behind it.
 */
export function Standings({ rows, mode, countedTotal, maxSmall = 12, link = true, className, phoneSmall = 5, tieWeek }: StandingsProps) {
  const [expanded, setExpanded] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  useFlip(rootRef, rows.map((r) => `${r.player.id}:${r.rank}`).join(","));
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

  const wrap = (r: R2StandingRow, node: React.ReactNode) =>
    link ? (
      <Link key={r.player.id} data-flip={r.player.id} data-rank={r.rank} href={`/test/players/${r.player.id}`} style={{ display: "block", color: "inherit", textDecoration: "none" }}>
        {node}
      </Link>
    ) : (
      <div key={r.player.id} data-flip={r.player.id} data-rank={r.rank}>{node}</div>
    );

  // Phone: ranks 6-10 first, "Show all N" for the rest; my row stays pinned when it would be hidden.
  const phoneList = expanded ? small : small.slice(0, phoneSmall);
  const phoneHidden = small.length - phoneList.length;
  const phonePinned = !expanded && pinned == null ? small.slice(phoneSmall).find((r) => r.you) ?? null : pinned;

  const bar = (r: R2StandingRow, i: number, size: "big" | "small", sc: number, dg: number, match?: number) =>
    wrap(
      r,
      <StandingsBar
        place={placeOf(r)}
        name={r.player.name}
        color={playerColorOf({ color: r.player.color, slug: r.player.name.toLowerCase() })}
        initials={r.player.initials}
        points={r.points}
        subline={size === "big" ? subline(r, mode, countedTotal, tieWeek) : undefined}
        days={(mode === "week" || mode === "final") && r.days.length ? r.days : undefined}
        size={size}
        state={r.points == null ? "pending" : r.you ? "you" : "default"}
        you={r.you}
        matchBig={match}
        scale={sc}
        digits={dg}
        index={i}
      />
    );

  return (
    <div ref={rootRef} className={className} data-testid="r2-standings">
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--r2-bar-row-gap, 16px)" }}>
        {big.map((r, i) => bar(r, i, "big", scale, digits))}
      </div>
      {small.length > 0 ? (
        <div style={{ marginTop: 32 }}>
          {/* desktop: two columns, shared small scale */}
          <div className="max-md:hidden">
            <div className="r2-display" style={{ fontSize: 12, letterSpacing: "0.08em", color: "var(--r2-muted)", marginBottom: 14, lineHeight: 1, textTransform: "uppercase" }}>
              Ranks {small[0].rank}–{small[small.length - 1].rank}
            </div>
            <div className="r2-small-cols" style={{ ["--r2-rows" as string]: Math.ceil(small.length / 2) } as React.CSSProperties}>
              {small.map((r, i) => bar(r, i, "small", smallScale, smallDigits))}
            </div>
            {pinned ? (
              <div style={{ marginTop: 12 }}>
                <div style={{ color: "var(--r2-muted)", fontSize: 12, marginBottom: 6 }}>…</div>
                {bar(pinned, 0, "small", smallScale, smallDigits)}
              </div>
            ) : null}
          </div>
          {/* phone: one column on the big rows' scale, first five, then "Show all" */}
          <div className="md:hidden">
            <div className="r2-display" style={{ fontSize: 12, letterSpacing: "0.08em", color: "var(--r2-muted)", marginBottom: 14, lineHeight: 1, textTransform: "uppercase" }}>
              Ranks {small[0].rank}–{phoneList[phoneList.length - 1].rank}
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {phoneList.map((r, i) => bar(r, i, "small", scale, digits, digits))}
            </div>
            {phonePinned ? (
              <div style={{ marginTop: 10 }}>
                <div style={{ color: "var(--r2-muted)", fontSize: 12, margin: "0 0 6px 28px" }}>…</div>
                {bar(phonePinned, 0, "small", scale, digits, digits)}
              </div>
            ) : null}
            {small.length > phoneSmall ? (
              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                aria-expanded={expanded}
                style={{ marginTop: 16, display: "inline-flex", alignItems: "center", gap: 8, height: 44, padding: "0 20px", borderRadius: 99, border: "2px solid var(--r2-text)", background: "transparent", color: "var(--r2-text)", fontWeight: 700, fontSize: 15, cursor: "pointer" }}
              >
                {expanded ? "Show fewer" : `Show all ${rows.length}`}
                {expanded ? <ChevronUp size={16} aria-hidden /> : <ChevronDown size={16} aria-hidden />}
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
