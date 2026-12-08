"use client";

import React from "react";
import { Lock } from "lucide-react";
import { Card } from "@/r2/ui/Card";
import { GameIcon } from "@/r2/ui/GameIcon";
import { PlaceColumns } from "@/r2/ui/PlaceColumns";
import { DensityCurve } from "@/r2/ui/DensityCurve";
import { DistributionColumns } from "@/r2/ui/DistributionColumns";
import { BlockTitle, Takeaway } from "@/r2/blocks/game/shared";
import type { R2PlayerFinish, R2PlayerGameCard, R2PlayerGames, R2PlayerLow, R2PlayerShowing } from "@/lib/analytics/r2/player-types";

export function FinishBlock({ finish }: { finish: R2PlayerFinish }) {
  return (
    <Card as="section" padding="var(--r2-pl-pad)" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <BlockTitle>Finish by week</BlockTitle>
      <Takeaway>{finish.sentence}</Takeaway>
      <div style={{ marginTop: "auto", paddingTop: 16, minHeight: 150, display: "flex", alignItems: "flex-end" }} data-testid="r2-player-finish">
        <span className="max-md:hidden">
          <PlaceColumns columns={finish.columns} width={52} maxHeight={120} ordinal />
        </span>
        <span className="md:hidden">
          <PlaceColumns columns={finish.columns} width={Math.min(44, Math.floor(280 / Math.max(finish.columns.length, 1)) - 8)} maxHeight={90} ordinal />
        </span>
      </div>
    </Card>
  );
}

export function ShowingBlock({ showing, color }: { showing: R2PlayerShowing; color: string }) {
  return (
    <Card as="section" padding="var(--r2-pl-pad)" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <BlockTitle>Showing up</BlockTitle>
      <Takeaway>{showing.sentence}</Takeaway>
      <div style={{ marginTop: "auto", paddingTop: 20, display: "flex", flexDirection: "column", gap: 14 }} data-testid="r2-player-showing">
        <div style={{ display: "flex", alignItems: "center", gap: 4 }} role="img" aria-label={showing.sentence}>
          {showing.runs.map((r, i) =>
            r.kind === "on" ? (
              <span key={i} className="r2-grow-x" style={{ "--r2-i": i, flex: `${r.n} 1 0`, minWidth: 10, height: 28, borderRadius: 99, background: color } as React.CSSProperties} />
            ) : (
              <span key={i} style={{ flex: "none", minWidth: 20, padding: "0 3px", textAlign: "center", fontSize: 11, fontWeight: 700, color: "var(--r2-muted)", lineHeight: 1 }}>
                {r.n}
              </span>
            )
          )}
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "8px 20px", alignItems: "baseline" }}>
          {showing.summary.map((s, i) => (
            <span key={i} style={{ display: "inline-flex", alignItems: "baseline", gap: 6 }}>
              <span className="r2-display r2-num" style={{ fontSize: 32, lineHeight: 1 }}>
                {s.n}
              </span>
              <span style={{ fontSize: 12, fontWeight: 600, color: "var(--r2-muted)" }}>{s.live ? `${s.n === 1 ? "day" : "days"} and counting` : s.label}</span>
            </span>
          ))}
        </div>
      </div>
    </Card>
  );
}

function WinsChip({ g, fg }: { g: R2PlayerGameCard; fg: string }) {
  if (g.wins <= 0) return null;
  return (
    <span style={{ flex: "none", fontSize: 11, fontWeight: 700, height: 24, display: "inline-flex", alignItems: "center", padding: "0 10px", borderRadius: 99, background: g.best ? "rgba(18,18,18,0.12)" : "var(--r2-surface2)", color: fg }}>
      {g.wins}× 1st
    </span>
  );
}

