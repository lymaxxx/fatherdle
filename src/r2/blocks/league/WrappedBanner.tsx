"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Lock } from "lucide-react";
import { Sticker } from "@/r2/ui/Sticker";
import { useShellData } from "@/r2/hooks/useShellData";
import { useWrapped } from "@/r2/hooks/useWrapped";
import { WRAPPED } from "@/r2/tokens";

/**
 * Phone-only Wrapped entry at the top of League. Same visibility/seen/preview logic as the desktop header pill
 * (useWrapped): open + unseen = big hot card, seen = quiet row, locked = dashed teaser, otherwise nothing.
 */
export function WrappedBanner() {
  const shell = useShellData();
  const w = useWrapped(shell.todayDate);
  if (w.visibility === "hidden") return null;

  if (w.visibility === "locked") {
    return (
      <div className="md:hidden" data-testid="r2-wrapped-banner" data-state="locked" style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 44, padding: "0 16px", marginBottom: 20, borderRadius: 99, border: "1.5px dashed var(--r2-muted)", color: "var(--r2-muted)", fontSize: 14, fontWeight: 600 }}>
        <Lock size={16} aria-hidden style={{ flex: "none" }} />
        <span>
          Wrapped &rsquo;26 opens in <b className="r2-num" style={{ fontWeight: 800 }}>{w.countdown}</b>
        </span>
      </div>
    );
  }

  if (w.seen && !w.force) {
    return (
      <Link href="/test/wrapped" className="md:hidden" data-testid="r2-wrapped-banner" data-state="seen" style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 44, padding: "0 16px", marginBottom: 20, borderRadius: 99, background: "var(--r2-surface2)", color: "var(--r2-text)", textDecoration: "none", fontSize: 14, fontWeight: 700 }}>
        <span className="r2-display" style={{ fontSize: 15, letterSpacing: "0.5px" }}>{WRAPPED.label}</span>
        <span style={{ flex: 1, minWidth: 0, color: "var(--r2-muted)", fontWeight: 600 }}>Your year, again</span>
        <ArrowRight size={18} aria-hidden />
      </Link>
    );
  }

  return (
    <div className="md:hidden" data-testid="r2-wrapped-banner" data-state="open" style={{ position: "relative", marginBottom: 28, background: "var(--r2-hot)", color: "var(--r2-ink)", borderRadius: 24, padding: "22px 20px 20px", display: "flex", flexDirection: "column", gap: 10 }}>
      <Sticker size={64} shape="burst" color="var(--r2-lime)" stroke="var(--r2-bg)" strokeWidth={4} rotate={12} corner="tr" overhang={10} title="New">
        <span className="r2-display" style={{ fontSize: 16, lineHeight: 1 }}>NEW</span>
      </Sticker>
      <div className="r2-display" style={{ fontSize: 40, lineHeight: 0.95, paddingRight: 36 }}>{WRAPPED.label}</div>
      <p style={{ margin: 0, fontSize: 16, fontWeight: 700, lineHeight: 1.25, paddingRight: 28 }}>Your year of puzzles, in numbers, streaks and bragging rights.</p>
      <Link href="/test/wrapped" style={{ alignSelf: "flex-start", marginTop: 6, display: "inline-flex", alignItems: "center", gap: 8, height: 44, padding: "0 20px", borderRadius: 99, background: "var(--r2-ink)", color: "var(--r2-lime)", textDecoration: "none", fontWeight: 700, fontSize: 15 }}>
        Play your year <ArrowRight size={16} aria-hidden />
      </Link>
    </div>
  );
}
