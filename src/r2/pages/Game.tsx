"use client";

import React, { useRef, useState } from "react";
import { Lock } from "lucide-react";
import { Skeleton } from "@/r2/ui/Skeleton";
import { ErrorState } from "@/r2/ui/ErrorState";
import { EmptyState } from "@/r2/ui/EmptyState";
import { useLeague } from "@/r2/hooks/useLeague";
import { useShellData } from "@/r2/hooks/useShellData";
import { ShareModal } from "@/r2/overlays/ShareModal";
import { addDays } from "@/lib/analytics/dates";
import type { DatePeriod, GameSlug } from "@/lib/types";
import { GameRail, GameStrip } from "@/r2/blocks/game/Rail";
import { GameHero, OffBanner } from "@/r2/blocks/game/Hero";
import { TodayBlock } from "@/r2/blocks/game/Today";
import { AverageBlock } from "@/r2/blocks/game/Average";
import { OutOfMaxBlock, RoundsBlock } from "@/r2/blocks/game/OutOfMax";
import { HistoryBlock } from "@/r2/blocks/game/History";
import { RecordsBlock } from "@/r2/blocks/game/Records";
import { SpecialBlock } from "@/r2/blocks/game/Special";
import type { R2GamePage } from "@/lib/analytics/r2/game-types";
import "@/r2/blocks/game/game.css";

function LowBox({ text }: { text: string }) {
  return (
    <div data-testid="r2-game-low" style={{ border: "1.5px dashed var(--r2-line)", borderRadius: 20, padding: "22px 24px", display: "flex", alignItems: "center", gap: 14, color: "var(--r2-muted)" }}>
      <Lock size={20} aria-hidden style={{ flex: "none" }} />
      <span style={{ fontSize: 16, fontWeight: 700, lineHeight: 1.3 }}>{text}</span>
    </div>
  );
}

function Body({ game, today, loading, meId }: { game: R2GamePage; today: string; loading: boolean; meId: string }) {
  // Records sit beside today and the averages when there is no history strip to pair them with.
  const [shareOpen, setShareOpen] = useState(false);
  // The lean game view carries no period: share the last 7 days ending today.
  const period: DatePeriod = { preset: "week", startDate: addDays(today, -6), endDate: today, label: "Last 7 days", prevStartDate: null, prevEndDate: null, prevLabel: null };
  const recordsUp = !game.history && !!game.records;
  const firstRow = !!game.today || !!game.average || recordsUp;
  const rest = (
    <>
      {firstRow ? (
        <div className="r2-game-row">
          {game.today ? <TodayBlock today={game.today} color={game.color} /> : null}
          {game.average ? <AverageBlock average={game.average} /> : null}
          {recordsUp ? <RecordsBlock records={game.records!} /> : null}
        </div>
      ) : null}
      {game.outOfMax ? <OutOfMaxBlock plot={game.outOfMax} rounds={game.rounds} color={game.color} /> : game.rounds ? <RoundsBlock rounds={game.rounds} color={game.color} /> : null}
      {game.history ? (
        <div className="r2-game-row">
          <HistoryBlock history={game.history} today={today} />
          {game.records ? <RecordsBlock records={game.records} /> : null}
        </div>
      ) : null}
      {game.special ? <SpecialBlock special={game.special} color={game.color} /> : null}
    </>
  );
  return (
    <div className="r2-game-main" data-testid="r2-game" data-game={game.slug} data-state={game.state} style={{ opacity: loading ? 0.6 : 1, transition: "opacity var(--r2-t-base) var(--r2-ease-out)" }}>
      {game.banner ? <OffBanner title={game.banner.title} sub={game.banner.sub} /> : null}
      <GameHero game={game} onShare={today ? () => setShareOpen(true) : undefined} />
      {game.state === "low" ? (
        <>
          {game.today ? (
            <div className="r2-game-row">
              <TodayBlock today={game.today} color={game.color} />
            </div>
          ) : null}
          {game.lowText ? <LowBox text={game.lowText} /> : null}
          {game.records ? (
            <div className="r2-game-row">
              <RecordsBlock records={game.records} />
            </div>
          ) : null}
        </>
      ) : (
        rest
      )}
      <ShareModal isOpen={shareOpen} onClose={() => setShareOpen(false)} mode="game" playerId={meId} gameSlug={game.slug as GameSlug} period={period} />
    </div>
  );
}

function MainSkeleton() {
  return (
    <div className="r2-game-main" aria-busy data-testid="r2-game-loading">
      <Skeleton height={260} radius={20} />
      <div className="r2-game-row">
        <Skeleton height={220} radius={20} style={{ flex: "1 1 460px" }} />
        <Skeleton height={280} radius={20} style={{ flex: "0 1 420px" }} />
      </div>
      <Skeleton height={220} radius={20} />
    </div>
  );
}

/** The Games page: rail (phone: icon strip), hero in the game colour, then today, averages, out-of-max, history, records and the game-specific block. */
export function GamePage({ slug }: { slug: string }) {
  const { data, error, loading, reload } = useLeague({ view: "game", game: slug });
  const shell = useShellData();
  const game = data?.r2?.game as R2GamePage | undefined;
  // Keep the rail on screen while the next game loads.
  const lastRail = useRef<R2GamePage["rail"] | null>(null);
  if (game) lastRail.current = game.rail;
  if (error && !data) return <ErrorState title="Couldn't load this game" message={error} onRetry={() => void reload()} />;
  const rail = (game ?? { rail: lastRail.current })?.rail;
  const today = data?.todayDate ?? "";
  return (
    <div className="r2-game" data-testid="r2-game-page">
      {rail ? (
        <>
          <GameRail active={rail.active} off={rail.off} selected={slug} />
          <GameStrip active={rail.active} off={rail.off} selected={slug} />
        </>
      ) : (
        <div className="max-md:hidden" style={{ display: "flex", flexDirection: "column", gap: 8 }} aria-hidden>
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} height={48} radius={14} />
          ))}
        </div>
      )}
      {!game ? (
        <MainSkeleton />
      ) : game.state === "unknown" ? (
        <div className="r2-game-main">
          <EmptyState title="No such game" body="That game isn't one Puzzleague knows. Pick one from the list." />
        </div>
      ) : (
        <Body game={game} today={today} loading={loading} meId={shell.me?.id ?? ""} />
      )}
    </div>
  );
}
