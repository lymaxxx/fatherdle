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

/** Chainle square colours (G best). */
const CHAIN: Record<string, string> = { G: "#5CC8B0", Y: "#FFD93D", O: "#FF8A3D", R: "#FF5A1F", W: "#F6F3EA" };

/** A Langle guess grid: green and yellow cells, paper for the rest, thin ink outline. */
function LangleGrid({ rows, cell, line }: { rows: string[]; cell: number; line: number }) {
  const fill = (c: string) => (c === "g" ? "#5CC8B0" : c === "y" ? "#FFD93D" : "#F6F3EA");
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: cell > 10 ? 2 : 1, flex: "none" }}>
      {rows.slice(0, 7).map((row, y) => (
        <div key={y} style={{ display: "flex", gap: cell > 10 ? 2 : 1 }}>
          {Array.from({ length: 5 }, (_, x) => (
            <span key={x} style={{ width: cell, height: cell, boxSizing: "border-box", border: `${line}px solid ${INK}`, borderRadius: cell > 10 ? 3 : 1.5, background: fill(row[x] ?? "x") }} />
          ))}
        </div>
      ))}
    </div>
  );
}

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
function Columns({ values, max, fmt = String, sub, estimated }: { values: Array<number | null>; max: number; fmt?: (n: number) => string; sub?: (i: number) => string; estimated?: boolean }) {
  const H = 46;
  return (
    <Frame>
      <div style={{ display: "flex", alignItems: "flex-end", gap: 8, height: H + 28 }}>
        {values.map((v, i) => {
          const none = v === null;
          const h = none ? 14 : Math.max(8, Math.round(H * Math.min(1, Math.max(0, v) / max)));
          return (
            <div key={i} style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
              <span className="r2-display r2-num" style={{ fontSize: 13, lineHeight: 1, color: INK, whiteSpace: "nowrap", minHeight: 13 }}>
                {none ? "✕" : estimated ? "" : fmt(v)}
              </span>
              <span
                className="r2-grow-y"
                style={{ "--r2-i": i, display: "block", width: "100%", height: h, borderRadius: 8, background: none ? "transparent" : INK, border: none ? `1.5px dashed ${INK}` : undefined, boxSizing: "border-box" } as React.CSSProperties}
              />
              <span style={label}>{sub ? sub(i) : `R${i + 1}`}</span>
            </div>
          );
        })}
      </div>
    </Frame>
  );
}

