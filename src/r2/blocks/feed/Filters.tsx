"use client";

import React, { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import type { R2Feed } from "@/lib/analytics/r2/types";

export interface FeedFilter {
  game: string | null;
  player: string | null;
}

const TOP = 3;

function FilterPill({ active, children, onClick, caret, label }: { active?: boolean; children: React.ReactNode; onClick: () => void; caret?: boolean; label?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="r2-hit"
      aria-pressed={caret ? undefined : !!active}
      aria-label={label}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        height: 38,
        padding: "0 16px",
        borderRadius: 99,
        flex: "none",
        fontFamily: "var(--r2-font-body)",
        fontSize: 14,
        fontWeight: 700,
        whiteSpace: "nowrap",
        cursor: "pointer",
        border: active ? "1.5px solid var(--r2-text)" : "1.5px solid var(--r2-line)",
        background: active ? "var(--r2-text)" : "transparent",
        color: active ? "var(--r2-bg)" : "var(--r2-text)",
        transition: "background var(--r2-t-fast) var(--r2-ease-out), color var(--r2-t-fast) var(--r2-ease-out)",
      }}
    >
      {children}
    </button>
  );
}

function Pop({ children, align = "right" }: { children: React.ReactNode; align?: "left" | "right" }) {
  return (
    <div
      role="menu"
      className="r2-popover"
      style={{ position: "absolute", top: 44, [align]: 0, zIndex: 40, minWidth: 200, maxHeight: 320, overflowY: "auto", padding: 8, borderRadius: 16, background: "var(--r2-surface)", border: "1px solid var(--r2-line)", boxShadow: "0 12px 40px rgba(0,0,0,0.35)" }}
    >
      {children}
    </div>
  );
}

const row: React.CSSProperties = { display: "flex", alignItems: "center", gap: 10, width: "100%", padding: "9px 12px", borderRadius: 10, border: 0, background: "transparent", color: "var(--r2-text)", fontFamily: "var(--r2-font-body)", fontSize: 14, fontWeight: 600, cursor: "pointer", textAlign: "left" };

function useClose(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && close();
    const k = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("mousedown", h);
    document.addEventListener("keydown", k);
    return () => {
      document.removeEventListener("mousedown", h);
      document.removeEventListener("keydown", k);
    };
  }, [open, close]);
  return ref;
}

/** Phone pill labels: unambiguous short names for the long ones. */
const SHORT: Record<string, string> = {
  connections: "Conn.",
  flagcognito: "Flagco",
  wordishingrilliontapdle: "Wordish",
  whenography: "When.",
  catfishing: "Catfish",
  flagments: "Flagm.",
  geocrumble: "Geocrum.",
  paintswirl: "PaintS.",
};
const shortName = (slug: string, n: string) => SHORT[slug] ?? (n.length > 9 ? `${n.slice(0, 5)}.` : n);

/** All games, the day's top games, "+N" for the rest, and an Everyone dropdown. */
export function FeedFilters({ feed, value, onChange }: { feed: R2Feed; value: FeedFilter; onChange: (f: FeedFilter) => void }) {
  const [moreOpen, setMore] = useState(false);
  const [whoOpen, setWho] = useState(false);
  const moreRef = useClose(moreOpen, () => setMore(false));
  const whoRef = useClose(whoOpen, () => setWho(false));
  const top = feed.games.slice(0, TOP);
  const rest = feed.games.slice(TOP);
  // A game picked from the overflow list stays visible as an active pill.
  const picked = value.game && !top.some((g) => g.slug === value.game) ? feed.games.find((g) => g.slug === value.game) : undefined;
  const who = feed.players.find((p) => p.id === value.player);
  return (
    <div style={{ display: "flex", gap: 8, alignItems: "center" }} data-testid="r2-feed-filters">
      <FilterPill active={!value.game} onClick={() => onChange({ ...value, game: null })}>
        <span className="max-md:hidden">All games</span>
        <span className="md:hidden">All</span>
      </FilterPill>
      {(picked ? [...top.slice(0, TOP - 1), picked] : top).map((g) => (
        <FilterPill key={g.slug} active={value.game === g.slug} onClick={() => onChange({ ...value, game: value.game === g.slug ? null : g.slug })}>
          <span className="max-md:hidden">{g.name}</span>
          <span className="md:hidden">{shortName(g.slug, g.name)}</span>
        </FilterPill>
      ))}
      {rest.length > (picked ? 1 : 0) ? (
        <div ref={moreRef} style={{ position: "relative", flex: "none" }}>
          <FilterPill onClick={() => setMore((o) => !o)} caret label={`${rest.length} more games`}>
            +{rest.length - (picked ? 1 : 0)}
          </FilterPill>
          {moreOpen ? (
            <Pop>
              {rest
                .filter((g) => g.slug !== picked?.slug)
                .map((g) => (
                  <button
                    key={g.slug}
                    type="button"
                    role="menuitem"
                    style={row}
                    onClick={() => {
                      onChange({ ...value, game: g.slug });
                      setMore(false);
                    }}
                  >
                    <span style={{ width: 10, height: 10, borderRadius: 99, background: g.color }} />
                    <span style={{ flex: 1 }}>{g.name}</span>
                    <span style={{ color: "var(--r2-muted)", fontWeight: 500 }}>{g.count}</span>
                  </button>
                ))}
            </Pop>
          ) : null}
        </div>
      ) : null}
      <div ref={whoRef} style={{ position: "relative", flex: "none" }} className="max-md:hidden">
        <FilterPill onClick={() => setWho((o) => !o)} caret active={!!who}>
          {who ? who.name : "Everyone"}
          <ChevronDown size={14} aria-hidden />
        </FilterPill>
        {whoOpen ? (
          <Pop>
            <button type="button" role="menuitem" style={row} onClick={() => { onChange({ ...value, player: null }); setWho(false); }}>
              <span style={{ flex: 1 }}>Everyone</span>
            </button>
            {feed.players.map((p) => (
              <button key={p.id} type="button" role="menuitem" style={row} onClick={() => { onChange({ ...value, player: p.id }); setWho(false); }}>
                <span style={{ width: 10, height: 10, borderRadius: 99, background: p.color }} />
                <span style={{ flex: 1 }}>{p.name}</span>
                <span style={{ color: "var(--r2-muted)", fontWeight: 500 }}>{p.count}</span>
              </button>
            ))}
          </Pop>
        ) : null}
      </div>
    </div>
  );
}
