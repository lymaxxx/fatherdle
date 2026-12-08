"use client";

import React from "react";
import { HBar } from "@/r2/ui/HBar";
import { peopleList } from "@/lib/analytics/r2/common";
import { Dot, StatCard, ColourPill, pc, mutedOn } from "./common";
import type { B } from "./today";

export function Race({ block, index }: { block: B<"race">; index: number }) {
  const d = block.data;
  const nDays = d.days.length;
  const places = Math.max(...d.rows.flatMap((r) => r.places.filter((p): p is number => p != null)), 2);
  const rowH = Math.min(46, Math.round(300 / places));
  const H = rowH * (places - 1);
  const leaders = new Set(d.leaderIds);
  const colored = d.rows.slice(0, 5);
  const xs = (i: number) => (nDays === 1 ? 50 : (i / (nDays - 1)) * 100);
  const y = (p: number) => (p - 1) * rowH;
  const LEFT = 30;
  const RIGHT = 56;
  return (
    <StatCard block={block} index={index} oversized="tl" style={{ minHeight: 0 }}>
      <div style={{ position: "relative", height: H + 40, marginTop: 4 }}>
        {Array.from({ length: places }).map((_, i) => (
          <span key={i} className="r2-display" style={{ position: "absolute", left: 0, top: i * rowH - 8, fontSize: 14, color: "var(--r2-ink-muted)", lineHeight: 1 }}>
            {i + 1}
          </span>
        ))}
        <div style={{ position: "absolute", left: LEFT, right: RIGHT, top: 0, height: H }}>
          <svg viewBox={`0 0 100 ${H}`} preserveAspectRatio="none" width="100%" height={H} style={{ position: "absolute", inset: 0, overflow: "visible" }} aria-hidden>
            {[...d.rows].reverse().map((r) => {
              const lead = leaders.has(r.player.id);
              const pts = r.places.map((p, i) => (p == null ? null : `${xs(i)},${y(p)}`)).filter(Boolean);
              if (pts.length < 2) return null;
              return (
                <polyline
                  key={r.player.id}
                  points={pts.join(" ")}
                  fill="none"
                  stroke="var(--r2-ink)"
                  strokeOpacity={lead ? 1 : colored.includes(r) ? 0.55 : 0.2}
                  strokeWidth={lead ? 5 : 1.5}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
              );
            })}
          </svg>
          {d.rows.map((r) =>
            r.places.map((p, i) =>
              p == null ? null : (
                <span
                  key={`${r.player.id}${i}`}
                  className="r2-dot-pop"
                  style={{ ["--r2-i" as string]: i, position: "absolute", left: `${xs(i)}%`, top: y(p), width: 11, height: 11, marginLeft: -5.5, marginTop: -5.5, borderRadius: 99, background: "var(--r2-ink)", opacity: leaders.has(r.player.id) || colored.includes(r) ? 1 : 0.25 } as React.CSSProperties}
                />
              )
            )
          )}
          {d.rows.map((r) => {
            const last = r.places[nDays - 1];
            if (last == null || !colored.includes(r)) return null;
            return (
              <span key={r.player.id} style={{ position: "absolute", left: "100%", top: y(last), marginLeft: 10, marginTop: -18 }}>
                <Dot p={r.player} size={36} />
              </span>
            );
          })}
        </div>
        <div style={{ position: "absolute", left: LEFT, right: RIGHT, top: H + 20, height: 16 }}>
          {d.days.map((day, i) => (
            <span key={day.date} className="r2-display" style={{ position: "absolute", left: `${xs(i)}%`, transform: "translateX(-50%)", fontSize: 12, letterSpacing: "0.05em", lineHeight: 1 }}>
              {day.dow}
            </span>
          ))}
        </div>
      </div>
    </StatCard>
  );
}

export function GapToTop({ block, index }: { block: B<"gap-to-top">; index: number }) {
  return (
    <StatCard block={block} index={index}>
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {block.data.chasers.map((c) => (
          <span key={c.player.id} style={{ alignSelf: "flex-start", display: "inline-flex", alignItems: "center", gap: 12, padding: "8px 24px 8px 8px", borderRadius: 99, background: "var(--r2-surface2)", maxWidth: "100%" }}>
            <Dot p={c.player} size={40} />
            <span style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 800, fontSize: 15, lineHeight: 1.2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.player.name}</div>
              <div style={{ fontWeight: 600, fontSize: 13, color: "var(--r2-muted)", lineHeight: 1.2 }}>{c.text}</div>
            </span>
          </span>
        ))}
      </div>
    </StatCard>
  );
}

