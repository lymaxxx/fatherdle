"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { R2FeedDay } from "@/lib/analytics/r2/types";

const MORE = 14;
const FIRST = 7;

/** Leader dot: the leader's colour, split between everyone level when tied, dashed when nobody scored. */
function Dot({ day, size }: { day: R2FeedDay; size: number }) {
  const tied = day.tied && day.tied.length > 1 ? day.tied : null;
  const split = tied ? `conic-gradient(${tied.map((p, i) => `${p.color} ${(i / tied.length) * 100}% ${((i + 1) / tied.length) * 100}%`).join(", ")})` : null;
  return (
    <span
      // A ring in light mode keeps pale colours (lime, cream) visible on the cream surface.
      className={day.leader ? "r2-feed-dot" : undefined}
      title={tied ? `${tied.map((p) => p.name).join(" and ")} level` : day.leader ? `${day.leader.name} led` : "No leader"}
      style={{
        width: size,
        height: size,
        borderRadius: 99,
        flex: "none",
        background: split ?? (day.leader ? day.leader.color : "transparent"),
        border: day.leader ? "none" : "1.5px dashed var(--r2-muted)",
      }}
    />
  );
}

export const feedHref = (date: string, today: string) => (date === today ? "/test/feed" : `/test/feed?date=${date}`);

/** Desktop: sticky list of days (month headings, big day number, leader dot). */
export function DayRail({ days, selected, today }: { days: R2FeedDay[]; selected: string; today: string }) {
  const [shown, setShown] = useState(FIRST);
  // Keep the selected day visible when it is far back.
  const selIdx = days.findIndex((d) => d.date === selected);
  const visible = days.slice(0, Math.max(shown, selIdx + 1));
  const next = days[visible.length];
  const rows: React.ReactNode[] = [];
  let month = "";
  visible.forEach((d) => {
    if (d.month !== month) {
      month = d.month;
      rows.push(<MonthHeading key={`m-${d.date}`} label={d.month} />);
    }
    const active = d.date === selected;
    rows.push(
      <Link
        key={d.date}
        href={feedHref(d.date, today)}
        scroll={false}
        aria-current={active ? "date" : undefined}
        data-testid="r2-feed-day"
        style={{
          display: "flex",
          alignItems: "center",
          gap: 12,
          height: 52,
          padding: "0 14px 0 12px",
          borderRadius: 12,
          textDecoration: "none",
          color: "var(--r2-text)",
          background: active ? "var(--r2-surface2)" : "transparent",
          boxShadow: active ? "inset 3px 0 0 var(--r2-sky)" : undefined,
          transition: "background var(--r2-t-fast) var(--r2-ease-out)",
        }}
      >
        <span className="r2-display r2-num" style={{ width: 40, fontSize: 32, lineHeight: 1 }}>
          {d.day}
        </span>
        <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 1 }}>
          <span style={{ fontSize: 13, fontWeight: 700, lineHeight: 1.2 }}>{d.dow}</span>
          <span style={{ fontSize: 12, fontWeight: 500, color: "var(--r2-muted)", lineHeight: 1.2 }}>{d.count === 0 ? "no results" : `${d.count} ${d.count === 1 ? "result" : "results"}`}</span>
        </span>
        <Dot day={d} size={12} />
      </Link>
    );
  });
  return (
    <nav aria-label="Days" className="max-md:hidden" style={{ position: "sticky", top: "calc(var(--r2-header-h) + 16px)", alignSelf: "start", display: "flex", flexDirection: "column", gap: 4 }}>
      {rows}
      {next ? (
        <>
          {next.month !== month ? <MonthHeading label={next.month} /> : null}
          <button
            type="button"
            className="r2-hit"
            onClick={() => setShown(visible.length + MORE)}
            style={{ display: "inline-flex", alignItems: "center", gap: 2, alignSelf: "flex-start", padding: "6px 0", background: "none", border: 0, color: "var(--r2-muted)", fontFamily: "var(--r2-font-body)", fontSize: 13, fontWeight: 600, cursor: "pointer" }}
          >
            Earlier days <ChevronRight size={14} aria-hidden />
          </button>
        </>
      ) : null}
    </nav>
  );
}

function MonthHeading({ label }: { label: string }) {
  return (
    <div className="r2-display" style={{ fontSize: 12, letterSpacing: "0.08em", color: "var(--r2-muted)", padding: "10px 12px 4px" }}>
      {label}
    </div>
  );
}

/** Phone: horizontal strip of day tiles; the selected one is filled. */
export function DayStrip({ days, selected, today }: { days: R2FeedDay[]; selected: string; today: string }) {
  const ref = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    ref.current?.querySelector<HTMLElement>('[aria-current="date"]')?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [selected]);
  return (
    <nav aria-label="Days" className="md:hidden r2-hscroll" ref={ref} style={{ display: "flex", gap: 8, margin: "0 calc(var(--r2-margin) * -1)", padding: "0 var(--r2-margin)" }}>
      {days.map((d) => {
        const active = d.date === selected;
        return (
          <Link
            key={d.date}
            href={feedHref(d.date, today)}
            scroll={false}
            aria-current={active ? "date" : undefined}
            style={{
              flex: "none",
              width: 62,
              height: 74,
              borderRadius: 16,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 3,
              textDecoration: "none",
              background: active ? "var(--r2-sky)" : "var(--r2-surface)",
              color: active ? "var(--r2-ink)" : "var(--r2-text)",
            }}
          >
            <span style={{ fontSize: 10, fontWeight: 800, letterSpacing: "0.04em", color: active ? "var(--r2-ink-muted)" : "var(--r2-muted)" }}>{d.today ? "TODAY" : d.dow}</span>
            <span className="r2-display r2-num" style={{ fontSize: 28, lineHeight: 1 }}>
              {d.day}
            </span>
            <Dot day={d} size={9} />
          </Link>
        );
      })}
    </nav>
  );
}
