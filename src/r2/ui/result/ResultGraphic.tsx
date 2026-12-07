import React from "react";
import type { ConnectionsColour, ResultModule } from "@/lib/analytics/cards";

/**
 * DOM/SVG graphic for a result module, drawn in ink on a coloured panel (feed result cards, later the game and
 * player pages). Keyed by `module.data.kind`. Width is `--r2-rg-w` (200px desktop, 140px phone).
 */
export interface ResultGraphicProps {
  module: ResultModule;
  className?: string;
}

const INK = "var(--r2-ink)";
const FAINT = "rgba(18,18,18,0.15)";
const MID = "rgba(18,18,18,0.5)";

const CONN: Record<ConnectionsColour, string> = {
  yellow: "#E6EB5E",
  green: "#5CC8B0",
  blue: "#6FA8DC",
  purple: "#B79CF5",
};

const k = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k` : String(n));

function Frame({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  return (
    <div style={{ width: "var(--r2-rg-w, 200px)", maxWidth: "100%", color: INK, ...style }} data-graphic>
      {children}
    </div>
  );
}

const label: React.CSSProperties = { fontFamily: "var(--r2-font-body)", fontSize: 10, fontWeight: 700, lineHeight: 1, color: INK };

/** Round columns: value above, height = value / max, R1..Rn below. */
function Columns({ values, max, fmt = String, sub }: { values: number[]; max: number; fmt?: (n: number) => string; sub?: (i: number) => string }) {
  const H = 46;
  return (
    <Frame>
      <div style={{ display: "flex", alignItems: "flex-end", gap: 8, height: H + 28 }}>
        {values.map((v, i) => {
          const h = Math.max(8, Math.round(H * Math.min(1, Math.max(0, v) / max)));
          return (
            <div key={i} style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
              <span className="r2-display r2-num" style={{ fontSize: 13, lineHeight: 1, color: INK, whiteSpace: "nowrap" }}>
                {fmt(v)}
              </span>
              <span className="r2-grow-y" style={{ "--r2-i": i, display: "block", width: "100%", height: h, borderRadius: 8, background: INK } as React.CSSProperties} />
              <span style={label}>{sub ? sub(i) : `R${i + 1}`}</span>
            </div>
          );
        })}
      </div>
    </Frame>
  );
}

function Tiles({ rows }: { rows: string[] }) {
  const cols = Math.max(5, ...rows.map((r) => r.length));
  return (
    <Frame style={{ width: "auto" }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        {rows.map((row, y) => (
          <div key={y} style={{ display: "flex", gap: 4 }}>
            {Array.from({ length: cols }, (_, x) => {
              const c = row[x];
              return (
                <span
                  key={x}
                 
                  style={{
                    width: rows.length > 4 ? 17 : 20,
                    height: rows.length > 4 ? 17 : 20,
                    borderRadius: 4,
                    background: c === "g" ? INK : c === "y" ? MID : FAINT,
                    display: c ? "block" : "none",
                  }}
                />
              );
            })}
          </div>
        ))}
      </div>
    </Frame>
  );
}

function Dots({ items, size = 14 }: { items: Array<"fill" | "ring" | "faint" | "gold">; size?: number }) {
  return (
    <Frame>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
        {items.map((t, i) => (
          <span
            key={i}
            className="r2-dot-pop"
            style={{
              "--r2-i": i,
              width: size,
              height: size,
              borderRadius: 99,
              background: t === "fill" ? INK : t === "faint" ? FAINT : t === "gold" ? "#E6EB5E" : "transparent",
              border: t === "ring" ? `2px solid ${INK}` : t === "gold" ? `2px solid ${INK}` : "none",
            } as React.CSSProperties}
          />
        ))}
      </div>
    </Frame>
  );
}

function Chips({ items }: { items: string[] }) {
  return (
    <Frame>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {items.map((t) => (
          <span key={t} style={{ border: `2px solid ${INK}`, borderRadius: 99, padding: "3px 10px", fontSize: 12, fontWeight: 800, color: INK, whiteSpace: "nowrap" }}>
            {t}
          </span>
        ))}
      </div>
    </Frame>
  );
}

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

export function ResultGraphic({ module, className }: ResultGraphicProps) {
  const d = module.data;
  const wrap = (node: React.ReactNode) => <div className={className}>{node}</div>;
  switch (d.kind) {
    case "wordle":
      return d.rows.length ? wrap(<Tiles rows={d.rows} />) : wrap(<Chips items={[d.solved ? `${d.guesses ?? "?"} guesses` : "Not solved"]} />);
    case "attempts": {
      const items = Array.from({ length: d.max }, (_, i): "fill" | "faint" | "ring" =>
        d.guesses === null ? "faint" : i + 1 < d.guesses ? "faint" : i + 1 === d.guesses ? "fill" : "ring"
      );
      return wrap(<Dots items={items} size={18} />);
    }
    case "maptap": {
      const max = Math.max(100, ...d.rounds);
      return d.rounds.length ? wrap(<Columns values={d.rounds} max={max} />) : wrap(<Chips items={["MapTap"]} />);
    }
    case "rounds":
      return d.rounds.length ? wrap(<Columns values={d.rounds} max={d.roundMax} fmt={k} />) : wrap(<Chips items={["GeoGuessr"]} />);
    case "yearsOff": {
      if (!d.yearsOff.length) return wrap(<Chips items={["Whenography"]} />);
      const max = Math.max(10, ...d.yearsOff);
      // Smaller is better: a short column = far off. Height = closeness.
      const near = d.yearsOff.map((y) => Math.max(0, max - y));
      return wrap(
        <Columns values={near} max={max} fmt={() => ""} sub={(i) => `${d.yearsOff[i]}y`} />
      );
    }
    case "connections": {
      const rows: Array<ConnectionsColour | null> = Array.from({ length: 4 }, (_, i) => d.solveOrder[i] ?? null);
      return wrap(
        <Frame style={{ width: "auto" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            {rows.map((c, y) => (
              <div key={y} style={{ display: "flex", gap: 4 }}>
                {[0, 1, 2, 3].map((x) => (
                  <span
                    key={x}
                   
                    style={{
                      width: 32,
                      height: 14,
                      borderRadius: 7,
                      background: c ? CONN[c] : "transparent",
                      border: c ? `1.5px solid ${INK}` : `1.5px dashed ${MID}`,
                    }}
                  />
                ))}
              </div>
            ))}
          </div>
        </Frame>
      );
    }
    case "strands":
      return wrap(<Dots items={d.dots.map((t) => (t === "word" ? "fill" : t === "spangram" ? "gold" : "ring"))} />);
    case "catfishing":
      return wrap(<Dots items={Array.from({ length: d.of }, (_, i) => (i < d.correct ? "fill" : "ring"))} size={16} />);
    case "flagments":
      return wrap(<Chips items={[...(d.solved ? [] : ["Not solved"]), plural(d.peeks, "peek")]} />);
    case "flagcognito":
      return d.taps.length
        ? wrap(<Columns values={d.taps.map((t) => Math.max(1, 6 - t))} max={6} fmt={() => ""} sub={(i) => plural(d.taps[i], "tap")} />)
        : wrap(<Chips items={["Flagcognito"]} />);
    case "huedle":
      return wrap(<Chips items={[plural(d.moves, "move")]} />);
    case "openEnded":
      return wrap(<Chips items={[d.isBest ? "Day best" : `Best ${d.dayBest.toLocaleString("en-US")} ${d.unit}`]} />);
    case "poople":
      return wrap(
        <Frame>
          <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
            {d.top3.map((t, i) => (
              <span key={i} style={{ fontSize: 12, fontWeight: 700, color: INK }}>
                {i + 1}. {t.name} {t.value}
              </span>
            ))}
          </div>
        </Frame>
      );
    case "composite":
      return wrap(<Chips items={d.parts.map((p) => `${p.label} ${p.value.toLocaleString("en-US")}`)} />);
    default:
      return wrap(<Chips items={[module.short]} />);
  }
}
