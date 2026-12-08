"use client";

import React from "react";
import Link from "next/link";
import { ChevronsUpDown } from "lucide-react";
import { Logo } from "./Logo";
import { AvatarMenu } from "./AvatarMenu";

export interface PhoneBarProps {
  /** Kit/preview only: ignore the responsive breakpoint. */
  alwaysVisible?: boolean;
  roomName: string;
  meInitial: string;
  meColor: string;
  meName?: string;
  /** Receives the chip so the desktop switcher can hang from it. */
  onRoomClick: (chip: HTMLElement) => void;
}

/** Phone top bar (< 768px): logo left, room chip + avatar right. */
export function PhoneBar({ alwaysVisible, roomName, meInitial, meColor, meName, onRoomClick }: PhoneBarProps) {
  return (
    <header className={alwaysVisible ? undefined : "md:hidden"} style={{ height: "var(--r2-phonebar-h)", display: "flex", alignItems: "center", padding: "0 var(--r2-margin)", background: "var(--r2-bg)", position: "sticky", top: 0, zIndex: 30 }}>
      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        <Link href="/test" aria-label="Puzzleague home" style={{ color: "var(--r2-text)", display: "flex" }}>
          <Logo small />
        </Link>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <button
            type="button"
            onClick={(e) => onRoomClick(e.currentTarget)}
            data-testid="r2-room-chip"
            className="r2-hit"
            aria-label={`Switch room, ${roomName || "Room"}`}
            style={{ height: 36, display: "inline-flex", alignItems: "center", gap: 6, padding: "0 10px 0 14px", borderRadius: 99, border: 0, background: "var(--r2-surface)", color: "var(--r2-text)", fontWeight: 600, fontSize: 14, cursor: "pointer", maxWidth: 160 }}
          >
            <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{roomName || "Room"}</span>
            <ChevronsUpDown size={14} color="var(--r2-muted)" aria-hidden />
          </button>
          <AvatarMenu initial={meInitial} color={meColor} size={36} name={meName} />
        </div>
      </div>
    </header>
  );
}
