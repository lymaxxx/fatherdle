"use client";

import React, { useEffect, useRef, useState } from "react";
import { CARD_H, CARD_W, drawOps, type Op } from "@/lib/share/render";

/** Fits a fixed 1080x1350 card into whatever width the modal has. */
export function ScaledCard({ children }: { children: React.ReactNode }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.4);
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const update = () => setScale(el.clientWidth / CARD_W);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div
      ref={wrapRef}
      style={{ height: CARD_H * scale }}
      className="w-full relative overflow-hidden rounded-[24px] shadow-2xl border border-line"
    >
      <div
        style={{
          width: CARD_W,
          height: CARD_H,
          transform: `scale(${scale})`,
          transformOrigin: "top left",
        }}
      >
        {children}
      </div>
    </div>
  );
}

/** Preview: paints the very same ops the PNG export uses onto a canvas, so the two always match. */
export function OpsCanvas({ ops }: { ops: Op[] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, CARD_W, CARD_H);
    ctx.fillStyle = "#121212";
    ctx.fillRect(0, 0, CARD_W, CARD_H);
    drawOps(ctx, ops);
  }, [ops]);
  return <canvas ref={ref} width={CARD_W} height={CARD_H} style={{ width: CARD_W, height: CARD_H, display: "block" }} />;
}
