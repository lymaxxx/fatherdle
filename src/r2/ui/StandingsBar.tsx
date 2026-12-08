"use client";

import React from "react";
import { PlayerCircle } from "./PlayerCircle";
import { Chip } from "./Chip";
import { useCountUp } from "@/r2/hooks/useCountUp";

export interface StandingsBarProps {
  place: React.ReactNode;
  name: string;
  /** Player colour. */
  color: string;
  initials?: string;
  /** null = nothing submitted (shows the pending state's dash). */
  points: number | null;
  /** e.g. "5 counted · 3 wins". Pending rows show "Nothing submitted yet" when omitted. */
  subline?: string;
  /** Days won this week, Monday to Sunday (7 booleans). Desktop big rows only. */
  days?: boolean[];
  size?: "big" | "small";
  state?: "default" | "you" | "pending";
  /** This row is me (shows the YOU chip). Independent of `state`, so a pending row can still be mine. */
  you?: boolean;
  /**
   * Small rows only: size the bar on the scale of a big-row list with this many points digits, so a small row
   * (phone, one column under the big rows) draws the same px/pt as the rows above it.
   */
  matchBig?: number;
  /**
   * Fraction of the row track one point is worth (e.g. 1 / leaderPoints). Parents pass the same scale to
   * rows that must share one: the leader's bar + points then reach the right edge of the column.
   */
  scale: number;
  /** Bar sits on a paper/cream card (component sheet) instead of the page: ink place/points. */
  onPaper?: boolean;
  /** Row index for the stagger (60ms per row). */
  index?: number;
  animate?: boolean;
  /**
   * Digits of the largest points value in the list. Rows sharing a scale share this too, so the points column
   * has one fixed width and bar length stays exactly proportional to points (default 2).
   */
  digits?: number;
  className?: string;
}

const PENDING_BAR = 0.28;

