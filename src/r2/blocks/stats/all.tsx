"use client";

import React from "react";
import { GameIcon } from "@/r2/ui/GameIcon";
import { Dot, Heading, StatCard, ColourPill, pc, useRows } from "./common";
import type { B } from "./today";

export function TrophyCabinet({ block, index }: { block: B<"trophy-cabinet">; index: number }) {
  const d = block.data;
  const max = d.rows[0]?.wins ?? 1;
  return (
    <StatCard block={block} index={index} oversized="tr">
      <div style={{ display: "flex", alignItems: "flex-end", gap: "clamp(6px, 1.4vw, 16px)", minWidth: 0, marginTop: "auto" }}>
        {d.rows.map((r, i) => {
          const h = Math.max(26, Math.round((r.wins / max) * 130));
          return (
            <div key={r.player.id} style={{ flex: "1 1 0", minWidth: 0, maxWidth: 140, display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
              <span className="r2-display r2-num" style={{ fontSize: "var(--r2-st-num)", lineHeight: 1 }}>
                {r.wins}
              </span>
              <span
                className="r2-grow-y"
                style={{ ["--r2-i" as string]: i, width: "100%", height: h, borderRadius: 14, background: pc(r.player), boxShadow: "inset 0 0 0 2px var(--r2-ink)" } as React.CSSProperties}
              />
              <Dot p={r.player} size="clamp(30px, 3vw, 40px)" />
              <span style={{ fontSize: 11, fontWeight: 800, height: 12, color: "var(--r2-ink)" }}>{r.holder ? "HOLDER" : ""}</span>
            </div>
          );
        })}
      </div>
    </StatCard>
  );
}

export function LongestReign({ block, index }: { block: B<"longest-reign">; index: number }) {
  const d = block.data;
  return (
    <StatCard block={block} index={index}>
      <span
        className="r2-st-ring r2-grow-x"
        style={{ maxWidth: 480, display: "flex", alignItems: "center", justifyContent: "center", height: 48, borderRadius: 99, background: pc(d.player), color: "var(--r2-ink)", boxShadow: "inset 0 0 0 2px var(--r2-ink)" }}
      >
        <span className="r2-display" style={{ fontSize: 20, letterSpacing: "0.04em", textTransform: "uppercase" }}>
          {d.n} {d.kind === "weeks" ? "WEEKS" : "DAYS"} · {d.span}
        </span>
      </span>
      {d.current ? (
        <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: "var(--r2-muted)", lineHeight: 1.4 }}>
          Then the current run: {d.current.player.name} has won {d.current.n} of the last {d.current.of}.
        </p>
      ) : null}
    </StatCard>
  );
}

export function RecordsWall({ block, index }: { block: B<"records-wall">; index: number }) {
  const d = block.data;
  return (
    <section className="r2-fade-up" style={{ ["--r2-i" as string]: index, display: "flex", flexDirection: "column", gap: 20, minWidth: 0 } as React.CSSProperties}>
      <div>
        <h2 className="r2-display" style={{ margin: 0, fontSize: "var(--r2-fs-h2)", lineHeight: 1, textTransform: "uppercase" }}>
          {block.title}
        </h2>
        <p style={{ margin: "12px 0 0", fontSize: "var(--r2-fs-body)", fontWeight: 600, color: "var(--r2-muted)" }}>{block.sentence}</p>
      </div>
      <div className="r2-st-records">
        {d.items.map((it) => (
          <div key={it.game.slug} style={{ background: it.game.color, color: "var(--r2-ink)", borderRadius: 20, padding: "16px 18px", display: "flex", flexDirection: "column", gap: 6, minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 800, fontSize: 14 }}>
              <GameIcon slug={it.game.slug} size={26} />
              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{it.game.name}</span>
            </div>
            <div className="r2-display r2-num" style={{ fontSize: "var(--r2-st-rec)", lineHeight: 1, whiteSpace: "nowrap" }}>
              {it.value}
            </div>
            <div style={{ fontSize: 12, fontWeight: 700, color: "var(--r2-ink-muted)" }}>
              {it.holder.name} · {it.dateLabel}
              {it.tied > 0 ? ` · +${it.tied} tied` : ""}
            </div>
          </div>
        ))}
        {d.more > 0 ? <span style={{ alignSelf: "center", fontSize: 13, fontWeight: 700, color: "var(--r2-muted)" }}>+{d.more} more games</span> : null}
      </div>
    </section>
  );
}

export function Personas({ block, index }: { block: B<"personas">; index: number }) {
  return (
    <StatCard block={block} index={index}>
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        {block.data.items.map((it) => (
          <div key={it.player.id} style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
            <Dot p={it.player} size={32} />
            <div style={{ minWidth: 0 }}>
              <ColourPill color={pc(it.player)}>{it.persona}</ColourPill>
              <div style={{ fontSize: 12, fontWeight: 600, color: "var(--r2-muted)", marginTop: 4 }}>
                {it.player.name} · {it.why}
              </div>
            </div>
          </div>
        ))}
      </div>
    </StatCard>
  );
}

export function Attendance({ block, index }: { block: B<"attendance">; index: number }) {
  const d = block.data;
  const { shown, toggle } = useRows(d.rows, 6);
  return (
    <StatCard block={block} index={index}>
      <div style={{ display: "flex", flexDirection: "column", gap: 12, maxWidth: 760 }}>
        {shown.map((r, i) => (
          <div key={r.player.id} style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
            <Dot p={r.player} size={30} />
            <span style={{ width: 70, flex: "none", fontWeight: 700, fontSize: 14, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.player.name}</span>
            <span style={{ flex: 1, minWidth: 0, height: 16, borderRadius: 99, background: "var(--r2-surface2)", overflow: "hidden", display: "block" }}>
              <span className="r2-grow-x r2-st-ring" style={{ ["--r2-i" as string]: i, display: "block", height: "100%", width: `${(r.days / d.totalDays) * 100}%`, borderRadius: 99, background: pc(r.player) } as React.CSSProperties} />
            </span>
            <span className="r2-display r2-num" style={{ flex: "none", width: 34, textAlign: "right", fontSize: 20 }}>
              {r.days}
            </span>
            <span className="max-md:hidden" style={{ flex: "none", width: 96, fontSize: 12, fontWeight: 600, color: "var(--r2-muted)" }}>
              {r.longest} in a row
            </span>
          </div>
        ))}
      </div>
      {toggle}
    </StatCard>
  );
}

export { Heading };
