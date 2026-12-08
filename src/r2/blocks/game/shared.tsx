import React from "react";
import { PlayerCircle } from "@/r2/ui/PlayerCircle";
import { playerColorOf } from "@/r2/tokens";
import type { R2PlayerRef } from "@/lib/analytics/r2/types";

/** The player's colour as the design wants it (default-room Dan is violet). */
export const pcolor = (p: R2PlayerRef) => playerColorOf({ color: p.color, slug: p.name.toLowerCase() });

export function Avatar({ player, size = 24, ring = false }: { player: R2PlayerRef; size?: number; ring?: boolean }) {
  return <PlayerCircle initials={player.initials} color={pcolor(player)} size={size} ring={ring ? "lime" : "none"} ringGap="var(--r2-surface)" title={player.name} />;
}

/** Block title: Anton 26 / 22 caps (handover section headings inside cards). */
export function BlockTitle({ children, id }: { children: React.ReactNode; id?: string }) {
  return (
    <h2 id={id} className="r2-display" style={{ margin: 0, fontSize: "var(--r2-game-h)", lineHeight: 1, textTransform: "uppercase", color: "var(--r2-text)" }}>
      {children}
    </h2>
  );
}

/** One sentence under a block title. */
export function Takeaway({ children, strong = false }: { children: React.ReactNode; strong?: boolean }) {
  return <p style={{ margin: 0, fontSize: strong ? 16 : "var(--r2-fs-caption)", fontWeight: strong ? 600 : 600, lineHeight: 1.35, color: strong ? "var(--r2-text)" : "var(--r2-muted)" }}>{children}</p>;
}
