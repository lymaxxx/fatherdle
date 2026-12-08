"use client";

import React from "react";
import { Card } from "@/r2/ui/Card";
import { PlayerCircle } from "@/r2/ui/PlayerCircle";
import { playerColorOf } from "@/r2/tokens";
import type { R2PlayerRef } from "@/lib/analytics/r2/types";
import type { R2StatsBlock } from "@/lib/analytics/r2/stats-types";

export const pc = (p: Pick<R2PlayerRef, "color" | "name">) => playerColorOf({ color: p.color, slug: p.name.toLowerCase() });

/** Player circle with the right colour and the surface the circle sits on. */
export function Dot({ p, size = 32, ring }: { p: R2PlayerRef; size?: number | string; ring?: "none" | "lime" | "ink" }) {
  return <PlayerCircle initials={p.initials} color={pc(p)} size={size} ring={ring} title={p.name} />;
}

/** Heading and the one-sentence takeaway of a block. `onColour` = ink text on a coloured fill. */
export function Heading({ title, sentence, onColour, small }: { title: string; sentence?: string; onColour: boolean; small?: boolean }) {
  return (
    <div>
      <h2
        className="r2-display"
        style={{ margin: 0, fontSize: small ? 15 : "var(--r2-fs-h2)", letterSpacing: small ? "0.06em" : undefined, lineHeight: 1, textTransform: "uppercase", color: onColour ? "var(--r2-ink)" : "var(--r2-text)" }}
      >
        {title}
      </h2>
      {sentence ? (
        <p style={{ margin: "12px 0 0", fontSize: "var(--r2-fs-body)", fontWeight: 600, lineHeight: 1.35, color: onColour ? "var(--r2-ink)" : "var(--r2-text)" }}>{sentence}</p>
      ) : null}
    </div>
  );
}

/** A statistics card: heading + sentence on top, then the visual. */
export function StatCard({
  block,
  index = 0,
  children,
  oversized,
  hideSentence,
  hideHeading,
  gap = 20,
  style,
}: {
  block: R2StatsBlock;
  index?: number;
  children?: React.ReactNode;
  oversized?: boolean | "tl" | "tr" | "br";
  hideSentence?: boolean;
  hideHeading?: boolean;
  gap?: number;
  style?: React.CSSProperties;
}) {
  const colour = block.color ?? undefined;
  return (
    <Card
      color={colour}
      oversized={oversized ? (oversized === true ? "br" : oversized) : undefined}
      padding="var(--r2-st-pad)"
      className="r2-fade-up"
      style={{ ["--r2-i" as string]: index, display: "flex", flexDirection: "column", gap, minWidth: 0, ...style } as React.CSSProperties}
    >
      {hideHeading ? null : <Heading title={block.title} sentence={hideSentence ? undefined : block.sentence} onColour={!!colour} />}
      {children}
    </Card>
  );
}

/** Muted text colour that is right on both a surface and a coloured block. */
export const mutedOn = (onColour: boolean) => (onColour ? "var(--r2-ink-muted)" : "var(--r2-muted)");

/** Show the first `n` rows and a "Show all" toggle for the rest. */
export function useRows<T>(rows: T[], n: number): { shown: T[]; toggle: React.ReactNode } {
  const [all, setAll] = React.useState(false);
  const shown = all ? rows : rows.slice(0, n);
  const hidden = rows.length - n;
  const toggle =
    hidden > 0 ? (
      <button
        type="button"
        onClick={() => setAll((v) => !v)}
        style={{ alignSelf: "flex-start", border: 0, background: "transparent", color: "var(--r2-muted)", fontFamily: "var(--r2-font-body)", fontWeight: 700, fontSize: 13, cursor: "pointer", padding: "4px 0", textDecoration: "underline" }}
      >
        {all ? "Show fewer" : `Show all ${rows.length}`}
      </button>
    ) : null;
  return { shown, toggle };
}

/** Rounded pill label (game name, player tag) in a data colour. */
export function ColourPill({ color, children, display, style }: { color: string; children: React.ReactNode; display?: boolean; style?: React.CSSProperties }) {
  return (
    <span
      className="r2-st-ring"
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        height: 26,
        padding: "0 12px",
        borderRadius: 99,
        background: color,
        color: "var(--r2-ink)",
        fontFamily: display ? "var(--r2-font-display)" : "var(--r2-font-body)",
        fontWeight: display ? 400 : 800,
        fontSize: display ? 14 : 12,
        letterSpacing: display ? "0.05em" : 0,
        whiteSpace: "nowrap",
        lineHeight: 1,
        ...style,
      }}
    >
      {children}
    </span>
  );
}
