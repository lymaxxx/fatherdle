"use client";

import React, { useEffect, useRef, useState } from "react";
import { Play } from "lucide-react";
import { useShellData } from "@/r2/hooks/useShellData";
import { Sticker } from "@/r2/ui/Sticker";
import { Modal } from "@/r2/overlays/Modal";
import { useWrapped } from "@/r2/hooks/useWrapped";

interface DeckCard {
  id: "you" | "group";
  color: string;
  eyebrow: string;
  title: string;
  body: string;
  stories: number;
  cta: string;
  rotate: number;
}

/** Wrapped '26 landing: two deck cards. The story decks are not built yet, so each card opens a "coming soon" state. */
export function WrappedLanding() {
  const shell = useShellData();
  // Same visibility helper as the dock pill; ?wrapped=1 forces it open.
  const live = useWrapped(shell.todayDate).visibility === "open";
  const [open, setOpen] = useState<DeckCard | null>(null);
  const first = shell.me?.name ?? "you";
  const mesh = useRef<HTMLDivElement>(null);
  // Pause the glow rotation while the tab is hidden.
  useEffect(() => {
    const sync = () => mesh.current?.setAttribute("data-paused", String(document.hidden));
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, []);
  const cards: DeckCard[] = [
    { id: "you", color: "var(--r2-hot)", eyebrow: `FOR ${first.toUpperCase()}`, title: "Your Wrapped", body: "Your games, your streaks, your nemesis. 18 stories.", stories: 18, cta: "Play your year", rotate: -8 },
    { id: "group", color: "var(--r2-violet)", eyebrow: `FOR ${(shell.roomName || "the room").toUpperCase()}`, title: "The group's Wrapped", body: "Who won the year, the hardest day, and an award for everyone. 9 stories.", stories: 9, cta: "Play the group's year", rotate: 8 },
  ];
  return (
    <div data-testid="r2-wrapped" style={{ position: "relative", zIndex: 1, maxWidth: 960, margin: "0 auto", display: "flex", flexDirection: "column", alignItems: "center", gap: "var(--r2-stack-gap)" }}>
      <div ref={mesh} className="r2-wmesh" aria-hidden style={{ position: "fixed", inset: 0, zIndex: 0, pointerEvents: "none" }} />
      <div className="r2-wtitle" style={{ position: "relative" }}>
        <div className="r2-display" style={{ fontSize: "clamp(18px, 2.4vw, 28px)", lineHeight: 1, letterSpacing: "0.3em", marginRight: "-0.3em", textTransform: "uppercase", color: "#F6F3EA" }}>
          Puzzleague
        </div>
        <h1 className="r2-display" style={{ margin: "6px 0 0", fontSize: "clamp(64px, 9vw, 120px)", lineHeight: 0.9, textTransform: "uppercase", color: "#F6F3EA" }}>
          Wrapped &rsquo;26
        </h1>
        <p style={{ margin: "var(--r2-title-gap) 0 0", fontSize: "var(--r2-fs-page-sub)", fontWeight: 600, lineHeight: 1.2, color: "#BDB8AC" }}>1 Nov &ndash; 31 Dec &middot; your year in puzzles</p>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "stretch", gap: 28, justifyContent: "center", width: "100%" }}>
        {cards.map((c) => (
          <section
            key={c.id}
            data-testid={`wrapped-card-${c.id}`}
            className="r2-wcard"
            style={{ position: "relative", flex: "1 1 340px", maxWidth: 460, minHeight: 360, alignSelf: "stretch", border: "2px solid var(--r2-ink)", padding: "28px 28px 28px", background: c.color, color: "var(--r2-ink)", display: "flex", flexDirection: "column", gap: 10 }}
          >
            <span className="max-md:hidden">
              <Sticker shape="burst" size={92} color="var(--r2-lime)" stroke="var(--r2-bg)" strokeWidth={5} rotate={c.rotate} corner="tr" overhang={26}>
                <span className="r2-display" style={{ fontSize: 20, lineHeight: 0.92, display: "block" }}>
                  {c.stories}
                  <br />
                  STORIES
                </span>
              </Sticker>
            </span>
            <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: "0.1em" }}>{c.eyebrow}</div>
            <h2 className="r2-display" style={{ margin: 0, fontSize: "clamp(32px, 4.2vw, 56px)", lineHeight: 0.92, textTransform: "uppercase", maxWidth: "92%" }}>{c.title}</h2>
            <p style={{ margin: 0, fontSize: 16, fontWeight: 700, lineHeight: 1.35 }}>{c.body}</p>
            <button
              type="button"
              className="r2-btn r2-btn-ink r2-wcard-cta"
              disabled={!live}
              style={{ marginTop: "auto", color: "var(--r2-lime)", height: 52, opacity: live ? 1 : 0.6 }}
              onClick={() => setOpen(c)}
            >
              <Play size={16} aria-hidden /> {live ? c.cta : "Opens 25 Dec"}
            </button>
          </section>
        ))}
      </div>
      <Modal open={Boolean(open)} onClose={() => setOpen(null)} label="Coming soon" title="Coming soon" width={440} testId="wrapped-soon">
        <p style={{ margin: "0 0 20px", fontSize: 15, lineHeight: 1.45, color: "var(--r2-muted)" }}>
          {open?.id === "you" ? "Your story deck" : "The group's story deck"} isn&apos;t ready yet. Keep pasting results and it will be worth the wait.
        </p>
        <div style={{ display: "flex", justifyContent: "flex-end" }}>
          <button type="button" data-autofocus className="r2-btn r2-btn-lime" onClick={() => setOpen(null)}>Got it</button>
        </div>
      </Modal>
    </div>
  );
}
