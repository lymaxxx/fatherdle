"use client";

import { createPortal } from "react-dom";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Download, Share2, X } from "lucide-react";
import { useLeague } from "@/r2/hooks/useLeague";
import { useDialogBehavior } from "@/r2/overlays/Modal";
import { canvasMeasurers } from "@/lib/client/useShareCard";
import { DM, drawOps } from "@/lib/share/render";
import { STORY_H, STORY_W, deckOf, type DeckKind, type DeckStory, type StoryEnv } from "@/lib/share/stories";
import { themeOf } from "@/lib/share/stories/kit";
import type { WrappedModel } from "@/lib/analytics/wrapped";

const DURATION_MS = 6000;

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "wrapped";

async function loadFonts() {
  try {
    await Promise.all([document.fonts.load("400 100px Anton"), document.fonts.load(`500 20px ${DM}`), document.fonts.load(`600 20px ${DM}`), document.fonts.load(`700 20px ${DM}`)]);
  } catch {
    /* system fonts */
  }
}

function paint(canvas: HTMLCanvasElement, story: DeckStory, env: StoryEnv) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, STORY_W, STORY_H);
  drawOps(ctx, story.ops(env));
}

/** On screens taller than 9:16 the canvas grows; the first and last rows of the story stretch into the extra space so shapes bleed. */
function paintView(canvas: HTMLCanvasElement, story: DeckStory, env: StoryEnv) {
  const off = document.createElement("canvas");
  off.width = STORY_W;
  off.height = STORY_H;
  paint(off, story, env);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const dy = Math.max(0, Math.round((canvas.height - STORY_H) / 2));
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (dy > 0) {
    ctx.drawImage(off, 0, 0, STORY_W, 1, 0, 0, STORY_W, dy + 1);
    ctx.drawImage(off, 0, STORY_H - 1, STORY_W, 1, 0, dy + STORY_H - 1, STORY_W, canvas.height - dy - STORY_H + 1);
  }
  ctx.drawImage(off, 0, dy);
}

async function toFile(story: DeckStory, env: StoryEnv, name: string): Promise<File | null> {
  const canvas = document.createElement("canvas");
  canvas.width = STORY_W;
  canvas.height = STORY_H;
  paint(canvas, story, { ...env, mode: "export" });
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/png"));
  return blob ? new File([blob], name, { type: "image/png" }) : null;
}

