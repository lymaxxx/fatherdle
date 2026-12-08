"use client";

import React from "react";
import { PlaceStrip } from "@/r2/ui/PlaceStrip";
import { PlayerCircle } from "@/r2/ui/PlayerCircle";
import { GameIcon } from "@/r2/ui/GameIcon";
import { peopleList } from "@/lib/analytics/r2/common";
import { usePhone } from "@/r2/hooks/useMedia";
import type { R2PairData } from "@/lib/analytics/r2/stats-types";
import { Dot, StatCard, ColourPill, pc, useRows } from "./common";
import { NumeralBand } from "./week";
import type { B } from "./today";

export function WeeksWon({ block, index }: { block: B<"weeks-won">; index: number }) {
  const d = block.data;
  return (
    <StatCard block={block} index={index} oversized="tl">
      <div style={{ display: "flex", gap: 10, minWidth: 0 }}>
        {d.weeks.map((w, i) => (
          <div
            key={w.id}
            className="r2-fade-up"
            style={{
              ["--r2-i" as string]: i,
              flex: "1 1 0",
              minWidth: 0,
              maxWidth: 164,
              padding: "14px 6px 12px",
              borderRadius: 18,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 10,
              background: w.live ? "transparent" : "var(--r2-ink)",
              border: w.live ? "2px dashed var(--r2-ink)" : "2px solid var(--r2-ink)",
              color: w.live ? "var(--r2-ink)" : "var(--r2-paper)",
            } as React.CSSProperties}
          >
            <div style={{ textAlign: "center", lineHeight: 1 }}>
              <div className="r2-display" style={{ fontSize: 24 }}>
                WK {w.number}
              </div>
              {w.live ? <div style={{ fontSize: 10, fontWeight: 700, marginTop: 3 }}>{w.label.replace(" to ", "–")}</div> : null}
            </div>
            <div style={{ display: "flex" }}>
              {w.champions.slice(0, 2).map((c, k) => (
                <span key={c.id} style={{ marginLeft: k ? -14 : 0 }}>
                  <PlayerCircle initials={c.initials} color={pc(c)} size="clamp(38px, 5.2vw, 68px)" ringGap="transparent" style={{ borderColor: w.live ? "var(--r2-ink)" : "var(--r2-paper)", borderWidth: 3 }} />
                </span>
              ))}
            </div>
            <div style={{ fontWeight: 800, fontSize: 13, textAlign: "center", lineHeight: 1.15, maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {peopleList(w.champions.map((c) => c.name))}
              {w.live ? <div style={{ fontWeight: 600, fontSize: 11 }}>{w.champions.length > 1 ? "lead" : "leads"} the week</div> : null}
            </div>
          </div>
        ))}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <span className="r2-display" style={{ fontSize: 13, letterSpacing: "0.06em" }}>
          WINS
        </span>
        {d.wins.slice(0, 6).map((w) => (
          <span key={w.player.id} className="r2-st-ring" style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "3px 12px 3px 3px", borderRadius: 99, background: pc(w.player), boxShadow: "inset 0 0 0 2px var(--r2-ink)", fontWeight: 800, fontSize: 13 }}>
            <PlayerCircle initials={w.player.initials} color={pc(w.player)} size={24} stroke ringGap="transparent" />
            {w.player.name}
            <span className="r2-display" style={{ fontSize: 16 }}>
              {w.count}
            </span>
          </span>
        ))}
      </div>
    </StatCard>
  );
}

