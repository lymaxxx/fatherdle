"use client";

import { useEffect, useState } from "react";

/**
 * Counts from 0 to `value` over `duration` ms (ease-out). Returns the value immediately under
 * prefers-reduced-motion. Re-plays when `value` changes.
 */
export function useCountUp(value: number | null | undefined, duration = 600, delay = 0): number {
  const target = value ?? 0;
  const [n, setN] = useState(0);
  useEffect(() => {
    if (value == null) return;
    if (typeof window === "undefined" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches || duration <= 0) {
      setN(target);
      return;
    }
    let raf = 0;
    const t0 = performance.now() + delay;
    const tick = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - t0) / duration));
      const e = 1 - Math.pow(1 - p, 3);
      setN(Math.round(target * e));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    setN(0);
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, value, duration, delay]);
  return value == null ? 0 : n;
}
