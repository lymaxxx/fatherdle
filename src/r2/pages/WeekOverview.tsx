"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Share, Star } from "lucide-react";
import { PageHeader } from "@/r2/ui/PageHeader";
import { SectionHeading } from "@/r2/ui/SectionHeading";
import { PointsSticker } from "@/r2/ui/Sticker";
import { PlaceStrip } from "@/r2/ui/PlaceStrip";
import { PlayerCircle } from "@/r2/ui/PlayerCircle";
import { GameIcon } from "@/r2/ui/GameIcon";
import { Skeleton, StandingsSkeleton } from "@/r2/ui/Skeleton";
import { ErrorState } from "@/r2/ui/ErrorState";
import { EmptyState } from "@/r2/ui/EmptyState";
import { useLeague } from "@/r2/hooks/useLeague";
import { Standings } from "@/r2/blocks/league/Standings";
import { ShareWeekModal } from "@/r2/blocks/ShareWeek";
import { playerColorOf } from "@/r2/tokens";
import { mondayOfWeekId } from "@/lib/analytics/r2/weekid";
import type { R2PlayerRef, R2Week } from "@/lib/analytics/r2/types";

const colourOf = (p: R2PlayerRef) => playerColorOf({ color: p.color, slug: p.name.toLowerCase() });

