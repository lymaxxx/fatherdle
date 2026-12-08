"use client";

import React from "react";
import Link from "next/link";
import { GameIcon } from "@/r2/ui/GameIcon";
import { PlayerCircle } from "@/r2/ui/PlayerCircle";
import { Chip, StatusChip } from "@/r2/ui/Chip";
import { SectionHeading } from "@/r2/ui/SectionHeading";
import { gameIconOf, playerColorOf } from "@/r2/tokens";
import type { R2GameTile, R2GamesToday } from "@/lib/analytics/r2/types";

const ORD = (n: number) => `${n}${["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10 < 4 ? n % 10 : 0]}`;
const MAX_CIRCLES = 9;

function Loggers({ tile, size }: { tile: R2GameTile; size: number }) {
  const shown = tile.loggers.slice(0, MAX_CIRCLES);
  const extra = tile.loggers.length - shown.length;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 4, minWidth: 0, flexWrap: "wrap" }}>
      {shown.map((l) => (
        <PlayerCircle
          key={l.player.id}
          initials={l.player.initials}
          color={playerColorOf({ color: l.player.color, slug: l.player.name.toLowerCase() })}
          size={size}
          ring={l.first ? "lime" : "none"}
          ringGap="var(--r2-surface)"
          title={l.player.name}
        />
      ))}
      {extra > 0 ? <PlayerCircle more={extra} size={size} stroke={false} title={`${extra} more posted`} /> : null}
      {/* dashed "−N" = people who haven't posted (a solid "+N" would be more posters) */}
      {tile.nonPlayers > 0 ? <PlayerCircle more={tile.nonPlayers} moreLabel={`−${tile.nonPlayers}`} size={size} title={`${tile.nonPlayers} haven't posted`} /> : null}
    </div>
  );
}

function Tile({ tile, span }: { tile: R2GameTile; span: number }) {
  const edge = gameIconOf(tile.slug).edge;
  const count = `${tile.submissionCount}/${tile.totalPlayers}`;
  return (
    <Link
      href={`/test/games/${tile.slug}`}
      className="r2-tile r2-tile-span"
      style={
        {
          "--r2-span": span,
          display: "flex",
          flexDirection: "column",
          gap: 10,
          padding: "11px 12px 12px",
          borderRadius: 14,
          background: "var(--r2-surface)",
          borderTop: `3px solid ${edge}`,
          color: "var(--r2-text)",
          textDecoration: "none",
          minWidth: 0,
        } as React.CSSProperties
      }
    >
      <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
        <GameIcon slug={tile.slug} size={28} />
        <span style={{ fontSize: 14, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flex: 1, minWidth: 0 }}>{tile.name}</span>
        <span className="max-md:hidden" style={{ flex: "none" }}>
          <StatusChip counts={tile.counts} />
        </span>
      </div>
      <span className="md:hidden" style={{ alignSelf: "flex-start" }}>
        <StatusChip counts={tile.counts} label={`${tile.counts ? "COUNTS" : "PENDING"} · ${count}`} />
      </span>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <Loggers tile={tile} size={22} />
        <span className="max-md:hidden" style={{ fontSize: 12, fontWeight: 600, color: "var(--r2-muted)", flex: "none" }}>
          {count}
        </span>
      </div>
    </Link>
  );
}

/** A room that tracks one game: the tile becomes a mini leaderboard. */
function SoloTile({ tile }: { tile: R2GameTile }) {
  const edge = gameIconOf(tile.slug).edge;
  return (
    <Link
      href={`/test/games/${tile.slug}`}
      style={{ display: "block", padding: "var(--r2-card-pad)", borderRadius: "var(--r2-card-r)", background: "var(--r2-surface)", borderTop: `3px solid ${edge}`, color: "var(--r2-text)", textDecoration: "none" }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 14 }}>
        <GameIcon slug={tile.slug} size={40} />
        <span style={{ fontSize: 20, fontWeight: 700 }}>{tile.name}</span>
        <StatusChip counts={tile.counts} />
        <span style={{ fontSize: 13, fontWeight: 600, color: "var(--r2-muted)" }}>
          {tile.submissionCount}/{tile.totalPlayers}
        </span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {tile.loggers.map((l) => {
          const colour = playerColorOf({ color: l.player.color, slug: l.player.name.toLowerCase() });
          const lead = l.place === 1;
          return (
            <div
              key={l.player.id}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                height: 52,
                padding: "0 18px 0 8px",
                borderRadius: 99,
                width: "max-content",
                minWidth: "min(100%, 260px)",
                maxWidth: "100%",
                background: lead ? colour : "var(--r2-surface2)",
                color: lead ? "var(--r2-ink)" : "var(--r2-text)",
                border: lead ? "2px solid var(--r2-ink)" : "none",
              }}
            >
              <PlayerCircle initials={l.player.initials} color={colour} size={36} />
              <span style={{ fontSize: 15, fontWeight: 700, flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{l.player.name}</span>
              <span style={{ fontSize: 13, fontWeight: 600, color: lead ? "var(--r2-ink-muted)" : "var(--r2-muted)" }}>{ORD(l.place)}</span>
              <span className="r2-display r2-num" style={{ fontSize: 30, lineHeight: 1 }}>
                {l.result}
              </span>
            </div>
          );
        })}
      </div>
    </Link>
  );
}

/** Compact games board: every logger a coloured initial circle (1st has a lime ring, non-players a dashed +N). */
export function GamesToday({ games, total: onlyOne }: { games: R2GamesToday; total?: number }) {
  const solo = games.total === 1 && games.tiles.length === 1;
  const n = games.tiles.length;
  const rem = n % 3;
  const spans = games.tiles.map((_, i) => (i >= n - rem && rem === 2 ? 3 : i >= n - rem && rem === 1 && n > 3 ? 3 : 2));
  void onlyOne;
  return (
    <section data-testid="r2-games-today">
      <SectionHeading
        sentence={
          solo
            ? "This room tracks one game. It counts once half the players post."
            : `${games.counted} of ${games.total} counted · ${games.rule}`
        }
      >
        Games today
      </SectionHeading>
      <div style={{ marginTop: 16 }}>
        {games.tiles.length === 0 ? (
          <p style={{ color: "var(--r2-muted)", fontSize: 14, margin: "0 0 16px" }}>Nothing posted yet today. The first result puts a game on the board.</p>
        ) : solo ? (
          <SoloTile tile={games.tiles[0]} />
        ) : (
          <div className="r2-tiles">
            {games.tiles.map((t, i) => (
              <Tile key={t.slug} tile={t} span={spans[i]} />
            ))}
          </div>
        )}
        {games.quiet.length > 0 ? (
          <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "8px 14px", marginTop: 16 }}>
            <span className="r2-display" style={{ fontSize: 12, letterSpacing: "0.08em", color: "var(--r2-muted)" }}>
              STILL QUIET
            </span>
            {games.quiet.map((q) => (
              <Link key={q.slug} href={`/test/games/${q.slug}`} style={{ display: "inline-flex", alignItems: "center", gap: 6, color: "var(--r2-muted)", fontSize: 13, fontWeight: 500, textDecoration: "none" }}>
                <GameIcon slug={q.slug} size={24} />
                {q.name}
              </Link>
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}

export { Chip };