/** Pill standings row (handover §3/§6): [place · bar · points]. Radius 99, 2px ink stroke, no card behind. */
export function StandingsBar({
  place,
  name,
  color,
  initials,
  points,
  subline,
  days,
  size = "big",
  state = "default",
  you,
  matchBig,
  scale,
  onPaper = false,
  index = 0,
  animate = true,
  digits = 2,
  className,
}: StandingsBarProps) {
  const big = size === "big";
  const pending = state === "pending" || points == null;
  const shown = useCountUp(points, animate ? 600 : 0, index * 60);
  // Guard against a zero/NaN leader (scale is 1 / leaderPoints): no points means the minimum bar.
  const rawFrac = (points ?? 0) * scale;
  const frac = pending ? PENDING_BAR : Number.isFinite(rawFrac) ? Math.max(0, Math.min(1, rawFrac)) : 0;
  // Bar length is proportional to points over (track - room for the points text); the points sit right after the
  // bar end, so the leader's bar + points reach the right edge of the column.
  const reserve = big ? "calc(var(--r2-pw) + var(--r2-bar-gap))" : "calc(var(--r2-pw) + 10px)";
  const minBar = big ? "var(--r2-bar-min)" : "30%";
  // Small row under big rows: the big rows' track is wider by (place col + 18) - (28 + 10) than this row's own.
  const track = !big && matchBig
    ? `(100% + 20px - var(--r2-place-col))`
    : "100%";
  const bigReserve = `(var(--r2-bar-points) * 0.47 * ${matchBig ?? 0} + var(--r2-bar-gap))`;
  const width = pending
    ? "max-content"
    : !big && matchBig
      ? `max(calc(${frac.toFixed(4)} * (${track} - ${bigReserve}) + ${reserve}), calc(${minBar} + ${reserve}))`
      : `max(calc(${frac.toFixed(4)} * (${track} - ${reserve}) + ${reserve}), calc(${minBar} + ${reserve}))`;
  // Phone: affine in points / leaderPoints. Big 120 + 156 * f, small 88 + 188 * f (pending stays at the minimum).
  const phoneFrac = frac.toFixed(4);
  const phoneWidth = pending
    ? "max-content"
    : big
      ? `calc(var(--r2-bar-min) + var(--r2-bar-span) * ${phoneFrac} + var(--r2-bar-gap) + var(--r2-pw))`
      : `calc(var(--r2-small-min) + var(--r2-small-span) * ${phoneFrac} + 10px + var(--r2-pw))`;
  const isYou = you ?? state === "you";
  const ink = "var(--r2-ink)";
  const textOnBar = pending || !big ? (onPaper ? ink : "var(--r2-text)") : ink;
  const nameColor = textOnBar;
  const subColor = pending ? (onPaper ? "var(--r2-ink-muted)" : "var(--r2-muted)") : ink;
  const placeColor = onPaper ? "rgba(18,18,18,0.4)" : "var(--r2-muted)";
  const pointsColor = onPaper ? ink : "var(--r2-text)";
  const initial = initials ?? name.slice(0, 1).toUpperCase();

  const barStyle: React.CSSProperties = pending
    ? {
        background: "transparent",
        border: `${big ? 1.5 : 1.5}px dashed ${onPaper ? ink : "var(--r2-muted)"}`,
      }
    : {
        // Small rows are 45% bars; fade the fill and stroke, not the text.
        background: big ? color : `color-mix(in srgb, ${color} 45%, transparent)`,
        border: big ? `2px solid ${ink}` : `2px solid color-mix(in srgb, ${ink} 45%, transparent)`,
      };

  return (
    <div
      className={className}
      data-state={state}
      style={{
        display: "flex",
        alignItems: "center",
        gap: big ? "var(--r2-row-gap)" : "var(--r2-small-gap)",
        height: big ? "var(--r2-bar-h)" : 32,
        width: "100%",
        ["--r2-pw" as string]: big ? `calc(var(--r2-bar-points) * 0.47 * ${digits})` : `${digits * 10}px`,
      }}
    >
      <span
        className="r2-display"
        style={{
          width: big ? "var(--r2-place-col)" : "var(--r2-small-place)",
          flex: "none",
          textAlign: big ? "left" : "right",
          fontSize: big ? "var(--r2-place-fs)" : "var(--r2-small-place-fs, 20px)",
          lineHeight: 1,
          color: placeColor,
        }}
      >
        {place}
      </span>
      <div style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", height: "100%" }}>
        <div
          className={animate && !pending ? "r2-bar-wrap r2-grow-w" : "r2-bar-wrap"}
          style={
            {
              "--r2-w-d": width,
              "--r2-w-p": phoneWidth,
              "--r2-i": index,
              // My own small row keeps its full name and chip (YOU never eats the name).
              minWidth: pending ? (big ? "var(--r2-pending-w)" : "30%") : isYou && !big ? "max-content" : 0,
              maxWidth: "100%",
              height: "100%",
              display: "flex",
              alignItems: "center",
              gap: big ? "var(--r2-bar-gap)" : 10,
            } as React.CSSProperties
          }
        >
          <div
            style={{
              ...barStyle,
              flex: 1,
              minWidth: 0,
              height: "100%",
              borderRadius: 99,
              display: "flex",
              alignItems: "center",
              gap: big ? "var(--r2-bar-inner-gap)" : 8,
              padding: big ? "var(--r2-bar-pad)" : "0 14px",
              overflow: "hidden",
            }}
          >
            {big ? (
              <PlayerCircle
                initials={initial}
                color={color}
                size="var(--r2-bar-avatar)"
              />
            ) : null}
            <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: big ? 2 : 1 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                <span
                  className={big ? "r2-display" : undefined}
                  style={{
                    fontSize: big ? "var(--r2-bar-name)" : 14,
                    fontFamily: big ? undefined : "var(--r2-font-body)",
                    fontWeight: big ? 400 : 600,
                    lineHeight: 1,
                    color: nameColor,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {name}
                </span>
                {isYou ? (
                  <Chip tone={pending ? "lime" : "ink"} display size="sm" style={{ height: big ? 18 : 14, fontSize: big ? 10 : 8, flex: "none" }}>
                    YOU
                  </Chip>
                ) : null}
              </div>
              {big ? (
                <span style={{ fontSize: "var(--r2-sub-fs)", fontWeight: 600, color: subColor, lineHeight: 1.2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }} className="r2-sub">
                  {subline ?? (pending ? (
                    <>
                      <span className="max-md:hidden">Nothing submitted yet</span>
                      <span className="md:hidden">Nothing yet</span>
                    </>
                  ) : (
                    ""
                  ))}
                </span>
              ) : null}
            </div>
            {big && days && !pending ? (
              <div className="r2-dots" style={{ gap: 5, alignItems: "center", flex: "none" }} aria-label="Days won this week">
                {days.slice(0, 7).map((won, i) => (
                  <span
                    key={i}
                    className={animate ? "r2-dot-pop" : undefined}
                    style={
                      {
                        "--r2-i": i,
                        width: 10,
                        height: 10,
                        borderRadius: 99,
                        background: won ? ink : "rgba(18,18,18,0.2)",
                      } as React.CSSProperties
                    }
                  />
                ))}
              </div>
            ) : null}
          </div>
          <span
            className="r2-display r2-num"
            style={{
              flex: "none",
              fontSize: big ? "var(--r2-bar-points)" : 20,
              lineHeight: 1,
              color: pointsColor,
              textAlign: "left",
              width: pending ? undefined : "var(--r2-pw)",
            }}
          >
            {pending ? "–" : shown}
          </span>
        </div>
      </div>
    </div>
  );
}