function Panel({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  return <section style={{ background: "var(--r2-surface)", borderRadius: 20, padding: "var(--r2-panel-pad, 24px)", ...style }}>{children}</section>;
}

function RoundLink({ href, label, children }: { href: string | null; label: string; children: React.ReactNode }) {
  const style: React.CSSProperties = { width: 44, height: 44, borderRadius: 99, border: "1.5px solid var(--r2-line)", color: "var(--r2-text)", display: "inline-flex", alignItems: "center", justifyContent: "center", opacity: href ? 1 : 0.35 };
  return href ? (
    <Link href={href} aria-label={label} style={style}>
      {children}
    </Link>
  ) : (
    <span aria-label={label} aria-disabled style={style}>
      {children}
    </span>
  );
}

function DayGrid({ W }: { W: R2Week }) {
  const rows = W.grid.rows.map((r) => ({ id: r.player.id, label: r.player.name, places: r.places, player: r.player }));
  const mk = (cell: number, cellWidth: number | undefined, labelWidth: number, phone: boolean) => (
    <PlaceStrip
      cell={cell}
      cellWidth={cellWidth}
      gap={phone ? 4 : 6}
      labelWidth={labelWidth}
      columns={W.grid.days.map((d) => (phone ? d.dow[0] : d.dow))}
      rows={rows.map((r) => ({
        id: r.id,
        label: (
          <span style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
            <PlayerCircle initials={r.player.initials} color={colourOf(r.player)} size={phone ? 28 : 32} />
            {phone ? null : r.label}
          </span>
        ),
        places: r.places,
      }))}
    />
  );
  return (
    <>
      <div className="max-md:hidden">{mk(40, 84, 150, false)}</div>
      <div className="md:hidden">{mk(34, undefined, 28, true)}</div>
    </>
  );
}

function WeekView({ W, data }: { W: R2Week; data: Record<string, any> }) {
  const [share, setShare] = useState(false);
  const [allWinners, setAllWinners] = useState(false);
  const champ = W.champions[0];
  const meId = W.standings.find((r) => r.you)?.player.id ?? "";
  return (
    <div data-testid="r2-week">
      <Link href="/test" className="max-md:hidden" style={{ display: "inline-flex", alignItems: "center", gap: 6, color: "var(--r2-muted)", fontSize: 13, fontWeight: 600, textDecoration: "none", marginBottom: 6 }}>
        <ArrowLeft size={14} aria-hidden /> League
      </Link>
      <PageHeader
        title={`Week ${W.number}`}
        subline={`${W.label} · ${W.final ? "Final" : "In progress"}`}
        right={
          <span style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
            <span className="max-md:hidden" style={{ display: "inline-flex", gap: 10 }}>
              <RoundLink href={W.prevId ? `/test/league/${W.prevId}` : null} label="Previous week">
                <ChevronLeft size={20} aria-hidden />
              </RoundLink>
              <RoundLink href={W.nextId ? `/test/league/${W.nextId}` : W.nextIsCurrent ? "/test" : null} label="Next week">
                <ChevronRight size={20} aria-hidden />
              </RoundLink>
            </span>
            <button type="button" onClick={() => setShare(true)} aria-label="Share card" style={{ display: "inline-flex", alignItems: "center", gap: 8, height: 44, padding: "0 18px", borderRadius: 99, border: 0, background: "var(--r2-lime)", color: "var(--r2-ink)", fontWeight: 700, fontSize: 14, cursor: "pointer" }}>
              <Share size={16} aria-hidden />
              <span className="max-md:hidden">Share card</span>
            </button>
          </span>
        }
      />
      {/* phone: week arrows under the title */}
      <div className="md:hidden">
        <div style={{ display: "flex", gap: 10, marginTop: "var(--r2-stack-gap)" }}>
          <RoundLink href={W.prevId ? `/test/league/${W.prevId}` : null} label="Previous week">
            <ChevronLeft size={20} aria-hidden />
          </RoundLink>
          <RoundLink href={W.nextId ? `/test/league/${W.nextId}` : W.nextIsCurrent ? "/test" : null} label="Next week">
            <ChevronRight size={20} aria-hidden />
          </RoundLink>
        </div>
      </div>

      <div style={{ marginTop: "var(--r2-block-gap)" }}>
        <SectionHeading right={<span className="max-md:hidden" style={{ fontSize: 14, fontWeight: 600, textAlign: "right", maxWidth: 520, display: "block" }}>{W.headline}</span>}>
          {W.final ? "Final standings" : "Standings so far"}
        </SectionHeading>
        <p className="md:hidden" style={{ margin: "8px 0 0", fontSize: 14, fontWeight: 600 }}>{W.headline}</p>
        <div className="r2-week-top" style={{ marginTop: 16 }}>
          <Standings rows={W.standings} mode="final" tieWeek={W.tie} />
          {champ ? (
            <div className="max-md:hidden" style={{ display: "flex", justifyContent: "center", paddingTop: 12 }}>
              <PointsSticker points={W.championPoints} size={220} stroke="var(--r2-bg)" strokeWidth={6} rotate={8} shape="star" lobes={12} amp={0.22} />
            </div>
          ) : null}
        </div>
      </div>

      {W.grid.rows.length > 0 ? (
        <Panel style={{ marginTop: "var(--r2-block-gap)" }}>
          <SectionHeading sentence={W.grid.sentence || undefined}>Day by day</SectionHeading>
          <div style={{ marginTop: 18, overflowX: "auto" }}>
            <DayGrid W={W} />
          </div>
        </Panel>
      ) : null}

      <div className="r2-week-bottom" style={{ marginTop: "var(--r2-gap-md)" }}>
        <Panel>
          <SectionHeading sentence={W.gameWinners.sentence || undefined}>Game winners</SectionHeading>
          {W.gameWinners.items.length === 0 ? (
            <div style={{ marginTop: 16 }}>
              <EmptyState title="No counted games" body="Nothing counted this week, so there are no game winners." />
            </div>
          ) : (
            <div className="r2-winners" style={{ marginTop: 16 }}>
              {W.gameWinners.items.map((g, gi) => (
                <Link key={g.slug} className={!allWinners && gi >= 4 ? "max-md:hidden" : undefined} href={`/test/games/${g.slug}`} style={{ display: "flex", alignItems: "center", gap: 12, padding: "8px 8px 8px 8px", borderRadius: 14, background: "var(--r2-surface2)", color: "var(--r2-text)", textDecoration: "none", minHeight: 48 }}>
                  <GameIcon slug={g.slug} size={32} />
                  <span style={{ flex: 1, minWidth: 0, fontSize: 14, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{g.name}</span>
                  {g.winner ? (
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 6, height: 26, padding: "0 10px 0 3px", borderRadius: 99, background: colourOf(g.winner), color: "var(--r2-ink)", fontSize: 12, fontWeight: 700, whiteSpace: "nowrap" }}>
                      <PlayerCircle initials={g.winner.initials} color={colourOf(g.winner)} size={20} />
                      {g.winner.name} · {g.daysWon} {g.daysWon === 1 ? "day" : "days"}
                    </span>
                  ) : null}
                </Link>
              ))}
            </div>
          )}
          {W.gameWinners.items.length > 4 ? (
            <div className="md:hidden">
            <button
              type="button"
              onClick={() => setAllWinners((v) => !v)}
              aria-expanded={allWinners}
              style={{ marginTop: 14, alignItems: "center", gap: 8, height: 40, padding: "0 18px", borderRadius: 99, border: "2px solid var(--r2-text)", background: "transparent", color: "var(--r2-text)", fontWeight: 700, fontSize: 14, cursor: "pointer", display: "inline-flex" }}
            >
              {allWinners ? "Show fewer" : `Show all ${W.gameWinners.items.length}`}
              {allWinners ? <ChevronUp size={16} aria-hidden /> : <ChevronDown size={16} aria-hidden />}
            </button>
            </div>
          ) : null}
        </Panel>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {W.turningPoint ? (
            <section style={{ background: "var(--r2-orange)", color: "var(--r2-ink)", borderRadius: 20, padding: "var(--r2-panel-pad, 24px)" }}>
              <h2 className="r2-display" style={{ margin: 0, fontSize: "var(--r2-fs-h2)", lineHeight: 1, textTransform: "uppercase" }}>Turning point</h2>
              <p style={{ margin: "12px 0 0", fontSize: 18, fontWeight: 700, lineHeight: 1.25 }}>{W.turningPoint}</p>
            </section>
          ) : null}
          {W.records.length > 0 ? (
            <Panel>
              <h2 className="r2-display" style={{ margin: 0, fontSize: "var(--r2-fs-h2)", lineHeight: 1, textTransform: "uppercase" }}>Records set</h2>
              <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 14 }}>
                {W.records.map((r) => (
                  <div key={r.slug} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <Star size={20} color="var(--r2-pink)" aria-hidden style={{ flex: "none" }} />
                    <span style={{ fontSize: 13, fontWeight: 600 }}>{r.name}</span>
                    <span className="r2-display r2-num" style={{ fontSize: 22, lineHeight: 1 }}>{r.result}</span>
                    <span style={{ fontSize: 12, color: "var(--r2-muted)", fontWeight: 500 }}>{r.who.name} · {r.day}</span>
                  </div>
                ))}
              </div>
            </Panel>
          ) : null}
          {W.mine ? (
            <section style={{ background: "var(--r2-sky)", color: "var(--r2-ink)", borderRadius: 20, padding: "var(--r2-panel-pad, 24px)" }}>
              <h2 className="r2-display" style={{ margin: 0, fontSize: "var(--r2-fs-h2)", lineHeight: 1, textTransform: "uppercase" }}>Your week</h2>
              <div style={{ display: "flex", alignItems: "flex-end", gap: 16, marginTop: 8 }}>
                <span className="r2-display" style={{ fontSize: 72, lineHeight: 0.95 }}>{W.mine.ordinal}</span>
                <span style={{ fontSize: 13, fontWeight: 700, lineHeight: 1.3, paddingBottom: 6 }}>{W.mine.text}</span>
              </div>
            </section>
          ) : null}
        </div>
      </div>

      <ShareWeekModal open={share} onClose={() => setShare(false)} week={{ startDate: W.startDate, endDate: W.endDate }} final={W.final} period={data.period} playerId={meId} />
    </div>
  );
}

