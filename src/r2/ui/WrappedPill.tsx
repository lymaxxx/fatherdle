"use client";

import React from "react";
import Link from "next/link";
import { Lock } from "lucide-react";
import { Sticker } from "./Sticker";
import { WRAPPED } from "@/r2/tokens";

export type WrappedPillState = "locked" | "open" | "seen" | "active";

export interface WrappedPillProps {
  /** locked = dashed teaser with countdown; open = hot fill + star (not seen); seen = quiet; active = on the Wrapped page (2px outline). */
  state: WrappedPillState;
  /** e.g. "6D 14H" for the locked state. */
  countdown?: string;
  href?: string;
  className?: string;
}

/** Header "WRAPPED '26" pill (handover: pill-states). */
export function WrappedPill({ state, countdown, href = "/test/wrapped", className }: WrappedPillProps) {
  const base: React.CSSProperties = {
    position: "relative",
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
    height: 36,
    padding: "0 14px",
    borderRadius: 99,
    fontFamily: "var(--r2-font-display)",
    fontSize: 14,
    letterSpacing: "0.5px",
    whiteSpace: "nowrap",
    lineHeight: 1,
  };
  const style: Record<WrappedPillState, React.CSSProperties> = {
    locked: { ...base, border: "1.5px dashed var(--r2-muted)", color: "var(--r2-muted)", pointerEvents: "none" },
    open: { ...base, background: "var(--r2-hot)", color: "var(--r2-ink)" },
    seen: { ...base, background: "var(--r2-surface2)", color: "var(--r2-text)" },
    active: { ...base, background: "var(--r2-hot)", color: "var(--r2-ink)", boxShadow: "0 0 0 2px var(--r2-bg), 0 0 0 4px var(--r2-text)" },
  };
  const label = state === "locked" ? `${WRAPPED.label}${countdown ? ` · ${countdown}` : ""}` : WRAPPED.label;
  const inner = (
    <>
      {state === "locked" ? <Lock size={14} aria-hidden /> : null}
      {label}
      {state === "open" ? (
        <Sticker shape="burst" size={24} color="var(--r2-lime)" strokeWidth={2} corner="tr" overhang={10} style={{ right: -2 }} />
      ) : null}
    </>
  );
  if (state === "locked")
    return (
      <span className={className} style={style.locked} aria-disabled title="Opens Dec 31">
        {inner}
      </span>
    );
  return (
    <Link href={href} className={className} style={style[state]} aria-current={state === "active" ? "page" : undefined}>
      {inner}
    </Link>
  );
}
