"use client";

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowUpRight, Ban, Play, Share2 } from "lucide-react";
import { GAMES } from "@/lib/constants";
import { Card } from "@/r2/ui/Card";
import { GameIcon } from "@/r2/ui/GameIcon";
import type { R2GamePage, R2GameRing } from "@/lib/analytics/r2/game-types";

/**
 * Anton title that shrinks to fit its box, and falls back to the short name when even that is too small.
 * Both names are measured in hidden full-size clones, so the measurement never depends on the scale applied to the
 * visible title; the fit re-runs only when the box width really changes, and again once the fonts have loaded.
 */
export function FitTitle({ name, short, color, upper = true }: { name: string; short: string; color?: string; upper?: boolean }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const nameRef = useRef<HTMLSpanElement>(null);
  const shortRef = useRef<HTMLSpanElement>(null);
  const lastWidth = useRef(-1);
  const [fit, setFit] = useState<{ useShort: boolean; scale: number }>({ useShort: false, scale: 1 });
  const hasShort = !!short && short.toLowerCase() !== name.toLowerCase();

  const recompute = useCallback(() => {
    const box = boxRef.current;
    const nameEl = nameRef.current;
    if (!box || !nameEl) return;
    const avail = box.clientWidth;
    if (avail <= 0) return;
    lastWidth.current = avail;
    const wName = nameEl.offsetWidth;
    const scaleOf = (w: number) => (w > avail && w > 0 ? avail / w : 1);
    let next = { useShort: false, scale: scaleOf(wName) };
    const shortEl = shortRef.current;
    if (next.scale < 0.58 && hasShort && shortEl) next = { useShort: true, scale: scaleOf(shortEl.offsetWidth) };
    setFit((f) => (f.useShort === next.useShort && Math.abs(f.scale - next.scale) < 0.001 ? f : next));
  }, [hasShort]);

  useLayoutEffect(() => {
    recompute();
  }, [recompute, name, short]);

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const ro = new ResizeObserver(() => {
      if (box.clientWidth !== lastWidth.current) recompute();
    });
    ro.observe(box);
    let live = true;
    void document.fonts?.ready.then(() => {
      if (live) recompute();
    });
    return () => {
      live = false;
      ro.disconnect();
    };
  }, [recompute]);

  const text = fit.useShort ? short : name;
  const ghost: React.CSSProperties = { position: "absolute", left: 0, top: 0, visibility: "hidden", pointerEvents: "none", whiteSpace: "nowrap", lineHeight: 0.92, textTransform: upper ? "uppercase" : "none", fontSize: "var(--r2-game-title)" };
  return (
    <div ref={boxRef} style={{ position: "relative", minWidth: 0, flex: 1, overflow: "hidden", paddingTop: 2 }}>
      <h1
        className="r2-display"
        style={{ margin: 0, lineHeight: 0.92, textTransform: upper ? "uppercase" : "none", color: color ?? "var(--r2-ink)", whiteSpace: "nowrap", fontSize: `calc(var(--r2-game-title) * ${fit.scale.toFixed(4)})` }}
      >
        <span style={{ display: "inline-block", fontSize: "inherit" }} data-fit-text>
          {text}
        </span>
      </h1>
      <span ref={nameRef} aria-hidden className="r2-display" style={ghost}>
        {name}
      </span>
      {hasShort ? (
        <span ref={shortRef} aria-hidden className="r2-display" style={ghost}>
          {short}
        </span>
      ) : null}
    </div>
  );
}

function sectorPath(cx: number, cy: number, r0: number, r1: number, a0: number, a1: number): string {
  const pt = (r: number, a: number) => `${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`;
  const large = a1 - a0 > Math.PI ? 1 : 0;
  return `M${pt(r1, a0)}A${r1} ${r1} 0 ${large} 1 ${pt(r1, a1)}L${pt(r0, a1)}A${r0} ${r0} 0 ${large} 0 ${pt(r0, a0)}Z`;
}