export function Form({ block, index }: { block: B<"form">; index: number }) {
  const d = block.data;
  const phone = usePhone();
  const cell = phone ? 22 : 26;
  const gap = 4;
  // on the phone the last week fits next to the averages, which are the actual numbers
  const take = phone ? 6 : d.days.length;
  const days = d.days.slice(-take);
  return (
    <StatCard block={block} index={index} oversized="tl">
      <div style={{ display: "flex", gap: phone ? 10 : 14, alignItems: "flex-start", overflowX: "auto", paddingBottom: 4 }} className="r2-hscroll">
        <PlaceStrip
          onColour
          cell={cell}
          gap={gap}
          labelWidth={phone ? 76 : 104}
          columns={days.map((x) => x.dow[0])}
          rows={d.rows.map((r) => ({
            id: r.player.id,
            label: (
              <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                <Dot p={r.player} size={cell} />
                <span style={{ overflow: "hidden", textOverflow: "ellipsis", color: "var(--r2-ink)", fontWeight: 700 }}>{r.player.name}</span>
              </span>
            ),
            places: r.places.slice(-take),
            tied: r.tied.slice(-take),
          }))}
        />
        <div style={{ display: "flex", flexDirection: "column", gap, paddingTop: 11 + gap }}>
          {d.rows.map((r) => (
            <span key={r.player.id} className="r2-display r2-num" style={{ height: cell, display: "inline-flex", alignItems: "center", fontSize: 22 }}>
              {r.avg.toFixed(1)}
            </span>
          ))}
        </div>
      </div>
      <div style={{ fontSize: 12, fontWeight: 600, color: "var(--r2-ink-muted)" }}>Place each day; the number is the average. Lower is better.</div>
    </StatCard>
  );
}

