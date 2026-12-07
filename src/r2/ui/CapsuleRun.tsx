import React from "react";

export interface CapsuleRunProps {
  /** One entry per day: true = showed up, false = missed, null = not yet (future). */
  days: Array<boolean | null>;
  color?: string;
  /** Width of one day cell and the capsule height. */
  cell?: number;
  height?: number;
  gap?: number;
  /** Optional labels under each day (e.g. "M", "T"). */
  labels?: string[];
  className?: string;
}

/** Showing-up runs: consecutive days that were played merge into one rounded capsule. */
export function CapsuleRun({ days, color = "var(--r2-lime)", cell = 14, height = 26, gap = 4, labels, className }: CapsuleRunProps) {
  const runs: Array<{ kind: "on" | "off" | "future"; n: number; start: number }> = [];
  days.forEach((d, i) => {
    const kind = d === true ? "on" : d === false ? "off" : "future";
    const last = runs[runs.length - 1];
    if (kind === "on" && last?.kind === "on") last.n++;
    else runs.push({ kind, n: 1, start: i });
  });
  return (
    <div className={className} style={{ display: "inline-flex", flexDirection: "column", gap: 6 }}>
      <div style={{ display: "flex", alignItems: "center", gap }} role="img" aria-label={`${days.filter(Boolean).length} of ${days.length} days played`}>
        {runs.map((r, i) =>
          r.kind === "on" ? (
            <span key={i} className="r2-grow-x" style={{ "--r2-i": i, width: r.n * cell + (r.n - 1) * gap, height, borderRadius: 99, background: color } as React.CSSProperties} />
          ) : (
            Array.from({ length: r.n }).map((_, k) => (
              <span
                key={`${i}-${k}`}
                style={{
                  width: cell,
                  height,
                  borderRadius: 99,
                  background: "transparent",
                  border: r.kind === "off" ? "1.5px solid var(--r2-line)" : "1.5px dashed var(--r2-line)",
                  opacity: r.kind === "future" ? 0.5 : 1,
                }}
              />
            ))
          )
        )}
      </div>
      {labels ? (
        <div style={{ display: "flex", gap }}>
          {labels.map((l, i) => (
            <span key={i} style={{ width: cell, textAlign: "center", fontSize: 10, fontWeight: 600, color: "var(--r2-muted)" }}>
              {l}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}
