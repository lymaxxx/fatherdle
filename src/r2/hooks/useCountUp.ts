"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Counts to `value` over `duration` ms (ease-out): from 0 on first mount, from the number currently shown when
 * `value` changes. Returns the value immediately under prefers-reduced-motion.
 */
export function useCountUp(value: number | null | undefined, duration = 600, delay = 0): number {
  const target = value ?? 0;
  const [n, setN] = useState(0);
  const shown = useRef(0);
  useEffect(() => {
    if (value == null) return;
    const set = (v: number) => {
      shown.current = v;
      setN(v);
    };
    if (typeof window === "undefined" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches || duration <= 0) {
      set(target);
      return;
    }
    let raf = 0;
    const from = shown.current;
    const t0 = performance.now() + delay;
    const tick = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - t0) / duration));
      const e = 1 - Math.pow(1 - p, 3);
      set(Math.round(from + (target - from) * e));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, value, duration, delay]);
  return value == null ? 0 : n;
}
