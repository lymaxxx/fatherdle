"use client";

import React, { useEffect, useRef } from "react";
import Link from "next/link";
import { GameIcon } from "@/r2/ui/GameIcon";
import { panelColorOf } from "@/lib/analytics/r2/colors";
import type { R2GameRailItem } from "@/lib/analytics/r2/game-types";

const gameHref = (slug: string) => `/test/games/${slug}`;

function Heading({ children }: { children: string }) {
  return (
    <div className="r2-display" style={{ fontSize: 12, letterSpacing: "0.08em", color: "var(--r2-muted)", padding: "2px 10px 6px" }}>
      {children}
    </div>
  );
}

/** Desktop: sticky list of games (icon, name, today's status) with the not-tracked ones dimmed underneath. */
export function GameRail({ active, off, selected }: { active: R2GameRailItem[]; off: R2GameRailItem[]; selected: string }) {
  return (
    <nav
      aria-label="Games"
      className="max-md:hidden"
      style={{ position: "sticky", top: "calc(var(--r2-header-h) + 16px)", alignSelf: "start", display: "flex", flexDirection: "column", gap: 4, maxHeight: "calc(100vh - var(--r2-header-h) - 32px)", overflowY: "auto", scrollbarWidth: "none" }}
    >
      <Heading>GAMES</Heading>
      {active.map((g) => (
        <Link
          key={g.slug}
          href={gameHref(g.slug)}
          className="r2-game-item"
          aria-current={g.slug === selected ? "page" : undefined}
          data-testid="r2-game-item"
          style={{ "--c": panelColorOf(g.slug), display: "flex", alignItems: "center", gap: 10, height: 48, padding: "0 10px", borderRadius: 14, textDecoration: "none", color: "var(--r2-text)", flex: "none", transition: "background var(--r2-t-fast) var(--r2-ease-out)" } as React.CSSProperties}
        >
          <GameIcon slug={g.slug} size={30} />
          <span style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
            <span style={{ fontSize: 14, fontWeight: 700, lineHeight: 1.25, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{g.name}</span>
            <span style={{ fontSize: 12, fontWeight: 600, lineHeight: 1.25, color: "var(--r2-muted)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{g.sub}</span>
          </span>
        </Link>
      ))}
      {off.length ? <Heading>NOT TRACKED</Heading> : null}
      {off.map((g) => (
        <Link
          key={g.slug}
          href={gameHref(g.slug)}
          className="r2-game-item"
          aria-current={g.slug === selected ? "page" : undefined}
          data-testid="r2-game-item-off"
          style={{ "--c": panelColorOf(g.slug), display: "flex", alignItems: "center", gap: 10, height: 44, padding: "0 10px", borderRadius: 14, textDecoration: "none", color: "var(--r2-text)", flex: "none", opacity: g.slug === selected ? 1 : 0.5 } as React.CSSProperties}
        >
          <GameIcon slug={g.slug} size={30} />
          <span style={{ fontSize: 14, fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{g.name}</span>
        </Link>
      ))}
    </nav>
  );
}

/** Phone: horizontal strip of game icons with the title under each (active one in the text colour and 800). */
export function GameStrip({ active, off, selected }: { active: R2GameRailItem[]; off: R2GameRailItem[]; selected: string }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('[aria-current="page"]')?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [selected]);
  const items = [...active.map((g) => ({ g, off: false })), ...off.map((g) => ({ g, off: true }))];
  return (
    <nav aria-label="Games" ref={ref} className="md:hidden r2-hscroll" style={{ display: "flex", gap: 8, margin: "0 calc(var(--r2-margin) * -1)", padding: "4px var(--r2-margin) 2px" }}>
      {items.map(({ g, off: isOff }) => {
        const isActive = g.slug === selected;
        return (
          <Link
            key={g.slug}
            href={gameHref(g.slug)}
            className="r2-game-strip-item"
            aria-current={isActive ? "page" : undefined}
            style={{ "--c": panelColorOf(g.slug), flex: "none", width: 64, display: "flex", flexDirection: "column", alignItems: "center", gap: 4, textDecoration: "none", opacity: isOff && !isActive ? 0.45 : 1 } as React.CSSProperties}
          >
            <span className="r2-game-ringed" style={{ display: "inline-flex" }}>
              <GameIcon slug={g.slug} size={48} />
            </span>
            <span style={{ fontSize: 10, fontWeight: isActive ? 800 : 600, lineHeight: 1.1, color: isActive ? "var(--r2-text)" : "var(--r2-muted)", maxWidth: 64, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{g.short}</span>
          </Link>
        );
      })}
    </nav>
  );
}
