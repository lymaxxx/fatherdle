"use client";

import React from "react";
import Link from "next/link";
import { BarChart3, Gamepad2, List, Lock, Plus, Sparkles, Trophy, Users, type LucideIcon } from "lucide-react";
import { NavTarget, dockTargets } from "./nav";
import { WRAPPED } from "@/r2/tokens";

const ICONS: Record<NavTarget["id"], LucideIcon> = {
  league: Trophy,
  feed: List,
  stats: BarChart3,
  games: Gamepad2,
  players: Users,
};

export interface DockWrapped {
  /** open = live pill (links to /test/wrapped); locked = pre-launch pill with a countdown, not tappable. */
  state: "open" | "locked";
  /** "12d 04h" (hours and minutes below 24h). */
  countdown?: string;
}

export interface DockProps {
  /** Kit/preview only: ignore the responsive breakpoint. */
  alwaysVisible?: boolean;
  active: NavTarget["id"] | null;
  firstGame: string;
  meId: string;
  onPaste: () => void;
  /** Hidden when undefined (outside the window, and on the Wrapped page itself). */
  wrapped?: DockWrapped;
}

const FLOAT_BOTTOM = "calc(var(--r2-dock-h) + env(safe-area-inset-bottom) + 10px)";

/** Phone bottom tab bar: five tabs, with the floating row (Wrapped pill, Paste FAB) above it at the right. */
export function Dock({ alwaysVisible, active, firstGame, meId, onPaste, wrapped }: DockProps) {
  const tabs = dockTargets({ firstGame, meId });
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
        <span
          style={{
            width: 56,
            height: 30,
            borderRadius: 99,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: on ? "var(--r2-lime)" : "transparent",
          }}
        >
          <Icon size={22} strokeWidth={on ? 2.25 : 1.75} aria-hidden style={{ color: on ? "var(--r2-ink)" : "var(--r2-muted)" }} />
        </span>
        {t.short}
      </Link>
    );
  };
  const pos = alwaysVisible ? "absolute" : "fixed";
  const cls = alwaysVisible ? undefined : "md:hidden";
  const pill: React.CSSProperties = {
    position: pos,
    right: "calc(var(--r2-margin) + 56px + 8px)",
    bottom: FLOAT_BOTTOM,
    zIndex: 31,
    height: 56,
    borderRadius: 99,
    boxShadow: "0 0 0 3px var(--r2-bg)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    fontFamily: "var(--r2-font-display)",
    lineHeight: 1,
    whiteSpace: "nowrap",
  };
  return (
    <>
      <nav
        className={cls}
        aria-label="Primary"
        style={{ position: pos, left: 0, right: 0, bottom: 0, zIndex: 30, background: "var(--r2-bg)", borderTop: "1px solid var(--r2-line)", paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div style={{ display: "flex", alignItems: "center", height: "calc(var(--r2-dock-h) - 1px)", padding: "0 6px", boxSizing: "border-box" }}>{tabs.map(item)}</div>
      </nav>
      {wrapped?.state === "open" ? (
        <Link href="/test/wrapped" className={cls} data-testid="r2-dock-wrapped" data-state="open" aria-label={WRAPPED.label} style={{ ...pill, width: 150, background: "var(--r2-hot)", color: "var(--r2-ink)", fontSize: 18, letterSpacing: "0.5px", textDecoration: "none" }}>
          <Sparkles size={18} aria-hidden style={{ flex: "none" }} />
          {WRAPPED.label}
        </Link>
      ) : null}
      {wrapped?.state === "locked" ? (
        <span className={cls} data-testid="r2-dock-wrapped" data-state="locked" aria-disabled style={{ ...pill, width: 176, background: "var(--r2-surface2)", color: "var(--r2-muted)", pointerEvents: "none" }}>
          <Lock size={18} aria-hidden style={{ flex: "none" }} />
          <span style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 4 }}>
            <span style={{ fontSize: 16, letterSpacing: "0.5px" }}>{WRAPPED.label}</span>
            <span style={{ fontFamily: "var(--r2-font-body)", fontSize: 11, fontWeight: 600, letterSpacing: 0 }}>opens in {wrapped.countdown}</span>
          </span>
        </span>
      ) : null}
      <button
        type="button"
        onClick={onPaste}
        aria-label="Paste result"
        className={cls}
        style={{ position: pos, right: "var(--r2-margin)", bottom: FLOAT_BOTTOM, zIndex: 31, width: 56, height: 56, borderRadius: 99, border: 0, boxShadow: "0 0 0 3px var(--r2-bg)", background: "var(--r2-lime)", color: "var(--r2-ink)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", padding: 0 }}
      >
        <Plus size={28} strokeWidth={2.25} aria-hidden />
      </button>
    </>
  );
}
