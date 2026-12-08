"use client";

import React from "react";
import { ClipboardPaste, UserPlus } from "lucide-react";
import { PlayerCircle } from "@/r2/ui/PlayerCircle";
import { SectionHeading } from "@/r2/ui/SectionHeading";
import { playerColorOf } from "@/r2/tokens";
import type { R2League } from "@/lib/analytics/r2/types";

/** New room, nothing posted: a quiet NOTHING YET, the room code, invite and paste. */
export function EmptyRoom({ league, onInvite, onPaste, copied }: { league: R2League; onInvite: () => void; onPaste: () => void; copied: boolean }) {
  return (
    <div data-testid="r2-empty-room">
      <div
        className="r2-display"
        aria-hidden
        style={{ fontSize: "clamp(72px, 15.5vw, 260px)", lineHeight: 0.9, textTransform: "uppercase", color: "var(--r2-line)", marginTop: 28 }}
      >
        Nothing yet
      </div>
      <h2 className="sr-only">Nothing yet</h2>
      <p style={{ margin: "22px 0 0", maxWidth: 640, fontSize: "var(--r2-fs-sentence)", fontWeight: 600, lineHeight: 1.25 }}>
        Invite your league, then paste the first result. The table starts with the first counted game.
      </p>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 24 }}>
        <div style={{ display: "inline-flex", alignItems: "center", gap: 14, height: 64, padding: "0 24px", borderRadius: 99, background: "var(--r2-surface)" }}>
          <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.1em", color: "var(--r2-muted)" }}>ROOM</span>
          <span className="r2-display" style={{ fontSize: 40, lineHeight: 1, letterSpacing: "0.04em" }}>
            {league.room.code}
          </span>
        </div>
        <button type="button" onClick={onInvite} style={{ display: "inline-flex", alignItems: "center", gap: 8, height: 58, alignSelf: "center", padding: "0 24px", borderRadius: 99, border: "2px solid var(--r2-text)", background: "transparent", color: "var(--r2-text)", fontWeight: 700, fontSize: 16, cursor: "pointer" }}>
          <UserPlus size={18} aria-hidden /> {copied ? "Link copied" : "Copy invite link"}
        </button>
        <button type="button" onClick={onPaste} className="r2-paste-first" style={{ display: "inline-flex", alignItems: "center", gap: 8, height: 58, alignSelf: "center", padding: "0 24px", borderRadius: 99, border: 0, fontWeight: 700, fontSize: 16, cursor: "pointer" }}>
          <ClipboardPaste size={18} aria-hidden /> Paste first result
        </button>
      </div>
      {league.players.length > 0 ? (
        <section className="r2-bleed" style={{ marginTop: "var(--r2-section-gap)", paddingTop: "var(--r2-section-gap)", borderTop: "1px solid var(--r2-line)" }}>
          <SectionHeading sentence={`${league.players.length} ${league.players.length === 1 ? "player" : "players"} joined · ${league.room.gameCount} games tracked`}>In this room</SectionHeading>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 16 }}>
            {league.players.map((p) => (
              <span key={p.id} style={{ display: "inline-flex", alignItems: "center", gap: 10, height: 40, padding: "0 16px 0 4px", borderRadius: 99, background: "var(--r2-surface)", fontSize: 14, fontWeight: 600 }}>
                <PlayerCircle initials={p.initials} color={playerColorOf({ color: p.color, slug: p.name.toLowerCase() })} size={32} />
                {p.name}
              </span>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
