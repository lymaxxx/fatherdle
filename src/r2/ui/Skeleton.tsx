import React from "react";

export interface SkeletonProps {
  width?: number | string;
  height?: number | string;
  radius?: number | string;
  className?: string;
  style?: React.CSSProperties;
}

/** Loading placeholder. Pulses opacity only. */
export function Skeleton({ width = "100%", height = 16, radius = 99, className, style }: SkeletonProps) {
  return <span aria-hidden className={["r2-skeleton", className].filter(Boolean).join(" ")} style={{ display: "block", width, height, borderRadius: radius, ...style }} />;
}

/** Skeleton for a standings list (n pill rows). */
export function StandingsSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }} aria-busy>
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} height="var(--r2-bar-h)" width={`${100 - i * 9}%`} />
      ))}
    </div>
  );
}