function Tiles({ rows, minCols = 5, cell }: { rows: string[]; minCols?: number; cell?: number }) {
  const cols = Math.max(minCols, ...rows.map((r) => r.length));
  const size = cell ?? (rows.length > 4 ? 17 : 20);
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
                    width: size,
                    height: size,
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

function Dots({ items, size = 14, oneRow }: { items: Array<"fill" | "ring" | "faint" | "gold">; size?: number; oneRow?: boolean }) {
  return (
    <Frame>
      <div style={{ display: "flex", flexWrap: oneRow ? "nowrap" : "wrap", gap: oneRow ? 4 : 5 }}>
        {items.map((t, i) => (
          <span
            key={i}
            className="r2-dot-pop"
            style={{
              "--r2-i": i,
              ...(oneRow ? { flex: "1 1 0", maxWidth: size, aspectRatio: "1 / 1", minWidth: 0 } : { width: size, height: size }),
              borderRadius: 99,
              background: t === "fill" ? INK : t === "faint" ? FAINT : t === "gold" ? "#E6EB5E" : "transparent",
              boxSizing: "border-box",
              border: t === "ring" ? `2px solid ${INK}` : t === "gold" ? `2px solid ${INK}` : "none",
            } as unknown as React.CSSProperties}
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
      return d.rounds.length ? wrap(<Columns values={d.rounds} max={max} />) : null;
    }
    case "rounds":
      if (d.rounds.length) return wrap(<Columns values={d.rounds} max={d.roundMax} fmt={k} />);
      // Older shares: columns estimated from the coloured bars, no exact numbers.
      return d.estimatedRounds?.length ? wrap(<Columns values={d.estimatedRounds} max={d.roundMax} estimated />) : null;
    case "crumbs": {
      if (!d.pieces.length) return null;
      // One row per round: an ink square per piece revealed, then a lime dot (solved) or an empty ring.
      const sq = d.pieces.some((p) => p > 9) ? 8 : 12;
      return wrap(
        <Frame>
          <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
            {d.pieces.map((p, i) => (
              <div key={i} style={{ display: "flex", alignItems: "center", gap: 3 }}>
                <span style={{ ...label, width: 18, flex: "none" }}>R{i + 1}</span>
                {Array.from({ length: p }, (_, j) => (
                  <span key={j} className="r2-dot-pop" style={{ "--r2-i": j, width: sq, height: sq, borderRadius: 3, background: INK, flex: "none" } as React.CSSProperties} />
                ))}
                <span
                  style={{ width: 14, height: 14, marginLeft: 4, borderRadius: 99, boxSizing: "border-box", flex: "none", border: `2px solid ${INK}`, background: d.solved[i] === false ? "transparent" : "#E6EB5E" }}
                />
              </div>
            ))}
          </div>
        </Frame>
      );
    }
    case "chain": {
      // One chain link per round, coloured by the round's square.
      if (!d.squares.length) return null;
      return wrap(
        <Frame>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 4, alignItems: "center" }}>
            {d.squares.map((c, i) => (
              <span
                key={i}
                className="r2-dot-pop"
                style={{ "--r2-i": i, width: 26, height: 16, borderRadius: 99, boxSizing: "border-box", border: `2.5px solid ${INK}`, background: CHAIN[c] ?? "#F6F3EA" } as React.CSSProperties}
              />
            ))}
          </div>
        </Frame>
      );
    }
    case "langle": {
      const levels = d.levels.filter((l) => l.grid.length);
      if (!levels.length) return null;
      const [top, ...easier] = levels;
      const shown = easier.length > 4 ? easier.slice(0, 3) : easier;
      const more = easier.length - shown.length;
      const lbl = (l: { level: number; guesses: number | null; accuracy: number }) => `L${l.level} · ${l.guesses === null ? "X" : l.guesses}/6 · ${l.accuracy}%`;
      return wrap(
        <Frame style={{ width: "auto" }}>
          <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
            <div style={{ flex: "none" }}>
              <LangleGrid rows={top.grid} cell={16} line={1} />
              <span style={{ ...label, display: "block", marginTop: 6 }}>{lbl(top)}</span>
            </div>
            {shown.length ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 6, opacity: 0.75, maxWidth: 140, minWidth: 0 }}>
                {shown.map((l) => (
                  <div key={l.level} style={{ display: "flex", alignItems: "center", gap: 5 }}>
                    <LangleGrid rows={l.grid} cell={7} line={0.5} />
                    <span style={{ ...label, fontSize: 9, whiteSpace: "nowrap" }}>{lbl(l)}</span>
                  </div>
                ))}
                {more > 0 ? <span style={{ ...label, fontSize: 9 }}>+{more} more</span> : null}
              </div>
            ) : null}
          </div>
        </Frame>
      );
    }
    case "yearsOff": {
      const years = d.yearsOff.length ? d.yearsOff : d.rawYearsOff ?? [];
      if (!years.length) return null;
      const max = Math.max(10, ...years);
      // Smaller is better: a short column = far off. Height = closeness.
      const near = years.map((y) => Math.max(0, max - y));
      return wrap(<Columns values={near} max={max} fmt={() => ""} sub={(i) => `${years[i]}y`} />);
    }
    case "connections": {
      // Every guess row as played; mixed colours show a mistake. Up to 8 rows (4 groups + 4 mistakes), smaller cells past 4.
      const played: Array<Array<ConnectionsColour | null>> = (d.rows ?? d.solveOrder.map((c) => [c, c, c, c] as ConnectionsColour[])).slice(0, 8);
      const rows: Array<Array<ConnectionsColour | null>> = played.length ? played : Array.from({ length: 4 }, () => [null, null, null, null]);
      while (rows.length < 4) rows.push([null, null, null, null]);
      const small = rows.length > 4;
      return wrap(
        <Frame style={{ width: "auto" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: small ? 3 : 4 }}>
            {rows.map((r, y) => (
              <div key={y} style={{ display: "flex", gap: small ? 3 : 4 }}>
                {r.map((c, x) => (
                  <span
                    key={x}
                    style={{
                      width: small ? 30 : 32,
                      height: small ? 10 : 14,
                      borderRadius: 7,
                      background: c ? CONN[c] : "transparent",
                      border: c ? `1.5px solid ${INK}` : `1.5px dashed ${MID}`,
                      boxSizing: "border-box",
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
      // One row, questions in the order they were asked.
      return wrap(<Dots oneRow size={14} items={Array.from({ length: d.of }, (_, i) => ((d.results ? d.results[i] : i < d.correct) ? "fill" : "ring"))} />);
    case "flagments":
      return wrap(<Chips items={[...(d.solved ? [] : ["Not solved"]), plural(d.peeks, "peek")]} />);
    case "flagcognito": {
      // One column per flag: height = fewer taps; a flag that was not found is a dashed stub with a cross.
      const flags = d.flags?.length ? d.flags : d.taps.map((t) => ({ taps: t }));
      if (!flags.length) return null;
      return wrap(
        <Columns
          values={flags.map((f) => (f.taps === null ? null : Math.max(1, 9 - f.taps)))}
          max={8}
          fmt={() => ""}
          sub={(i) => (flags[i].taps === null ? "not found" : plural(flags[i].taps as number, "tap"))}
        />
      );
    }
    case "huedle": {
      // Star score and time (the moves are the big number on the card).
      const items = [
        ...(d.starScore ? [`${d.starScore.toLocaleString("en-US")} / ${(d.maxScore ?? 1000).toLocaleString("en-US")}`] : []),
        ...(d.time ? [d.time] : []),
      ];
      return items.length ? wrap(<Chips items={items} />) : null;
    }
    case "openEnded":
      // The card's score bar compares with the day's best.
      return null;
    case "poople": {
      const grid = d.grid ?? [];
      if (grid.length && grid.length <= 8) return wrap(<Tiles rows={grid} minCols={4} cell={grid.length > 6 ? 14 : 16} />);
      if (d.par && d.guesses) {
        const over = d.guesses - d.par;
        return wrap(
          <Frame>
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <span style={{ display: "block", height: 8, borderRadius: 99, background: FAINT, overflow: "hidden" }}>
                <span style={{ display: "block", height: "100%", width: `${Math.min(1, d.par / d.guesses) * 100}%`, background: INK, borderRadius: 99 }} />
              </span>
              <span style={{ fontSize: 11, fontWeight: 700, color: INK }}>
                {over > 0 ? `${over} over par ${d.par}` : over === 0 ? `Par ${d.par}` : `${-over} under par ${d.par}`}
              </span>
            </div>
          </Frame>
        );
      }
      return null;
    }
    case "composite":
      return wrap(<Chips items={d.parts.map((p) => `${p.label} ${p.value.toLocaleString("en-US")}`)} />);
    default:
      // Nothing to draw: never fall back to the game name (the card already says it).
      return null;
  }
}