/** Win share donut drawn in ink on the hero: every arc has an ink stroke, the leader's share sits in the middle. */
export function HeroRing({ ring, size }: { ring: R2GameRing; size: number }) {
  const total = ring.segments.reduce((a, s) => a + s.value, 0);
  const c = size / 2;
  const r1 = c - 2;
  const r0 = r1 * 0.68;
  let acc = -Math.PI / 2;
  const single = ring.segments.filter((s) => s.value > 0).length === 1;
  return (
    <div className="r2-fade-up" style={{ position: "relative", width: size, height: size, flex: "none" }} role="img" aria-label={ring.segments.map((s) => `${s.label} ${s.value}`).join(", ")}>
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} style={{ display: "block" }}>
        <circle cx={c} cy={c} r={(r0 + r1) / 2} fill="none" stroke="rgba(18,18,18,0.15)" strokeWidth={r1 - r0} />
        {single ? (
          <path
            d={`M${c + r1} ${c}a${r1} ${r1} 0 1 0 ${-2 * r1} 0a${r1} ${r1} 0 1 0 ${2 * r1} 0ZM${c + r0} ${c}a${r0} ${r0} 0 1 1 ${-2 * r0} 0a${r0} ${r0} 0 1 1 ${2 * r0} 0Z`}
            fillRule="evenodd"
            fill={ring.segments.find((s) => s.value > 0)?.color}
            stroke="#121212"
            strokeWidth={1.5}
          />
        ) : (
          ring.segments.map((s, i) => {
            if (s.value <= 0) return null;
            const a0 = acc;
            const a1 = acc + (s.value / total) * Math.PI * 2;
            acc = a1;
            return <path key={i} d={sectorPath(c, c, r0, r1, a0, a1)} fill={s.color} stroke="#121212" strokeWidth={1.5} strokeLinejoin="round" />;
          })
        )}
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", color: "var(--r2-ink)", padding: size * 0.2 }}>
        <span className="r2-display r2-num" style={{ fontSize: size * 0.185, lineHeight: 1 }}>
          {ring.centre}
        </span>
        <span style={{ fontSize: size > 150 ? 12 : 10, fontWeight: 700, lineHeight: 1.1, maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{ring.caption}</span>
      </div>
    </div>
  );
}

function StatusChip({ status }: { status: R2GamePage["hero"]["status"] }) {
  const base: React.CSSProperties = { display: "inline-flex", alignItems: "center", height: 28, padding: "0 10px", borderRadius: 99, fontFamily: "var(--r2-font-body)", fontSize: 12, fontWeight: 700, letterSpacing: "0.3px", whiteSpace: "nowrap", lineHeight: 1 };
  if (status.tone === "counts") return <span style={{ ...base, background: "var(--r2-ink)", color: "var(--r2-lime)" }}>{status.label}</span>;
  if (status.tone === "pending") return <span style={{ ...base, boxShadow: "inset 0 0 0 2px var(--r2-ink)", color: "var(--r2-ink)" }}>{status.label}</span>;
  if (status.tone === "off") return <span style={{ ...base, boxShadow: "inset 0 0 0 1.5px var(--r2-text)", color: "var(--r2-text)" }}>{status.label}</span>;
  return <span style={{ ...base, background: "rgba(18,18,18,0.12)", color: "var(--r2-ink)" }}>{status.label}</span>;
}

/** The "not tracked" banner above the hero. */
export function OffBanner({ title, sub }: { title: string; sub: string }) {
  return (
    <div role="status" style={{ background: "var(--r2-hot)", color: "var(--r2-ink)", borderRadius: 20, padding: "16px 24px", display: "flex", alignItems: "center", gap: 16 }}>
      <Ban size={26} strokeWidth={2.4} aria-hidden style={{ flex: "none" }} />
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 18, fontWeight: 800, lineHeight: 1.2 }}>{title}</div>
        <div style={{ fontSize: 13, fontWeight: 700, lineHeight: 1.3 }}>{sub}</div>
      </div>
    </div>
  );
}