export function AvgFinish({ block, index }: { block: B<"avg-finish">; index: number }) {
  const d = block.data;
  const { shown, toggle } = useRows(d.rows, 6);
  return (
    <StatCard block={block} index={index}>
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {shown.map((r, i) => {
          const w = Math.max(0.16, (d.max + 1 - r.avg) / (d.max + 0.5));
          return (
            <div key={r.player.id} style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
              <Dot p={r.player} size={28} />
              <span style={{ width: 64, flex: "none", fontWeight: 700, fontSize: 14, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.player.name}</span>
              <span style={{ flex: "0 1 240px", minWidth: 0, display: "block" }}>
                <span className="r2-grow-x r2-st-ring" style={{ ["--r2-i" as string]: i, display: "block", height: 22, width: `${Math.min(1, w) * 100}%`, borderRadius: 99, background: pc(r.player) } as React.CSSProperties} />
              </span>
              <span className="r2-display r2-num" style={{ flex: "none", width: 34, textAlign: "right", fontSize: 22, lineHeight: 1 }}>
                {r.avg.toFixed(1)}
              </span>
            </div>
          );
        })}
      </div>
      {toggle}
      <div style={{ fontSize: 12, fontWeight: 600, color: "var(--r2-muted)", marginTop: "auto" }}>Longer bar = higher finish. Lower number is better.</div>
    </StatCard>
  );
}

export function ImprovedBand({ block, index }: { block: B<"most-improved">; index: number }) {
  return <NumeralBand prefix="+" numeral={block.data.delta.toFixed(1)} headline={block.sentence} sub={block.title} color={block.color ?? "var(--r2-violet)"} index={index} />;
}

export function GameBest({ block, index }: { block: B<"game-of-month"> | B<"signature-games">; index: number }) {
  const { shown, toggle } = useRows(block.data.rows, 5);
  return (
    <StatCard block={block as B<"game-of-month">} index={index} hideSentence={false}>
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {shown.map((r) => (
          <div key={r.player.id} style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
            <Dot p={r.player} size={32} />
            <span style={{ width: 62, flex: "none", fontWeight: 700, fontSize: 14, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.player.name}</span>
            <ColourPill color={r.game.color}>
              {r.game.name}
              <span className="r2-display" style={{ fontSize: 13, opacity: 0.8 }}>
                ×{r.wins}
              </span>
            </ColourPill>
          </div>
        ))}
      </div>
      {toggle}
    </StatCard>
  );
}

export function ShowsUp({ block, index }: { block: B<"shows-up">; index: number }) {
  const d = block.data;
  const phone = usePhone();
  // phone: the last two weeks only, and capsules carry no day numbers
  const keep = phone ? 14 : d.days.length;
  const days = d.days.slice(-keep);
  const n = days.length;
  const { shown, toggle } = useRows(d.rows, 6);
  const every = phone ? 1 : n > 20 ? (n > 28 ? 5 : 2) : 1;
  return (
    <section className="r2-fade-up" style={{ ["--r2-i" as string]: index, display: "flex", flexDirection: "column", gap: 16, minWidth: 0 } as React.CSSProperties}>
      <div>
        <h2 className="r2-display" style={{ margin: 0, fontSize: "var(--r2-fs-h2)", lineHeight: 1, textTransform: "uppercase" }}>
          {block.title}
        </h2>
        <p style={{ margin: "12px 0 0", fontSize: "var(--r2-fs-body)", fontWeight: 600, color: "var(--r2-muted)" }}>{block.sentence}</p>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "var(--r2-su-label, 150px) minmax(0, 1fr)", rowGap: 10, alignItems: "center" }}>
        <span />
        <div style={{ display: "grid", gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
          {days.map((x, i) => (
            <span key={x.date} style={{ textAlign: "center", fontSize: phone ? 9 : 11, fontWeight: 600, color: "var(--r2-muted)", visibility: i % every === 0 || i === n - 1 ? "visible" : "hidden" }}>
              {x.day}
            </span>
          ))}
        </div>
        {shown.map((r) => (
          <React.Fragment key={r.player.id}>
            <span style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
              <Dot p={r.player} size={30} />
              <span className="max-md:hidden" style={{ fontWeight: 700, fontSize: 14, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {r.player.name}
              </span>
            </span>
            <Capsules played={r.played.slice(-keep)} color={pc(r.player)} showDay={every === 1 && !phone} days={days} />
          </React.Fragment>
        ))}
      </div>
      {toggle}
    </section>
  );
}

/** One row of the attendance calendar: consecutive days played merge into one capsule, missed days show their date. */
function Capsules({ played, color, days, showDay }: { played: boolean[]; color: string; days: { day: number }[]; showDay: boolean }) {
  const runs: { on: boolean; start: number; len: number }[] = [];
  played.forEach((p, i) => {
    const last = runs[runs.length - 1];
    if (last && last.on === p && p) last.len++;
    else runs.push({ on: p, start: i, len: 1 });
  });
  return (
    <div style={{ display: "grid", gridTemplateColumns: `repeat(${played.length}, minmax(0, 1fr))`, height: 34, alignItems: "center", columnGap: 0 }}>
      {runs.map((r, i) =>
        r.on ? (
          <span
            key={i}
            className="r2-grow-x r2-st-ring"
            style={{ ["--r2-i" as string]: i, gridColumn: `${r.start + 1} / span ${r.len}`, height: 34, margin: "0 2px", borderRadius: 99, background: color, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--r2-ink)", fontWeight: 800, fontSize: 12, overflow: "hidden", whiteSpace: "nowrap" } as React.CSSProperties}
          >
            <span className="max-md:hidden">{r.len >= 3 ? `${r.len} days` : ""}</span>
          </span>
        ) : (
          <span key={i} style={{ gridColumn: `${r.start + 1} / span 1`, textAlign: "center", fontSize: 11, fontWeight: 600, color: "var(--r2-muted)" }}>
            {showDay ? days[r.start].day : ""}
          </span>
        )
      )}
    </div>
  );
}

export function Scoreline({ pair, size = "big" }: { pair: R2PairData; size?: "big" | "small" }) {
  const c = size === "big" ? "var(--r2-st-circle, 72px)" : 28;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: size === "big" ? 14 : 10, minWidth: 0 }}>
      <PlayerCircle initials={pair.a.initials} color={pc(pair.a)} size={c} ringGap="transparent" style={{ background: pc(pair.a) }} />
      <span className="r2-display r2-num" style={{ fontSize: size === "big" ? "var(--r2-st-score)" : 28, lineHeight: 0.9, whiteSpace: "nowrap" }}>
        {pair.aWins}-{pair.bWins}
      </span>
      <PlayerCircle initials={pair.b.initials} color={pc(pair.b)} size={c} ringGap="transparent" />
    </div>
  );
}

export function Rivalry({ block, index }: { block: B<"rivalry"> | B<"rivalries-table">; index: number }) {
  const [hero, ...rest] = block.data.pairs;
  return (
    <StatCard block={block as B<"rivalry">} index={index}>
      <Scoreline pair={hero} />
      {rest.length ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: "auto" }}>
          {rest.slice(0, 3).map((p) => (
            <div key={p.a.id + p.b.id} style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <Scoreline pair={p} size="small" />
              <span style={{ fontSize: 12, fontWeight: 700, color: "var(--r2-ink-muted)" }}>
                {p.a.name} v {p.b.name}
              </span>
            </div>
          ))}
        </div>
      ) : null}
    </StatCard>
  );
}

