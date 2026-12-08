"use client";

import React from "react";
import Link from "next/link";
import { ChevronsUpDown, ClipboardPaste } from "lucide-react";
import { Logo } from "./Logo";
import { Pill } from "./Pill";
import { WrappedPill, type WrappedPillState } from "./WrappedPill";
import { AvatarMenu } from "./AvatarMenu";
import { NavTarget, navTargets } from "./nav";

export interface HeaderProps {
  /** Kit/preview only: ignore the responsive breakpoint. */
  alwaysVisible?: boolean;
  roomName: string;
  /** Which tab is filled; null = none (Wrapped page etc.). */
  active: NavTarget["id"] | null;
  firstGame: string;
  meId: string;
  meInitial: string;
  meColor: string;
  meName?: string;
  /** Hidden when undefined (outside the Wrapped window). */
  wrapped?: { state: WrappedPillState; countdown?: string };
  /** Receives the chip so the desktop switcher can hang from it. */
  onRoomClick: (chip: HTMLElement) => void;
  /** Opens the paste modal. */
  onPaste: () => void;
}

/** Desktop header (>= 768px): logo, room chip, tabs, Paste result, avatar. 76px high, 48px margins. */
export function Header({ alwaysVisible, roomName, active, firstGame, meId, meInitial, meColor, meName, wrapped, onRoomClick, onPaste }: HeaderProps) {
  const tabs = navTargets({ firstGame, meId });
  return (
    <header
      className={alwaysVisible ? undefined : "max-md:hidden"}
      style={{ height: "var(--r2-header-h)", borderBottom: "1px solid var(--r2-line)", background: "var(--r2-bg)", position: "sticky", top: 0, zIndex: 30 }}
    >
      <div style={{ maxWidth: 1440, margin: "0 auto", height: "100%", padding: "0 var(--r2-margin)", display: "flex", alignItems: "center", gap: 20 }}>
        <Link href="/test" aria-label="Puzzleague home" style={{ height: 44, display: "flex", alignItems: "center", color: "var(--r2-text)" }}>
          <Logo />
        </Link>
        <button
          type="button"
          onClick={(e) => onRoomClick(e.currentTarget)}
          data-testid="r2-room-chip"
          className="r2-hit"
          aria-label={`Switch room, ${roomName || "Room"}`}
          style={{ height: 36, display: "inline-flex", alignItems: "center", gap: 6, padding: "0 10px 0 14px", borderRadius: 99, border: 0, background: "var(--r2-surface)", color: "var(--r2-text)", fontWeight: 600, fontSize: 14, cursor: "pointer" }}
        >
          {roomName || "Room"}
          <ChevronsUpDown size={14} color="var(--r2-muted)" aria-hidden />
        </button>
        <nav aria-label="Primary" style={{ flex: 1, display: "flex", justifyContent: "center", alignItems: "center", gap: 4 }}>
          {wrapped ? (
            <>
              <WrappedPill state={wrapped.state} countdown={wrapped.countdown} />
              <span aria-hidden style={{ width: 16, height: 36, display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
                <span style={{ width: 4, height: 4, borderRadius: 99, background: "var(--r2-muted)", opacity: 0.5 }} />
              </span>
            </>
          ) : null}
          {tabs.map((t) => (
            <Pill key={t.id} href={t.href} active={active === t.id}>
              {t.label}
            </Pill>
          ))}
        </nav>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <button
            type="button"
            onClick={onPaste}
            style={{ height: 44, display: "inline-flex", alignItems: "center", gap: 8, padding: "0 18px", borderRadius: 99, border: 0, background: "var(--r2-lime)", color: "var(--r2-ink)", fontWeight: 700, fontSize: 14, cursor: "pointer" }}
          >
            <ClipboardPaste size={16} aria-hidden />
            Paste result
          </button>
          <AvatarMenu initial={meInitial} color={meColor} name={meName} />
        </div>
      </div>
    </header>
  );
}
