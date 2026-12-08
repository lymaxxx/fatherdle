"use client";

import React, { useRef, useState } from "react";
import { Skeleton } from "@/r2/ui/Skeleton";
import { ErrorState } from "@/r2/ui/ErrorState";
import { EmptyState } from "@/r2/ui/EmptyState";
import { useLeague } from "@/r2/hooks/useLeague";
import { ShareModal } from "@/r2/overlays/ShareModal";
import { addDays } from "@/lib/analytics/dates";
import type { DatePeriod } from "@/lib/types";
import { pcolor } from "@/r2/blocks/game/shared";
import { PlayerRail, PlayerStrip } from "@/r2/blocks/player/Rail";
import { PlayerHeroBlock } from "@/r2/blocks/player/Hero";
import { FinishBlock, GamesBlock, LowBlock, ShowingBlock } from "@/r2/blocks/player/Blocks";
import type { R2PlayerPage } from "@/lib/analytics/r2/player-types";
import "@/r2/blocks/game/game.css";
import "@/r2/blocks/player/player.css";

function Body({ page, loading, todayDate }: { page: R2PlayerPage; loading: boolean; todayDate: string }) {
  const hero = page.hero!;
  const color = pcolor(hero.player);
  const [shareOpen, setShareOpen] = useState(false);
  // The lean player view carries no period: share the last 7 days ending today.
  const period: DatePeriod = { preset: "week", startDate: addDays(todayDate, -6), endDate: todayDate, label: "Last 7 days", prevStartDate: null, prevEndDate: null, prevLabel: null };
  return (
    <div className="r2-pl-main" data-testid="r2-player" data-state={page.state} style={{ opacity: loading ? 0.6 : 1, transition: "opacity var(--r2-t-base) var(--r2-ease-out)" }}>
      <PlayerHeroBlock hero={hero} state={page.state as "ok" | "new"} onShare={page.state === "ok" && todayDate ? () => setShareOpen(true) : undefined} />
      <ShareModal isOpen={shareOpen} onClose={() => setShareOpen(false)} mode="player" playerId={hero.player.id} period={period} />
      {page.state === "new" && page.low ? <LowBlock low={page.low} /> : null}
      {page.finish || page.showing ? (
        <div className="r2-pl-row">
          {page.finish ? <FinishBlock finish={page.finish} /> : null}
          {page.showing ? <ShowingBlock showing={page.showing} color={color} /> : null}
        </div>
      ) : null}
      {page.games ? <GamesBlock games={page.games} /> : null}
    </div>
  );
}

function MainSkeleton() {
  return (
    <div className="r2-pl-main" aria-busy data-testid="r2-player-loading">
      <Skeleton height={250} radius={20} />
      <div className="r2-pl-row">
        <Skeleton height={240} radius={20} />
        <Skeleton height={240} radius={20} />
      </div>
      <Skeleton height={280} radius={20} />
    </div>
  );
}

/** The Players page: rail (phone: name strip), hero in the player's colour, finish by week, showing up and the game-by-game grid. */
export function PlayerPage({ id }: { id: string }) {
  const { data, error, loading, reload } = useLeague({ view: "player", player: id });
  const page = data?.r2?.player as R2PlayerPage | undefined;
  const lastRail = useRef<R2PlayerPage["rail"] | null>(null);
  if (page) lastRail.current = page.rail;
  if (error && !data) return <ErrorState title="Couldn't load this player" message={error} onRetry={() => void reload()} />;
  const rail = page?.rail ?? lastRail.current;
  const current = page?.hero?.player.id ?? "";
  return (
    <div className="r2-pl" data-testid="r2-player-page">
      {rail ? (
        <>
          <PlayerRail items={rail} current={current} />
          <PlayerStrip items={rail} current={current} />
        </>
      ) : (
        <div className="max-md:hidden" style={{ display: "flex", flexDirection: "column", gap: 8 }} aria-hidden>
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} height={56} radius={99} />
          ))}
        </div>
      )}
      {!page ? (
        <MainSkeleton />
      ) : page.state === "unknown" || !page.hero ? (
        <div className="r2-pl-main" data-testid="r2-player-unknown">
          <EmptyState title="Player not found" body="That player isn't in this room. Pick someone from the list." />
        </div>
      ) : (
        <Body page={page} loading={loading} todayDate={data?.todayDate ?? ""} />
      )}
    </div>
  );
}
