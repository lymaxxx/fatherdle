"use client";

import React from "react";
import { Card } from "@/r2/ui/Card";
import { GameIcon } from "@/r2/ui/GameIcon";
import { Sticker } from "@/r2/ui/Sticker";
import { Chip } from "@/r2/ui/Chip";
import { PlayerCircle } from "@/r2/ui/PlayerCircle";
import { nameList } from "@/lib/analytics/r2/common";
import type { R2StatsBlock } from "@/lib/analytics/r2/stats-types";
import { Dot, Heading, StatCard, ColourPill, pc } from "./common";

export type B<K extends R2StatsBlock["id"]> = Extract<R2StatsBlock, { id: K }>;
type P<K extends R2StatsBlock["id"]> = { block: B<K>; index: number };

export function DayLeader({ block, index }: P<"day-leader">) {
  const d = block.data;
  const names = d.leaders.map((l) => l.name.toUpperCase());
  // two names at most; a bigger tie is a count
  const label = names.length > 2 ? `${names.length} PLAYERS` : names.join(" & ");
  const letters = Math.max(4, label.length);
  const first = d.leaders[0];
  return (
    <Card
      color={block.color ?? "var(--r2-lime)"}
      oversized="br"
      padding="var(--r2-st-pad)"
      className="r2-fade-up r2-st-hero"
      style={{ ["--r2-i" as string]: index, display: "flex", flexDirection: "column", gap: 20, minWidth: 0 } as React.CSSProperties}
    >
      <Heading title={block.title} onColour small />
      <div style={{ display: "flex", alignItems: "center", gap: 20, minWidth: 0 }}>
        <div style={{ display: "flex", flex: "none" }}>
          {d.leaders.slice(0, 3).map((l, i) => (
            <span key={l.id} style={{ marginLeft: i ? -28 : 0 }}>
              <PlayerCircle initials={l.initials} color={pc(l)} size="var(--r2-lead-circle, 120px)" stroke ringGap="transparent" style={{ borderWidth: 3 }} />
            </span>
          ))}
        </div>
        <div style={{ minWidth: 0, flex: 1, containerType: "inline-size" }}>
          <div
            className="r2-display"
            style={{ fontSize: `min(150px, calc(100cqw / ${(letters * 0.5).toFixed(2)}))`, lineHeight: 0.95, whiteSpace: "nowrap", textTransform: "uppercase" }}
          >
            {label}
          </div>
          <div style={{ fontSize: "var(--r2-fs-body)", fontWeight: 700, marginTop: 6 }}>
            {d.leaders.length > 1 ? `${d.verdict}, level on points` : `${d.verdict}${d.gap != null && d.runnerUp ? ` · ${d.runnerUp.name} is ${d.gap} behind` : ""}`}
          </div>
        </div>
      </div>
      <div style={{ display: "flex", gap: 36, marginTop: "auto", flexWrap: "wrap" }}>
        <Stat n={String(d.points)} label={`point${d.points === 1 ? "" : "s"} ${d.final ? "that day" : "today"}`} />
        {first && d.gamesWon > 0 ? <Stat n={String(d.gamesWon)} label={`game${d.gamesWon === 1 ? "" : "s"} won`} /> : null}
        <Stat n={`${d.counted}/${d.total}`} label="games counted" />
      </div>
    </Card>
  );
}

function Stat({ n, label }: { n: string; label: string }) {
  return (
    <div>
      <div className="r2-display r2-num" style={{ fontSize: "var(--r2-st-num)", lineHeight: 1 }}>
        {n}
      </div>
      <div style={{ fontSize: 13, fontWeight: 700, marginTop: 4 }}>{label}</div>
    </div>
  );
}

export function StillToPlay({ block, index }: P<"still-to-play">) {
  const d = block.data;
  return (
    <StatCard block={block} index={index}>
      {d.waiting.length ? (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
          {d.waiting.map((w) => (
            <span key={w.player.id} style={{ display: "inline-flex", alignItems: "center", gap: 10, padding: "6px 16px 6px 6px", borderRadius: 99, background: "var(--r2-surface2)" }}>
              <Dot p={w.player} size={34} />
              <span style={{ fontWeight: 700, fontSize: 15 }}>{w.player.name}</span>
              <span style={{ fontSize: 12, fontWeight: 600, color: "var(--r2-muted)" }}>{w.text}</span>
            </span>
          ))}
        </div>
      ) : null}
      {d.open.length ? (
        <div>
          <div className="r2-display" style={{ fontSize: 13, letterSpacing: "0.06em", color: "var(--r2-muted)", marginBottom: 10 }}>
            OPEN GAMES
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {d.open.map((g) => (
              <span key={g.slug} style={{ display: "inline-flex", gap: 6, alignItems: "baseline", padding: "8px 12px", borderRadius: 99, border: "1.5px dashed var(--r2-line)", fontSize: 13, fontWeight: 700, whiteSpace: "nowrap" }}>
                {g.name}
                <span style={{ color: "var(--r2-muted)", fontWeight: 600, fontSize: 12 }}>
                  {g.have}/{g.need}
                </span>
              </span>
            ))}
            {d.moreOpen > 0 ? <span style={{ alignSelf: "center", fontSize: 12, fontWeight: 600, color: "var(--r2-muted)" }}>+{d.moreOpen} more</span> : null}
          </div>
        </div>
      ) : null}
    </StatCard>
  );
}

