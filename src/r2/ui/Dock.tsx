"use client";

import React from "react";
import Link from "next/link";
import { BarChart3, Gamepad2, List, Plus, Trophy, Users, type LucideIcon } from "lucide-react";
import { NavTarget, navTargets } from "./nav";

const ICONS: Record<NavTarget["id"], LucideIcon> = {
  league: Trophy,
  feed: List,
  stats: BarChart3,
  games: Gamepad2,
  players: Users,
};

export interface DockProps {
  /** Kit/preview only: ignore the responsive breakpoint. */
  alwaysVisible?: boolean;
  active: NavTarget["id"] | null;
  firstGame: string;
  meId: string;
  onPaste: () => void;
}

/** Phone bottom tab bar: all 5 tabs, with the Paste FAB floating bottom-right above the bar. */
export function Dock({ alwaysVisible, active, firstGame, meId, onPaste }: DockProps) {
  const tabs = navTargets({ firstGame, meId });
  const item = (t: NavTarget) => {
    const Icon = ICONS[t.id];
    const on = active === t.id;
    return (
      <Link
        key={t.id}
        href={t.href}
        aria-current={on ? "page" : undefined}
        style={{ flex: "1 1 0", minWidth: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 3, height: 56, color: on ? "var(--r2-text)" : "var(--r2-muted)", fontSize: 11, fontWeight: on ? 800 : 600 }}
      >
        <Icon size={22} strokeWidth={on ? 2.25 : 1.75} aria-hidden />
        {t.short}
      </Link>
    );
  };
  const pos = alwaysVisible ? "absolute" : "fixed";
  return (
    <>
      <nav
        className={alwaysVisible ? undefined : "md:hidden"}
        aria-label="Primary"
        style={{ position: pos, left: 0, right: 0, bottom: 0, zIndex: 30, background: "var(--r2-bg)", borderTop: "1px solid var(--r2-line)", paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div style={{ display: "flex", alignItems: "center", height: "calc(var(--r2-dock-h) - 1px)", padding: "0 6px", boxSizing: "border-box" }}>{tabs.map(item)}</div>
      </nav>
      <button
        type="button"
        onClick={onPaste}
        aria-label="Paste result"
        className={alwaysVisible ? undefined : "md:hidden"}
        style={{ position: pos, right: "var(--r2-margin)", bottom: "calc(var(--r2-dock-h) + env(safe-area-inset-bottom) + 12px)", zIndex: 31, width: 56, height: 56, borderRadius: 99, border: 0, boxShadow: "0 0 0 4px var(--r2-bg)", background: "var(--r2-lime)", color: "var(--r2-ink)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", padding: 0 }}
      >
        <Plus size={28} strokeWidth={2.25} aria-hidden />
      </button>
    </>
  );
}
