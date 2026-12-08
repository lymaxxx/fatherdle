"use client";

import React from "react";
import { useCountUp } from "@/r2/hooks/useCountUp";

/** A big number that counts up on enter and from the previous value when it changes (instant under reduced motion). */
export function CountNum({ value, duration = 600, delay = 0 }: { value: number; duration?: number; delay?: number }) {
  const n = useCountUp(value, duration, delay);
  return <>{n}</>;
}