function WeekSkeleton({ number }: { number?: string }) {
  return (
    <div data-testid="r2-week-loading" aria-busy>
      <PageHeader title={number ? `Week ${number}` : "Week"} subline={<Skeleton width={200} height={20} />} />
      <div style={{ marginTop: 32 }}>
        <StandingsSkeleton rows={5} />
      </div>
    </div>
  );
}

/** Week overview for a finished (or live) week. `weekId` is "2026-W46" or a Monday date. */
export function WeekOverviewPage({ weekId }: { weekId: string }) {
  const monday = mondayOfWeekId(decodeURIComponent(weekId));
  const { data, error, loading, reload } = useLeague({ week: monday ?? weekId });
  if (!monday) return <EmptyState title="No such week" body="That week id doesn't look right. Try one from the league page." action={<Link href="/test" style={{ color: "var(--r2-lime)", fontWeight: 700 }}>Back to the league</Link>} />;
  if (error && !data) return <ErrorState title="Couldn't load this week" message={error} onRetry={() => void reload()} />;
  if (loading || !data) return <WeekSkeleton number={/-W(\d+)/i.exec(weekId)?.[1]} />;
  const W = data.r2?.week as R2Week | undefined;
  if (!W) return <EmptyState title="Nothing for this week" body="No results were posted that week, or it hasn't started yet." action={<Link href="/test" style={{ color: "var(--r2-lime)", fontWeight: 700 }}>Back to the league</Link>} />;
  return <WeekView W={W} data={data} />;
}
