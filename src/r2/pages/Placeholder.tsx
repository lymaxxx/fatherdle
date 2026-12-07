"use client";

import React from "react";
import { PageHeader } from "@/r2/ui/PageHeader";
import { GameIcon } from "@/r2/ui/GameIcon";
import { Skeleton } from "@/r2/ui/Skeleton";
import { useLeague } from "@/r2/hooks/useLeague";

/** Shared placeholder for pages later steps build: page header with the right title so navigation works. */
export function Placeholder({ title, subline, gameSlug }: { title: string; subline?: string; gameSlug?: string }) {
  return (
    <div data-testid="r2-placeholder">
      <PageHeader title={title} subline={subline} right={gameSlug ? <GameIcon slug={gameSlug} size={64} /> : undefined} />
    </div>
  );
}

/** Player page placeholder: resolves the name from the league payload (id or slug). */
export function PlayerPlaceholder({ id }: { id: string }) {
  const { data } = useLeague({ player: id });
  const player = data?.players?.find((p: { id: string; slug: string }) => p.id === id || p.slug === id);
  return (
    <div data-testid="r2-placeholder">
      {data ? (
        <PageHeader title={player?.name ?? "Player"} subline="Player page arrives in step 6." />
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <Skeleton width={320} height="var(--r2-fs-display)" radius={12} />
        </div>
      )}
    </div>
  );
}