export function MostConsistent({ block, index }: { block: B<"most-consistent">; index: number }) {
  return (
    <StatCard block={block} index={index}>
      <div style={{ display: "flex", flexDirection: "column", gap: 10, overflow: "hidden" }}>
        <PlaceStrip
          cell={22}
          gap={4}
          labelWidth={30}
          rows={block.data.rows.map((r) => ({ id: r.player.id, label: <Dot p={r.player} size={26} />, places: r.places.slice(-10), tied: r.tied.slice(-10) }))}
        />
      </div>
    </StatCard>
  );
}

export function PersonalBests({ block, index }: { block: B<"personal-bests">; index: number }) {
  return (
    <StatCard block={block} index={index}>
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {block.data.items.map((it, i) => (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
            <GameIcon slug={it.game.slug} size={36} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 800, fontSize: 14, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {it.player.name} · {it.game.name}
              </div>
              <div style={{ fontSize: 12, fontWeight: 600, color: "var(--r2-muted)" }}>{it.dow}</div>
            </div>
            <span className="r2-display r2-num" style={{ fontSize: 22, whiteSpace: "nowrap" }}>
              {it.result}
            </span>
          </div>
        ))}
      </div>
    </StatCard>
  );
}

export function Strongest({ block, index }: { block: B<"strongest">; index: number }) {
  const d = block.data;
  return (
    <StatCard block={block} index={index}>
      <div>
        <span
          className="r2-st-ring"
          style={{ display: "inline-flex", alignItems: "center", gap: 10, height: 44, padding: "0 20px", borderRadius: 99, background: d.game.color, boxShadow: "inset 0 0 0 2px var(--r2-ink)", color: "var(--r2-ink)" }}
        >
          <span className="r2-display" style={{ fontSize: 18, letterSpacing: "0.04em", textTransform: "uppercase" }}>
            {d.wins} {d.wins === 1 ? "day" : "days"}
          </span>
          <span style={{ fontFamily: "var(--r2-font-body)", fontWeight: 800, fontSize: 14, textTransform: "none" }}>· {d.game.name}</span>
        </span>
      </div>
      {d.players.length > 1 ? (
        <div style={{ display: "flex", gap: 6 }}>
          {d.players.slice(0, 3).map((p) => (
            <Dot key={p.id} p={p} size={34} />
          ))}
        </div>
      ) : null}
      {d.next ? (
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: "auto", minWidth: 0 }}>
          <Dot p={d.next.player} size={30} />
          <span style={{ fontSize: 13, fontWeight: 600, color: "var(--r2-muted)", minWidth: 0 }}>
            Next: {d.next.player.name}, {d.next.wins} {d.next.game.name} {d.next.wins === 1 ? "win" : "wins"}
          </span>
        </div>
      ) : null}
    </StatCard>
  );
}