function download(file: File) {
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

interface Props {
  kind: DeckKind;
  /** Whose personal deck to play (someone else's Wrapped); omitted = the viewer's. */
  player?: string;
  onClose: () => void;
}

/** Full-screen Wrapped story player: 1080x1920 canvas stories, tap / swipe / keys, share and save. */
export function WrappedStories({ kind: initialKind, player, onClose }: Props) {
  const { data, error } = useLeague({ view: "wrapped", player, period: "all" });
  const model = (data?.r2?.wrapped as WrappedModel | undefined) ?? null;
  const [kind, setKind] = useState<DeckKind>(initialKind);
  const [index, setIndex] = useState(0);
  const [fonts, setFonts] = useState(false);
  const [vp, setVp] = useState({ w: 390, h: 844 });
  useEffect(() => {
    const on = () => setVp({ w: window.innerWidth, h: window.innerHeight });
    on();
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  const tall = vp.h / vp.w >= 16 / 9;
  const frameW = tall ? vp.w : (vp.h * 9) / 16;
  const frameH = vp.h;
  const regionH = (frameW * 16) / 9;
  const oy = (frameH - regionH) / 2;
  const canvasH = Math.max(STORY_H, Math.min(Math.round((STORY_W * frameH) / frameW), 3200));
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const pausedRef = useRef(false);
  const [busy, setBusy] = useState(false);
  const reduced = useMemo(() => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches, []);
  useDialogBehavior(true, rootRef, onClose, { trap: false });

  useEffect(() => {
    let off = false;
    loadFonts().then(() => !off && setFonts(true));
    return () => {
      off = true;
    };
  }, []);

  const deck = useMemo(() => (model ? deckOf(model, kind) : []), [model, kind]);
  const measurers = useMemo(() => (fonts ? canvasMeasurers() : null), [fonts]);
  const personalName = model?.personal.player.name ?? "";
  const name = kind === "you" ? personalName : model?.group.room || "The group";
  const you = model?.me ?? true;
  const count = deck.length;
  const safeIndex = Math.min(index, Math.max(0, count - 1));
  const story = deck[safeIndex];
  const envFor = useCallback(
    (i: number, mode: "view" | "export"): StoryEnv | null => (measurers ? { m: measurers, name, you, mode, index: i, count } : null),
    [measurers, name, you, count]
  );

  // Draw the current story.
  useEffect(() => {
    const env = envFor(safeIndex, "view");
    if (story && env && canvasRef.current) paintView(canvasRef.current, story, env);
  }, [story, envFor, safeIndex, canvasH]);

  const go = useCallback(
    (to: number) => setIndex(Math.max(0, Math.min(count - 1, to))),
    [count]
  );

  // Auto-advance about every 6s; paused while pressing or when the tab is hidden; off for reduced motion.
  useEffect(() => {
    if (!story || !measurers) return;
    let elapsed = 0;
    let last = performance.now();
    let raf = 0;
    const last_ = safeIndex >= count - 1;
    const tick = (now: number) => {
      const dt = Math.min(100, now - last);
      last = now;
      if (!pausedRef.current && !reduced && !last_) elapsed += dt;
      if (barRef.current) barRef.current.style.width = `${(reduced || last_ ? 1 : Math.min(1, elapsed / DURATION_MS)) * 100}%`;
      if (elapsed >= DURATION_MS) {
        setIndex((i) => Math.min(count - 1, i + 1));
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [story, measurers, safeIndex, count, reduced]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(safeIndex + 1);
      else if (e.key === "ArrowLeft") go(safeIndex - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, safeIndex]);

  // Pointer: tap right/left to move, swipe down to close, hold to pause.
  const down = useRef<{ x: number; y: number; t: number } | null>(null);
  const onPointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("[data-nogesture]")) return;
    down.current = { x: e.clientX, y: e.clientY, t: Date.now() };
    pausedRef.current = true;
  };
  const onPointerUp = (e: React.PointerEvent) => {
    pausedRef.current = false;
    const d = down.current;
    down.current = null;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (dy > 90 && Math.abs(dy) > Math.abs(dx) * 1.5) return onClose();
    if (Math.abs(dx) > 14 || Math.abs(dy) > 14 || Date.now() - d.t > 450) return;
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const fx = (e.clientX - rect.left) / rect.width;
    const fy = (e.clientY - rect.top - oy) / regionH;
    const h = story?.hit;
    if (h && fx * STORY_W >= h.x && fx * STORY_W <= h.x + h.w && fy * STORY_H >= h.y && fy * STORY_H <= h.y + h.h) {
      setKind("group");
      setIndex(0);
      return;
    }
    go(fx < 0.33 ? safeIndex - 1 : safeIndex + 1);
  };

  const fileName = (i: number) => `puzzleague-wrapped-26-${slug(name)}-${String(i + 1).padStart(2, "0")}-${deck[i]?.id}.png`;

  const save = async () => {
    const env = envFor(safeIndex, "export");
    if (!story || !env || busy) return;
    const f = await toFile(story, env, fileName(safeIndex));
    if (f) download(f);
  };
  const share = async (all: boolean) => {
    if (!deck.length || busy) return;
    setBusy(true);
    try {
      const idx = all ? deck.map((_, i) => i) : [safeIndex];
      const files: File[] = [];
      for (const i of idx) {
        const env = envFor(i, "export");
        const f = env ? await toFile(deck[i], env, fileName(i)) : null;
        if (f) files.push(f);
      }
      if (files.length && navigator.canShare?.({ files })) {
        try {
          await navigator.share({ files, title: "Puzzleague Wrapped '26" });
        } catch {
          /* cancelled */
        }
      } else files.forEach((f, k) => setTimeout(() => download(f), k * 250));
    } finally {
      setBusy(false);
    }
  };

  const t = story ? themeOf(story.bg) : themeOf("#0F0F0E");
  const isLast = count > 0 && safeIndex === count - 1;
  const pill: React.CSSProperties = { height: 56, borderRadius: 28, border: `3px solid ${t.ink}`, background: t.ink, color: t.bg, fontWeight: 800, fontSize: 16, letterSpacing: "0.04em", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8, padding: "0 22px", cursor: "pointer" };

  return createPortal(
    <div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-label="Puzzleague Wrapped '26"
      tabIndex={-1}
      data-testid="wrapped-stories"
      style={{ position: "fixed", inset: 0, zIndex: 2000, background: story?.bg ?? "#000", display: "flex", alignItems: "center", justifyContent: "center", touchAction: "none", userSelect: "none" }}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={() => {
        pausedRef.current = false;
        down.current = null;
      }}
    >
      <span className="max-md:hidden" data-nogesture>
      <button
        type="button"
        aria-label="Close"
        data-testid="wrapped-close"
        onClick={onClose}
        style={{ position: "fixed", top: 16, right: 16, width: 44, height: 44, borderRadius: 22, border: "2px solid #F6F3EA", background: "rgba(0,0,0,.5)", color: "#F6F3EA", display: "grid", placeItems: "center", cursor: "pointer" }}
      >
        <X size={22} />
      </button>
      </span>
      <div style={{ position: "relative", width: frameW, height: frameH, background: story?.bg ?? "#0F0F0E", overflow: "hidden" }}>
        <canvas ref={canvasRef} width={STORY_W} height={canvasH} data-testid="wrapped-canvas" data-story={story?.id ?? ""} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", display: story && measurers ? "block" : "none" }} />
        {(!model || !measurers) && !error && <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", color: "#F6F3EA", fontWeight: 700 }}>Wrapping up your year&hellip;</div>}
        {error && !model && <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", color: "#F6F3EA", fontWeight: 700, padding: 24, textAlign: "center" }}>Couldn&apos;t load Wrapped. Try again in a moment.</div>}
        {model && count === 0 && <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", color: "#F6F3EA", fontWeight: 700, padding: 24, textAlign: "center" }}>Nothing to show yet. Keep pasting results.</div>}

        {count > 0 && (
          <div data-nogesture style={{ position: "absolute", left: "5.5%", right: "5.5%", top: oy + regionH * 0.016, display: "flex", gap: "0.8%", height: 5 }} aria-hidden>
            {deck.map((s, i) => (
              <div key={`${s.id}-${i}`} style={{ flex: 1, borderRadius: 3, background: `${t.ink}40`, overflow: "hidden" }}>
                <div ref={i === safeIndex ? barRef : undefined} style={{ height: "100%", width: i < safeIndex ? "100%" : 0, background: t.ink }} />
              </div>
            ))}
          </div>
        )}


        {story && measurers && (
          <div data-nogesture style={{ position: "absolute", left: "5.5%", right: "5.5%", bottom: oy + regionH * 0.052, display: "flex", gap: 12, justifyContent: "center", alignItems: "center" }}>
            <button type="button" data-testid="wrapped-share" style={{ ...pill, flex: 1 }} onClick={() => share(false)} disabled={busy}>
              <Share2 size={18} aria-hidden /> SHARE
            </button>
            {isLast && (
              <button type="button" data-testid="wrapped-share-all" style={pill} onClick={() => share(true)} disabled={busy}>
                SHARE ALL
              </button>
            )}
            <button type="button" data-testid="wrapped-save" aria-label="Save image" style={{ ...pill, width: 56, padding: 0, background: "transparent", color: t.ink }} onClick={save}>
              <Download size={20} aria-hidden />
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
