"use client";

import React, { useState } from "react";
import { Play } from "lucide-react";
import { WRAPPED } from "@/r2/tokens";
import { useShellData } from "@/r2/hooks/useShellData";
import { Sticker } from "@/r2/ui/Sticker";
import { Modal } from "@/r2/overlays/Modal";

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
  const [open, setOpen] = useState<DeckCard | null>(null);
  const first = shell.me?.name ?? "you";
  const cards: DeckCard[] = [
    { id: "you", color: "var(--r2-hot)", eyebrow: `FOR ${first.toUpperCase()}`, title: "Your Wrapped", body: "Your games, your streaks, your nemesis. 18 stories.", stories: 18, cta: "Play your year", rotate: -8 },
    { id: "group", color: "var(--r2-violet)", eyebrow: `FOR ${(shell.roomName || "the room").toUpperCase()}`, title: "The group's Wrapped", body: "Who won the year, the hardest day, and an award for everyone. 9 stories.", stories: 9, cta: "Play the group's year", rotate: 8 },
  ];
  return (
    <div data-testid="r2-wrapped" style={{ maxWidth: 960, margin: "0 auto", display: "flex", flexDirection: "column", alignItems: "center", gap: 36 }}>
      <div style={{ textAlign: "center" }}>
        <h1 className="r2-display" style={{ margin: 0, fontSize: "clamp(52px, 13vw, 120px)", lineHeight: 0.92, textTransform: "uppercase" }}>{WRAPPED.label}</h1>
        <p style={{ margin: "10px 0 0", fontSize: "var(--r2-fs-sentence)", fontWeight: 600, color: "var(--r2-muted)" }}>1 Nov – 31 Dec, the bit we wrote down</p>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 28, justifyContent: "center", width: "100%" }}>
        {cards.map((c) => (
          <section
            key={c.id}
            data-testid={`wrapped-card-${c.id}`}
            style={{ position: "relative", flex: "1 1 340px", maxWidth: 460, minHeight: 360, borderRadius: 40, padding: "28px 28px 28px", background: c.color, color: "var(--r2-ink)", display: "flex", flexDirection: "column", gap: 10 }}
          >
            <Sticker shape="burst" size={92} color="var(--r2-lime)" stroke="var(--r2-bg)" strokeWidth={5} rotate={c.rotate} corner="tr" overhang={26}>
              <span className="r2-display" style={{ fontSize: 20, lineHeight: 0.92, display: "block" }}>
                {c.stories}
                <br />
                STORIES
              </span>
            </Sticker>
            <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: "0.1em" }}>{c.eyebrow}</div>
            <h2 className="r2-display" style={{ margin: 0, fontSize: "clamp(48px, 7vw, 72px)", lineHeight: 0.92, textTransform: "uppercase", maxWidth: "88%" }}>{c.title}</h2>
            <p style={{ margin: 0, fontSize: 16, fontWeight: 700, lineHeight: 1.35 }}>{c.body}</p>
            <button type="button" className="r2-btn r2-btn-ink" style={{ marginTop: "auto", alignSelf: "flex-start", color: "var(--r2-lime)", height: 52 }} onClick={() => setOpen(c)}>
              <Play size={16} aria-hidden /> {c.cta}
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