/**
 * Hero block in the game colour: icon + Anton name (fit to width), the sentence, today's status chip and the
 * win-share ring inside the block on the right (phone: next to the status).
 */
export function GameHero({ game, onShare }: { game: R2GamePage; onShare?: () => void }) {
  const off = game.state === "off";
  const url = (GAMES as Record<string, { url?: string }>)[game.slug]?.url;
  const pill: React.CSSProperties = { display: "inline-flex", alignItems: "center", justifyContent: "center", flex: "none", borderRadius: 99, background: "var(--r2-ink)", color: "var(--r2-lime)", fontFamily: "var(--r2-font-body)", fontWeight: 700, whiteSpace: "nowrap", textDecoration: "none", lineHeight: 1 };
  const playLabel = game.name.length > 14 ? "" : ` ${game.name}`;
  const hasRing = !!game.hero.ring;
  return (
    <Card
      color={off ? "var(--r2-surface2)" : game.color}
      oversized="tr"
      padding="var(--r2-game-pad)"
      style={{ color: off ? "var(--r2-text)" : "var(--r2-ink)", overflow: "hidden" }}
    >
      <div className={`r2-game-hero${hasRing ? "" : " r2-game-hero-noring"}`} data-testid="r2-game-hero">
        <div className="area-title" style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <span className="max-md:hidden" style={{ display: "inline-flex" }}>
            <GameIcon slug={game.slug} size={64} />
          </span>
          <span className="md:hidden" style={{ display: "inline-flex" }}>
            <GameIcon slug={game.slug} size={52} />
          </span>
          <FitTitle name={game.name} short={game.short} color={off ? "var(--r2-muted)" : undefined} />
          {url && !off ? (
            <>
              <a href={url} target="_blank" rel="noreferrer" data-testid="r2-play" className="md:hidden" style={{ ...pill, gap: 6, height: 44, padding: "0 16px", fontSize: 14 }}>
                <Play size={14} aria-hidden fill="currentColor" /> Play
              </a>
              <a href={url} target="_blank" rel="noreferrer" data-testid="r2-play-desktop" className="max-md:hidden" style={{ ...pill, gap: 10, height: 48, padding: "0 24px", fontSize: 15 }}>
                <Play size={16} aria-hidden fill="currentColor" /> Play{playLabel} <ArrowUpRight size={16} aria-hidden />
              </a>
            </>
          ) : null}
        </div>
        <p className="area-sentence" style={{ margin: 0, fontSize: "var(--r2-game-sentence)", fontWeight: 700, lineHeight: 1.2 }}>
          {game.hero.sentence}
        </p>
        <div className="area-status" style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", minWidth: 0 }}>
          <StatusChip status={game.hero.status} />
          <span style={{ fontSize: 13, fontWeight: 600, color: off ? "var(--r2-muted)" : "var(--r2-ink)" }}>{game.hero.meta}</span>
          {onShare && !off ? (
            <button type="button" onClick={onShare} aria-label="Share game card" data-testid="r2-share-button" style={{ ...pill, marginLeft: "auto", gap: 6, height: 44, padding: "0 16px", fontSize: 13, border: 0, cursor: "pointer" }}>
              <Share2 size={14} aria-hidden /> Share
            </button>
          ) : null}
        </div>
        {hasRing ? (
          <div className="area-ring" style={{ justifySelf: "start", display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
            <span className="max-md:hidden">
              <HeroRing ring={game.hero.ring!} size={196} />
            </span>
            <span className="md:hidden">
              <HeroRing ring={game.hero.ring!} size={112} />
            </span>
            <span style={{ fontSize: 11, fontWeight: 700, color: "var(--r2-ink-muted)" }}>{game.hero.ring!.span}</span>
          </div>
        ) : null}
      </div>
    </Card>
  );
}