/** Two results side by side: stacked (circle over score) or inline (circle, score, "=", circle, score). */
export function Duel({ data, stacked }: { data: B<"photo-finish">["data"]; stacked?: boolean }) {
  const { first, second, tied } = data;
  const side = (r: typeof first, place: string) => (
    <div style={{ display: "flex", flexDirection: stacked ? "column" : "row", alignItems: stacked ? "flex-start" : "center", gap: stacked ? 6 : 10 }}>
      <Dot p={r.player} size={stacked ? 58 : 38} ring="none" />
      <div>
        <div className="r2-display r2-num" style={{ fontSize: stacked ? 56 : 44, lineHeight: 1, whiteSpace: "nowrap" }}>
          {r.result}
        </div>
        {stacked ? <div style={{ fontSize: 13, fontWeight: 800, marginTop: 4 }}>{place}</div> : null}
      </div>
    </div>
  );
  return (
    <div style={{ display: "flex", alignItems: stacked ? "flex-end" : "center", gap: stacked ? 18 : 12, flexWrap: "wrap" }}>
      {side(first, tied ? "=1" : "1st")}
      <span className="r2-display" style={{ fontSize: 28, paddingBottom: stacked ? 38 : 0 }}>
        {tied ? "=" : stacked ? "VS" : "›"}
      </span>
      {side(second, tied ? "=1" : "2nd")}
    </div>
  );
}

export function Closest({ block, index }: { block: B<"photo-finish"> | B<"closest-game">; index: number }) {
  const d = block.data;
  return (
    <StatCard block={block as R2StatsBlock} index={index}>
      <div className="max-md:hidden">
        <Duel data={d} stacked />
      </div>
      <div className="md:hidden">
        <Duel data={d} />
      </div>
      {d.tied ? null : (
        <div style={{ fontSize: 13, fontWeight: 700, marginTop: "auto" }}>
          {d.gapText}, {d.game.name}
        </div>
      )}
    </StatCard>
  );
}

export function BestResult({ block, index }: P<"best-result">) {
  const d = block.data;
  return (
    <StatCard block={block} index={index} style={{ overflow: "visible" }}>
      {d.record === "alltime" ? (
        <Sticker size={96} shape="burst" color="var(--r2-pink)" stroke="var(--r2-bg)" strokeWidth={5} rotate={8} corner="tr" overhang={26}>
          <span className="r2-display" style={{ fontSize: 20, lineHeight: 0.92, display: "block" }}>
            NEW
            <br />
            BEST
          </span>
        </Sticker>
      ) : null}
      <div style={{ display: "flex", alignItems: "flex-end", gap: 12, flexWrap: "wrap" }}>
        <span className="r2-display r2-num" style={{ fontSize: "var(--r2-st-score)", lineHeight: 0.85 }}>
          {d.score}
        </span>
        <span style={{ display: "flex", alignItems: "center", gap: 8, paddingBottom: 6 }}>
          <GameIcon slug={d.game.slug} size={36} />
          <span style={{ fontSize: 14, fontWeight: 700, color: "var(--r2-ink-muted)" }}>{d.of}</span>
        </span>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: "auto" }}>
        <Dot p={d.player} size={28} />
        <span style={{ fontWeight: 800, fontSize: 14 }}>{d.player.name}</span>
        {d.record === "personal" ? <Chip tone="ink">PERSONAL BEST</Chip> : null}
      </div>
    </StatCard>
  );
}

export function CleanSweeps({ block, index }: P<"clean-sweeps">) {
  return (
    <StatCard block={block} index={index}>
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        {block.data.items.map((it, i) => (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <GameIcon slug={it.game.slug} size={44} />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 800, fontSize: 16 }}>{it.game.name}</div>
              <div style={{ fontSize: 13, fontWeight: 600, color: "var(--r2-muted)" }}>
                {it.player.name} · {it.text}
              </div>
            </div>
          </div>
        ))}
      </div>
    </StatCard>
  );
}

export { ColourPill, nameList };
