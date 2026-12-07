"use client";

import React, { useState } from "react";
import { Plus, Share2, UserPlus } from "lucide-react";
import { PageHeader } from "@/r2/ui/PageHeader";
import { PeriodSelector } from "@/r2/ui/PeriodSelector";
import { WeekTimeline } from "@/r2/ui/WeekTimeline";
import { Skeleton, StandingsSkeleton } from "@/r2/ui/Skeleton";
import { ErrorState } from "@/r2/ui/ErrorState";
import { useLeague } from "@/r2/hooks/useLeague";
import { useRooms } from "@/components/rooms-context";
import { copyText, inviteLink } from "@/lib/client/rooms";
import { Standings } from "@/r2/blocks/league/Standings";
import { LeaderLine } from "@/r2/blocks/league/LeaderLine";
import { GamesToday } from "@/r2/blocks/league/GamesToday";
import { PreviousLeagues } from "@/r2/blocks/league/PreviousLeagues";
import { MondayRecap } from "@/r2/blocks/league/MondayRecap";
import { EmptyRoom } from "@/r2/blocks/league/EmptyRoom";
import { ShareWeekModal } from "@/r2/blocks/ShareWeek";
import type { R2League } from "@/lib/analytics/r2/types";

type View = "today" | "week" | "leagues";
const OPTIONS: { id: View; label: string; short?: string }[] = [
  { id: "today", label: "Today" },
  { id: "week", label: "This week" },
  { id: "leagues", label: "Previous leagues", short: "Previous" },
];

function openPaste() {
  window.dispatchEvent(new Event("r2:paste"));
}

function QuickActions({ onInvite, onShare, copied }: { onInvite: () => void; onShare: () => void; copied: boolean }) {
  const btn = (icon: React.ReactNode, label: string, onClick: () => void, primary = false) => (
    <button type="button" onClick={onClick} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, background: "none", border: 0, color: "var(--r2-text)", fontSize: 13, fontWeight: 600, cursor: "pointer", flex: 1 }}>
      <span style={{ width: 56, height: 56, borderRadius: 99, display: "flex", alignItems: "center", justifyContent: "center", background: primary ? "var(--r2-lime)" : "var(--r2-surface)", color: primary ? "var(--r2-ink)" : "var(--r2-text)" }}>{icon}</span>
      {label}
    </button>
  );
  return (
    <div className="md:hidden">
      <div style={{ display: "flex", margin: "20px 0 4px" }}>
        {btn(<Plus size={24} aria-hidden />, "Paste", openPaste, true)}
        {btn(<Share2 size={22} aria-hidden />, "Share", onShare)}
        {btn(<UserPlus size={22} aria-hidden />, copied ? "Copied" : "Invite", onInvite)}
      </div>
    </div>
  );
}

function League({ L, view, setView, data }: { L: R2League; view: View; setView: (v: View) => void; data: Record<string, any> }) {
  const rooms = useRooms();
  const [copied, setCopied] = useState(false);
  const [share, setShare] = useState(false);
  const invite = async () => {
    const code = rooms?.active || L.room.code;
    if (code && (await copyText(inviteLink(code, undefined, "/test/")))) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };
  const selector = <PeriodSelector options={OPTIONS} value={view} onChange={setView} ariaLabel="League view" />;
  const meId = (data.players as { id: string }[]).find((p) => p.id === (L.week.standings.find((r) => r.you)?.player.id))?.id ?? "";
  const lastWeek = L.previous[0];

  return (
    <div data-testid="r2-league">
      {L.recap && view !== "leagues" ? <MondayRecap recap={L.recap} onShare={() => setShare(true)} /> : null}
      <PageHeader title="League" subline={L.subline} right={L.empty ? undefined : <span className="max-md:hidden">{selector}</span>} />

      {L.empty ? (
        <EmptyRoom league={L} onInvite={invite} onPaste={openPaste} copied={copied} />
      ) : (
        <>
          {view !== "leagues" ? (
            <div style={{ marginTop: 24, overflowX: "auto", paddingBottom: 2 }}>
              <WeekTimeline
                days={L.timeline.days.map((d) => ({ dow: d.dow, state: d.state, winners: d.winners.map((w) => ({ initials: w.initials, color: w.color, slug: w.name.toLowerCase() })) }))}
                todayText={L.timeline.todayText}
                todayShort={L.timeline.todayShort}
              />
            </div>
          ) : null}
          <div className="md:hidden" style={{ marginTop: 20 }}>
            {selector}
          </div>

          {view === "leagues" ? (
            <div style={{ marginTop: "var(--r2-section-gap)", maxWidth: 760 }}>
              <PreviousLeagues weeks={L.previous} sentence={L.previousSentence} record={L.record} full />
            </div>
          ) : (
            <>
              <div style={{ marginTop: 32 }}>
                <Standings
                  rows={view === "week" ? L.week.standings : L.today.standings}
                  mode={view === "week" ? "week" : "today"}
                  countedTotal={L.games.counted}
                />
              </div>
              <QuickActions onInvite={invite} onShare={() => setShare(true)} copied={copied} />
              <div style={{ marginTop: 28 }}>
                <LeaderLine>{view === "week" ? L.week.leaderLine : L.today.leaderLine}</LeaderLine>
              </div>
              <div style={{ marginTop: "var(--r2-section-gap)", paddingTop: "var(--r2-section-gap)", borderTop: "1px solid var(--r2-line)" }}>
                <div className="r2-league-lower" style={{ display: "grid", gap: "var(--r2-section-gap) 48px" }}>
                  <GamesToday games={L.games} />
                  <PreviousLeagues weeks={L.previous} sentence={L.previousSentence} record={L.record} limit={4} />
                </div>
              </div>
            </>
          )}
        </>
      )}
      <ShareWeekModal
        open={share}
        onClose={() => setShare(false)}
        week={view !== "leagues" && L.recap && lastWeek ? { startDate: lastWeek.startDate, endDate: lastWeek.endDate } : { startDate: L.startDate, endDate: L.endDate }}
        final={!!(L.recap && lastWeek && view !== "leagues")}
        period={data.period}
        playerId={meId}
      />
    </div>
  );
}

function LeagueSkeleton() {
  return (
    <div data-testid="r2-league-loading" aria-busy>
      <PageHeader title="League" subline={<Skeleton width={260} height={20} />} />
      <div style={{ display: "flex", gap: 10, marginTop: 24 }}>
        {Array.from({ length: 7 }).map((_, i) => (
          <Skeleton key={i} width="var(--r2-tl-d)" height="var(--r2-tl-d)" />
        ))}
      </div>
      <div style={{ marginTop: 32 }}>
        <StandingsSkeleton rows={5} />
      </div>
    </div>
  );
}

/** The League page: week timeline, standings, games today, previous leagues. */
export function LeaguePage({ initialView = "week" }: { initialView?: View }) {
  const { data, error, loading, reload } = useLeague({});
  const [view, setView] = useState<View>(initialView);
  if (error && !data) return <ErrorState title="Couldn't load the league" message={error} onRetry={() => void reload()} />;
  const L = data?.r2?.league as R2League | undefined;
  if (loading || !data || !L) return <LeagueSkeleton />;
  return <League L={L} view={view} setView={setView} data={data} />;
}
