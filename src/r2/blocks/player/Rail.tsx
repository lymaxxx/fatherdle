"use client";

import React, { useEffect, useRef } from "react";
import Link from "next/link";
import { Avatar, pcolor } from "@/r2/blocks/game/shared";
import type { R2PlayerRailItem } from "@/lib/analytics/r2/player-types";

const href = (id: string) => `/test/players/${id}`;

/** Desktop: sticky list of players (circle, name, this week's games and wins, points). The current player is filled in their colour. */
export function PlayerRail({ items, current }: { items: R2PlayerRailItem[]; current: string }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('[aria-current="page"]')?.scrollIntoView({ block: "nearest" });
  }, [current]);
  return (
    <nav
      ref={ref}
      aria-label="Players"
      className="max-md:hidden"
      style={{ position: "sticky", top: "calc(var(--r2-header-h) + 16px)", alignSelf: "start", display: "flex", flexDirection: "column", gap: 8, maxHeight: "calc(100vh - var(--r2-header-h) - 32px)", overflowY: "auto", scrollbarWidth: "none" }}
    >
      <div className="r2-display" style={{ fontSize: 12, letterSpacing: "0.08em", color: "var(--r2-muted)", padding: "2px 4px 0" }}>
        PLAYERS · THIS WEEK
      </div>
      {items.map((it) => {
        const on = it.player.id === current;
        return (
          <Link
            key={it.player.id}
            href={href(it.player.id)}
            className="r2-pl-item"
            aria-current={on ? "page" : undefined}
            data-testid="r2-player-item"
            style={{ "--c": pcolor(it.player) } as React.CSSProperties}
          >
            <Avatar player={it.player} size={36} />
            <span style={{ display: "flex", flexDirection: "column", minWidth: 0, flex: 1 }}>
              <span style={{ fontSize: 15, fontWeight: 700, lineHeight: 1.2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                {it.player.name}
                {it.you ? <span className="r2-display" style={{ marginLeft: 6, fontSize: 10, letterSpacing: "0.06em", opacity: 0.65 }}>YOU</span> : null}
              </span>
              <span className="r2-pl-sub" style={{ fontSize: 12, fontWeight: 600, lineHeight: 1.25, color: "var(--r2-muted)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                {it.sub}
              </span>
            </span>
            <span className="r2-display r2-num" style={{ fontSize: 24, lineHeight: 1, flex: "none", minWidth: 20, textAlign: "right" }}>
              {it.points ?? "–"}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}

/** Phone: horizontal strip of player circles with the first name under each (current one in the text colour and 800). */
export function PlayerStrip({ items, current }: { items: R2PlayerRailItem[]; current: string }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('[aria-current="page"]')?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [current]);
  return (
    <nav aria-label="Players" ref={ref} className="md:hidden r2-hscroll" style={{ display: "flex", gap: 10, margin: "0 calc(var(--r2-margin) * -1)", padding: "6px var(--r2-margin) 4px" }}>
      {items.map((it) => {
        const on = it.player.id === current;
        return (
          <Link
            key={it.player.id}
            href={href(it.player.id)}
            className="r2-pl-strip-item"
            aria-current={on ? "page" : undefined}
            style={{ flex: "none", width: 60, display: "flex", flexDirection: "column", alignItems: "center", gap: 6, textDecoration: "none" }}
          >
            <span className="r2-pl-ringed" style={{ display: "inline-flex", borderRadius: 99 }}>
              <Avatar player={it.player} size={48} />
            </span>
            <span style={{ fontSize: 11, fontWeight: on ? 800 : 600, lineHeight: 1.1, color: on ? "var(--r2-text)" : "var(--r2-muted)", maxWidth: 60, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{it.player.name}</span>
            {it.you ? <span className="r2-display" style={{ marginTop: -4, fontSize: 9, letterSpacing: "0.06em", color: "var(--r2-muted)", lineHeight: 1 }}>YOU</span> : null}
          </Link>
        );
      })}
    </nav>
  );
}
