import React, { useId } from "react";

export interface RingSegment {
  value: number;
  color: string;
  label?: string;
}

export interface RingProps {
  segments: RingSegment[];
  size?: number;
  thickness?: number;
  /** Colour of the unfilled track. */
  track?: string;
  /** Gap between segments in percent of the circle. */
  gap?: number;
  children?: React.ReactNode;
  className?: string;
}

/** Donut = share. Segments draw in clockwise from 12 o'clock. Centre slot for a number. */
export function Ring({ segments, size = 160, thickness = 26, track = "var(--r2-surface2)", gap = 0.6, children, className }: RingProps) {
  const id = useId();
  const total = segments.reduce((a, s) => a + Math.max(0, s.value), 0);
  const rad = (size / 2 - thickness / 2) * (100 / size);
  let acc = 0;
  const usable = segments.filter((s) => s.value > 0).length;
  return (
    <div className={className} style={{ position: "relative", width: size, height: size, flex: "none" }}>
      <svg viewBox="0 0 100 100" width={size} height={size} style={{ transform: "rotate(-90deg)" }} role="img" aria-label={segments.map((s) => `${s.label ?? ""} ${s.value}`).join(", ")}>
        <defs>
          <mask id={id}>
            <circle cx="50" cy="50" r={rad} fill="none" stroke="#fff" strokeWidth={(thickness * 100) / size + 2} pathLength={100} className="r2-ring-mask" />
          </mask>
        </defs>
        <circle cx="50" cy="50" r={rad} fill="none" stroke={track} strokeWidth={(thickness * 100) / size} />
        <g mask={`url(#${id})`}>
          {total > 0 &&
            segments.map((s, i) => {
              if (s.value <= 0) return null;
              const len = (s.value / total) * 100;
              const g = usable > 1 ? gap : 0;
              const start = acc;
              acc += len;
              return (
                <circle
                  key={i}
                  cx="50"
                  cy="50"
                  r={rad}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={(thickness * 100) / size}
                  pathLength={100}
                  strokeDasharray={`${Math.max(0, len - g)} ${100 - Math.max(0, len - g)}`}
                  strokeDashoffset={-start}
                />
              );
            })}
        </g>
      </svg>
      {children ? <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center" }}>{children}</div> : null}
    </div>
  );
}