function GameCard({ g }: { g: R2PlayerGameCard }) {
  const on = g.best;
  const fg = on ? "var(--r2-ink)" : "var(--r2-text)";
  const mutedFg = on ? "var(--r2-ink-muted)" : "var(--r2-muted)";
  const visual = g.visual;
  return (
    <Card color={on ? g.color : undefined} padding={18} className="r2-pl-card" as="article">
      <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
        <GameIcon slug={g.slug} size={30} />
        <span style={{ fontSize: 16, fontWeight: 700, flex: 1, minWidth: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", color: fg }}>{g.name}</span>
        <WinsChip g={g} fg={fg} />
      </div>
      <div style={{ display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap", color: fg }}>
        <span className="r2-display r2-num" style={{ fontSize: 44, lineHeight: 1 }}>
          {g.big}
        </span>
        <span style={{ fontSize: 12, fontWeight: 600, color: mutedFg }}>{g.unit}</span>
      </div>
      {visual ? (
        // Phone: curves only on the best cards; the others stay a number and a note.
        <div className={on ? "r2-pl-visual" : "r2-pl-visual max-md:hidden"} style={{ flex: 1, display: "flex", alignItems: "flex-end", paddingTop: 8 }}>
          <div className={on ? undefined : "r2-pl-gc"} style={{ width: "100%", "--gc": g.color, color: on ? "var(--r2-ink)" : undefined } as React.CSSProperties}>
            {visual.kind === "curve" ? (
              <DensityCurve mean={visual.mean} sd={visual.sd} avgLabel={visual.avgLabel} minLabel={visual.minLabel} maxLabel={visual.maxLabel} width={300} height={84} color="currentColor" />
            ) : (
              <DistributionColumns bins={visual.bins} height={78} color="currentColor" textColor={fg} gap={5} />
            )}
          </div>
        </div>
      ) : null}
      {g.note ? <div style={{ fontSize: 12, fontWeight: 700, color: fg, marginTop: 6 }}>{g.note}</div> : null}
    </Card>
  );
}

/** A game with too little data for a picture: a small tile (icon, name, number, note). */
function GameTile({ g }: { g: R2PlayerGameCard }) {
  const on = g.best;
  const fg = on ? "var(--r2-ink)" : "var(--r2-text)";
  const mutedFg = on ? "var(--r2-ink-muted)" : "var(--r2-muted)";
  return (
    <Card color={on ? g.color : undefined} padding={14} className="r2-pl-tile" as="article">
      <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
        <GameIcon slug={g.slug} size={24} />
        <span style={{ fontSize: 14, fontWeight: 700, flex: 1, minWidth: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", color: fg }}>{g.name}</span>
        <WinsChip g={g} fg={fg} />
      </div>
      <div style={{ display: "flex", alignItems: "baseline", gap: 6, flexWrap: "wrap", color: fg, marginTop: "auto" }}>
        <span className="r2-display r2-num" style={{ fontSize: 32, lineHeight: 1 }}>
          {g.big}
        </span>
        <span style={{ fontSize: 12, fontWeight: 600, color: mutedFg }}>{g.unit}</span>
      </div>
      {g.note ? <div style={{ fontSize: 12, fontWeight: 700, color: fg }}>{g.note}</div> : null}
    </Card>
  );
}

export function GamesBlock({ games }: { games: R2PlayerGames }) {
  const full = games.cards.filter((g) => g.visual);
  const small = games.cards.filter((g) => !g.visual);
  return (
    <section style={{ display: "flex", flexDirection: "column", gap: 14 }} data-testid="r2-player-games">
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <h2 className="r2-display" style={{ margin: 0, fontSize: "var(--r2-fs-h2)", lineHeight: 1, textTransform: "uppercase" }}>
          Game by game
        </h2>
        <Takeaway>{games.sentence}</Takeaway>
      </div>
      {full.length ? (
        <div className="r2-pl-grid">
          {full.map((g) => (
            <GameCard key={g.slug} g={g} />
          ))}
        </div>
      ) : null}
      {small.length ? (
        <div className="r2-pl-compact-grid">
          {small.map((g) => (
            <GameTile key={g.slug} g={g} />
          ))}
        </div>
      ) : null}
      {games.unplayed ? <Takeaway>{games.unplayed}</Takeaway> : null}
    </section>
  );
}

/** New player: friendly low-data blocks (a dashed box and one tile per game played so far). */
export function LowBlock({ low }: { low: R2PlayerLow }) {
  return (
    <>
      <div data-testid="r2-player-low" style={{ border: "1.5px dashed var(--r2-line)", borderRadius: 20, padding: "28px 28px", display: "flex", flexDirection: "column", gap: 8 }}>
        <h2 className="r2-display" style={{ margin: 0, fontSize: "var(--r2-fs-h2)", lineHeight: 1.05, color: "var(--r2-text)", overflowWrap: "anywhere" }}>
          {low.title}
        </h2>
        <p style={{ margin: 0, display: "flex", alignItems: "center", gap: 8, fontSize: 16, fontWeight: 600, color: "var(--r2-muted)" }}>
          <Lock size={16} aria-hidden style={{ flex: "none" }} />
          {low.text}
        </p>
      </div>
      {low.cards.length ? (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 16 }}>
          {low.cards.map((c) => (
            <Card key={c.slug} color={c.color} padding={18} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <span style={{ fontSize: 16, fontWeight: 700 }}>{c.name}</span>
              <span className="r2-display r2-num" style={{ fontSize: 56, lineHeight: 1 }}>
                {c.score}
              </span>
              <span style={{ fontSize: 12, fontWeight: 700, color: "var(--r2-ink-muted)" }}>{c.note}</span>
            </Card>
          ))}
        </div>
      ) : null}
    </>
  );
}
