"use client";

import React from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { CountNum } from "@/r2/ui/CountNum";
import { Chip } from "@/r2/ui/Chip";
import { SectionHeading } from "@/r2/ui/SectionHeading";
import { PlaceColumns } from "@/r2/ui/PlaceColumns";
import { EmptyState } from "@/r2/ui/EmptyState";
import { playerColorOf } from "@/r2/tokens";
import { peopleList, ordinalLower } from "@/lib/analytics/r2/common";
import type { R2MyRecord, R2PreviousLeague } from "@/lib/analytics/r2/types";

const colourOf = (p: { color: string; name: string }) => playerColorOf({ color: p.color, slug: p.name.toLowerCase() });

export function LeagueCard({ w }: { w: R2PreviousLeague }) {
  const tied = w.winners.length > 1;
  const names = peopleList(w.winners.map((p) => p.name));
  const youText = w.myPlace == null ? null : w.myPlace === 1 ? "you won" : `you: ${ordinalLower(w.myPlace)}`;
  return (
    <Link
      href={`/test/league/${w.id}`}
      className="r2-tile"
      style={{
        display: "flex",
        alignItems: "center",
        gap: 12,
        padding: "14px 16px",
        borderRadius: 20,
        background: w.winners[0] ? colourOf(w.winners[0]) : "var(--r2-surface2)",
        color: "var(--r2-ink)",
        textDecoration: "none",
        minHeight: 80,
        minWidth: 0,
        overflow: "hidden",
      }}
    >
      <div style={{ flex: "none", minWidth: 76 }}>
        <div className="r2-display" style={{ fontSize: 32, lineHeight: 1 }}>
          WK {w.number}
        </div>
        <div style={{ fontSize: 12, fontWeight: 600, color: "var(--r2-ink-muted)", marginTop: 3 }}>{w.label}</div>
      </div>
      <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 6 }}>
        <div style={{ fontSize: 15, lineHeight: 1.2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }} title={`${names} ${tied ? "tied on" : "won with"} ${w.points}`}>
          <b style={{ fontWeight: 700, fontSize: 17 }}>{names}</b> <span style={{ fontWeight: 500 }}>{tied ? "tied on" : "won with"} {w.points}</span>
        </div>
        {w.runnersUp.length > 0 ? (
          <div style={{ display: "flex", gap: 6, flexWrap: "nowrap", minWidth: 0, overflow: "hidden" }}>
            {w.runnersUp.map((r) => (
              <Chip key={r.player.id} tone="on-colour" style={{ height: 22, fontSize: 12, minWidth: 0, flex: "0 1 auto", overflow: "hidden" }}>
                <span className="r2-display" style={{ fontSize: 12, flex: "none" }}>{r.rank}</span>{" "}
                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.player.name}</span>
              </Chip>
            ))}
          </div>
        ) : null}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 6, flex: "none", fontWeight: 700 }}>
        <span className="r2-prev-you">{youText}</span>
        <ChevronRight size={18} aria-hidden />
      </div>
    </Link>
  );
}

export function YourRecord({ record }: { record: R2MyRecord }) {
  const stat = (n: string | number, label: string) => (
    <div>
      <div className="r2-display r2-num" style={{ fontSize: 56, lineHeight: 1 }}>
        {typeof n === "number" ? <CountNum value={n} /> : n}
      </div>
      <div style={{ fontSize: 12, fontWeight: 500, color: "var(--r2-muted)", marginTop: 2 }}>{label}</div>
    </div>
  );
  return (
    <div style={{ background: "var(--r2-surface)", borderRadius: "var(--r2-card-r)", padding: "var(--r2-card-pad)", display: "flex", flexDirection: "column", gap: 14 }} data-testid="r2-your-record">
      <span className="r2-display" style={{ fontSize: 12, letterSpacing: "0.08em", color: "var(--r2-muted)" }}>
        YOUR RECORD
      </span>
      <div style={{ display: "flex", gap: 24 }}>
        {stat(record.wins, record.wins === 1 ? "win" : "wins")}
        {stat(record.podiums, record.podiums === 1 ? "podium" : "podiums")}
        {stat(record.avgFinish.toFixed(1), "avg finish")}
      </div>
      <PlaceColumns columns={record.finishes.map((f) => ({ label: `WK ${f.number}`, place: f.place, live: f.live }))} />
    </div>
  );
}

export function PreviousLeagues({
  weeks,
  sentence,
  record,
  limit,
  full = false,
}: {
  weeks: R2PreviousLeague[];
  sentence: string;
  record: R2MyRecord | null;
  limit?: number;
  /** The Previous leagues tab: full list, no heading chrome beyond the title. */
  full?: boolean;
}) {
  const list = limit ? weeks.slice(0, limit) : weeks;
  const cards = (
    <div style={{ display: "flex", flexDirection: "column", gap: 14, marginTop: 16 }}>
      {list.length === 0 ? (
        <EmptyState title="No finished weeks yet" body="The first league ends on Sunday. Its winner shows up here." />
      ) : (
        list.map((w, i) => (
          <div key={w.id} className={!full && i >= 3 ? "max-md:hidden r2-fade-up" : "r2-fade-up"} style={{ ["--r2-i" as string]: i } as React.CSSProperties}>
            <LeagueCard w={w} />
          </div>
        ))
      )}
      {record && !full ? <YourRecord record={record} /> : null}
    </div>
  );
  if (!full) {
    return (
      <section data-testid="r2-previous-leagues">
        <SectionHeading sentence={sentence || undefined}>Previous leagues</SectionHeading>
        {cards}
      </section>
    );
  }
  // The tab: the list on the left, my record next to it on wide screens (stacked on phone).
  return (
    <section data-testid="r2-previous-leagues" className="r2-prev-full">
      <div style={{ minWidth: 0 }}>
        <SectionHeading sentence={sentence || undefined}>Previous leagues</SectionHeading>
        {cards}
      </div>
      {record ? (
        <div className="r2-prev-record">
          <YourRecord record={record} />
        </div>
      ) : null}
    </section>
  );
}