export function LeadChanges({ block, index }: { block: B<"lead-changes">; index: number }) {
  const d = block.data;
  return (
    <StatCard block={block} index={index} hideHeading gap={0}>
      <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
        <span className="r2-display r2-num" style={{ fontSize: "calc(var(--r2-st-score) * 1.1)", lineHeight: 0.85, flex: "none" }}>
          {d.count}
        </span>
        <div style={{ minWidth: 0 }}>
          <h2 className="r2-display" style={{ margin: 0, fontSize: "var(--r2-fs-h2)", lineHeight: 1, textTransform: "uppercase" }}>
            {block.title}
          </h2>
          <p style={{ margin: "12px 0 14px", fontSize: "var(--r2-fs-body)", fontWeight: 600, lineHeight: 1.35 }}>{block.sentence}</p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {d.changes.map((c) => (
              <span key={c.date} style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "3px 12px 3px 3px", borderRadius: 99, background: "rgba(18,18,18,0.12)", fontWeight: 800, fontSize: 13 }}>
                <Dot p={c.player} size={26} />
                {c.dow}
              </span>
            ))}
          </div>
        </div>
      </div>
    </StatCard>
  );
}

export function BestDay({ block, index }: { block: B<"best-day">; index: number }) {
  const d = block.data;
  const names = peopleList(d.winners.map((w) => w.name));
  return (
    <StatCard block={block} index={index} hideSentence>
      <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
        <div style={{ display: "flex", flex: "none" }}>
          {d.winners.slice(0, 3).map((w, i) => (
            <span key={w.id} style={{ marginLeft: i ? -16 : 0 }}>
              <Dot p={w} size={64} />
            </span>
          ))}
        </div>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 800, fontSize: "var(--r2-fs-sentence)", lineHeight: 1.15 }}>
            {names}, {d.dayName}
          </div>
          <div style={{ fontWeight: 600, fontSize: 15, color: "var(--r2-muted)", marginTop: 2 }}>
            {d.winners.length > 1 ? "each won" : "won"} {d.wins} of {d.counted} games
          </div>
        </div>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {d.games.map((g) => (
          <ColourPill key={g.slug} color={g.color}>
            {g.name}
          </ColourPill>
        ))}
      </div>
    </StatCard>
  );
}

export function OnARun({ block, index }: { block: B<"on-a-run">; index: number }) {
  const runs = block.data.runs;
  const max = Math.max(...runs.map((r) => r.days));
  return (
    <StatCard block={block} index={index}>
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {runs.map((r, i) => (
          <div key={`${r.player.id}${i}`} style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
            <Dot p={r.player} size={36} />
            <span
              className="r2-grow-x r2-st-ring"
              style={{ ["--r2-i" as string]: i, flex: "none", width: `${88 + (r.days / max) * 80}px`, height: 36, borderRadius: 99, background: pc(r.player), color: "var(--r2-ink)", display: "inline-flex", alignItems: "center", justifyContent: "center" } as React.CSSProperties}
            >
              <span className="r2-display" style={{ fontSize: 16, letterSpacing: "0.04em" }}>
                {r.days} DAYS
              </span>
            </span>
            <span style={{ fontSize: 13, fontWeight: 600, color: "var(--r2-muted)", minWidth: 0 }}>{r.text}</span>
          </div>
        ))}
      </div>
    </StatCard>
  );
}

export function MostPlayed({ block, index }: { block: B<"most-played">; index: number }) {
  const games = block.data.games;
  const max = games[0]?.count ?? 1;
  return (
    <StatCard block={block} index={index}>
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        {games.map((g, i) => (
          <HBar key={g.slug} label={g.name} labelWidth={96} value={g.count} max={max} valueLabel={g.count} color={g.color} height={12} index={i} className="r2-st-hbar" trackMaxWidth={240} />
        ))}
      </div>
    </StatCard>
  );
}

export function GameFocus({ block, index }: { block: B<"game-focus">; index: number }) {
  const rows = block.data.rows;
  const max = rows[0]?.wins ?? 1;
  return (
    <StatCard block={block} index={index}>
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {rows.map((r, i) => (
          <HBar key={r.player.id} label={r.player.name} labelWidth={96} value={r.wins} max={max} valueLabel={`${r.wins}`} color={pc(r.player)} height={14} index={i} trackMaxWidth={240} />
        ))}
      </div>
    </StatCard>
  );
}

/** Big-numeral band: a large number, a big sentence, a small line. No box. */
export function NumeralBand({ numeral, headline, sub, color, index, prefix }: { numeral: string; headline: string; sub: string; color: string; index: number; prefix?: string }) {
  return (
    <div className="r2-st-band r2-fade-up" style={{ ["--r2-i" as string]: index } as React.CSSProperties}>
      <span className="r2-display r2-num r2-st-band-n" style={{ color }}>
        {prefix ? <span style={{ fontSize: "0.55em", verticalAlign: "0.28em", marginRight: 4 }}>{prefix}</span> : null}
        {numeral}
      </span>
      <div style={{ minWidth: 0 }}>
        <p className="r2-st-band-h">{headline}</p>
        <p className="r2-st-band-s">{sub}</p>
      </div>
    </div>
  );
}

export function MvpBand({ block, index }: { block: B<"mvp-game">; index: number }) {
  return <NumeralBand numeral={String(block.data.points)} headline={block.sentence} sub={block.title} color={block.color ?? "var(--r2-orange)"} index={index} />;
}

export { mutedOn };
