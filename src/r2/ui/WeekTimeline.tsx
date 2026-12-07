import React from "react";
import { PlayerCircle } from "./PlayerCircle";
import { playerColorOf } from "@/r2/tokens";

export interface WeekTimelineDay {
  /** MON ... SUN */
  dow: string;
  state: "past" | "today" | "future";
  /** Day winner(s): two or more for a tied day, none when nobody scored. */
  winners: { initials: string; color: string; slug?: string }[];
}

export interface WeekTimelineProps {
  days: WeekTimelineDay[];
  /** Today's pill text (desktop), e.g. "5 of 9 counted · you're 2nd today". */
  todayText: string;
  /** Phone text, e.g. "5/9 · you 2nd". */
  todayShort?: string;
  className?: string;
}

const dayLabel = (dow: string, phone: boolean) => (phone ? dow[0] : dow);

/**
 * The week at a glance (handover §9). Past days: a circle holding the winner's initial in their colour
 * (a split circle when tied); today: a lime pill with the weekday and a summary; future: an empty outlined circle.
 * One markup, two sizes through CSS (`--r2-tl-d`: 44 desktop / 30 phone).
 */
export function WeekTimeline({ days, todayText, todayShort, className }: WeekTimelineProps) {
  return (
    <div className={className} style={{ display: "flex", alignItems: "flex-start", gap: "var(--r2-tl-gap)" }} role="list" aria-label="The week so far">
      {days.map((d, i) => (
        <div key={i} role="listitem" style={{ display: "flex", flexDirection: "column", alignItems: d.state === "today" ? "stretch" : "center", gap: 6, flex: "none" }}>
          {d.state === "today" ? (
            <div
              style={{
                height: "var(--r2-tl-d)",
                borderRadius: 99,
                background: "var(--r2-lime)",
                color: "var(--r2-ink)",
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: "0 var(--r2-tl-pad)",
                whiteSpace: "nowrap",
              }}
            >
              <span className="r2-display" style={{ fontSize: "var(--r2-tl-fs-day)", lineHeight: 1 }}>
                {d.dow}
              </span>
              <span style={{ fontSize: "var(--r2-tl-fs-text)", fontWeight: 600 }}>
                <span className="max-md:hidden">{todayText}</span>
                <span className="md:hidden">{todayShort ?? todayText}</span>
              </span>
            </div>
          ) : d.state === "past" && d.winners.length > 0 ? (
            <Winner winners={d.winners} />
          ) : (
            <span
              aria-hidden
              style={{
                width: "var(--r2-tl-d)",
                height: "var(--r2-tl-d)",
                borderRadius: 99,
                border: `1.5px ${d.state === "past" ? "dashed" : "solid"} var(--r2-line)`,
                flex: "none",
              }}
            />
          )}
          <span
            aria-hidden={d.state === "today"}
            className="r2-display"
            style={{ visibility: d.state === "today" ? "hidden" : "visible", fontSize: 11, letterSpacing: "0.06em", color: d.state === "today" ? "var(--r2-text)" : "var(--r2-muted)", textAlign: d.state === "today" ? "left" : "center", paddingLeft: d.state === "today" ? 4 : 0, lineHeight: 1 }}
          >
            <span className="max-md:hidden">{dayLabel(d.dow, false)}</span>
            <span className="md:hidden">{dayLabel(d.dow, true)}</span>
          </span>
        </div>
      ))}
    </div>
  );
}

function Winner({ winners }: { winners: WeekTimelineDay["winners"] }) {
  if (winners.length === 1) {
    const w = winners[0];
    return <PlayerCircle initials={w.initials} color={playerColorOf({ slug: w.slug, color: w.color })} size="var(--r2-tl-d)" title="Day winner" />;
  }
  // Tied day: circle split between the tied players' colours.
  const colours = winners.slice(0, 3).map((w) => playerColorOf({ slug: w.slug, color: w.color }));
  const step = 100 / colours.length;
  const stops = colours.map((c, i) => `${c} ${i * step}% ${(i + 1) * step}%`).join(", ");
  return (
    <span
      title={`Tied: ${winners.map((w) => w.initials).join(" & ")}`}
      style={{
        width: "var(--r2-tl-d)",
        height: "var(--r2-tl-d)",
        borderRadius: 99,
        flex: "none",
        background: `conic-gradient(from 0deg, ${stops})`,
        border: "2px solid var(--r2-ink)",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: "var(--r2-font-body)",
        fontWeight: 800,
        fontSize: "calc(var(--r2-tl-d) * 0.3)",
        color: "var(--r2-ink)",
        letterSpacing: "-0.04em",
      }}
    >
      {winners
        .slice(0, 2)
        .map((w) => w.initials)
        .join("")}
    </span>
  );
}
