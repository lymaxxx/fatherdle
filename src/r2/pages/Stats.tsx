"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { PageHeader } from "@/r2/ui/PageHeader";
import { PeriodSelector, type PeriodOption } from "@/r2/ui/PeriodSelector";
import { Skeleton } from "@/r2/ui/Skeleton";
import { ErrorState } from "@/r2/ui/ErrorState";
import { useLeague, type LeagueParams } from "@/r2/hooks/useLeague";
import { packRows } from "@/r2/blocks/stats/layout";
import { StatsBlock } from "@/r2/blocks/stats/StatsBlock";
import { NumeralBand } from "@/r2/blocks/stats/week";
import "@/r2/blocks/stats/stats.css";
import type { R2Stats } from "@/lib/analytics/r2/types";
import type { PeriodPreset } from "@/lib/types";

type Choice = "today" | "week" | "month" | "all" | "custom";

const OPTIONS: PeriodOption<Choice>[] = [
  { id: "today", label: "Today" },
  { id: "week", label: "Week" },
  { id: "month", label: "Month" },
  { id: "all", label: "All time", short: "All" },
  { id: "custom", label: "Custom", phoneHidden: true },
];

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function CustomRange({ today, start, end, onApply, onClose }: { today: string; start: string; end: string; onApply: (s: string, e: string) => void; onClose: () => void }) {
  const [s, setS] = useState(start);
  const [e, setE] = useState(end);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const away = (ev: MouseEvent) => {
      if (ref.current && !ref.current.contains(ev.target as Node)) onClose();
    };
    const esc = (ev: KeyboardEvent) => ev.key === "Escape" && onClose();
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [onClose]);
  const valid = DATE_RE.test(s) && DATE_RE.test(e) && s <= e && e <= today;
  const label = { fontSize: 12, fontWeight: 700, color: "var(--r2-muted)", marginBottom: 6, display: "block" } as const;
  return (
    <div ref={ref} className="r2-st-pop" role="dialog" aria-label="Custom date range">
      <div style={{ display: "grid", gap: 12 }}>
        <label>
          <span style={label}>From</span>
          <input className="r2-st-date" type="date" value={s} max={today} onChange={(ev) => setS(ev.target.value)} />
        </label>
        <label>
          <span style={label}>To</span>
          <input className="r2-st-date" type="date" value={e} max={today} min={s || undefined} onChange={(ev) => setE(ev.target.value)} />
        </label>
        <button
          type="button"
          disabled={!valid}
          onClick={() => valid && onApply(s, e)}
          style={{ height: 44, borderRadius: 99, border: 0, background: valid ? "var(--r2-lime)" : "var(--r2-surface2)", color: valid ? "var(--r2-ink)" : "var(--r2-muted)", fontFamily: "var(--r2-font-body)", fontWeight: 800, fontSize: 15, cursor: valid ? "pointer" : "default" }}
        >
          Show these days
        </button>
      </div>
    </div>
  );
}

function StatsSkeleton() {
  return (
    <div aria-busy data-testid="r2-stats-loading" className="r2-st-grid">
      <div className="r2-st-row" style={{ ["--r2-cols" as string]: "minmax(0,2fr) minmax(0,1fr)" } as React.CSSProperties}>
        <Skeleton height={340} radius={20} />
        <Skeleton height={340} radius={20} />
      </div>
      <div className="r2-st-row" style={{ ["--r2-cols" as string]: "minmax(0,1fr) minmax(0,1fr)" } as React.CSSProperties}>
        <Skeleton height={220} radius={20} />
        <Skeleton height={220} radius={20} />
      </div>
    </div>
  );
}

export function StatsPage({ period: p, start: s, end: e }: { period?: string; start?: string; end?: string }) {
  const initial: Choice = (OPTIONS.some((o) => o.id === p) ? p : "week") as Choice;
  const [choice, setChoice] = useState<Choice>(initial === "custom" && !(DATE_RE.test(s ?? "") && DATE_RE.test(e ?? "")) ? "week" : initial);
  const [range, setRange] = useState<{ start: string; end: string }>({ start: DATE_RE.test(s ?? "") ? s! : "", end: DATE_RE.test(e ?? "") ? e! : "" });
  const [open, setOpen] = useState(false);

  const params: LeagueParams = useMemo(
    () => ({
      period: choice as PeriodPreset,
      ...(choice === "custom" ? { start: range.start, end: range.end } : {}),
      // The shell and the stats view share one cache; "stats" is a lean view like "feed".
      view: "stats",
    }),
    [choice, range]
  );
  const { data, error, loading, reload } = useLeague(params);
  const fresh = data?.r2?.stats as R2Stats | undefined;
  const last = useRef<R2Stats | undefined>(undefined);
  if (fresh) last.current = fresh;
  const stats = fresh ?? last.current;
  const today: string = data?.todayDate ?? stats?.end ?? "";

  const url = (c: Choice, r: { start: string; end: string }) => {
    const q = new URLSearchParams();
    if (c !== "week") q.set("period", c);
    if (c === "custom") {
      q.set("start", r.start);
      q.set("end", r.end);
    }
    window.history.replaceState(null, "", `${window.location.pathname}${q.toString() ? `?${q}` : ""}`);
  };
  const pick = (c: Choice) => {
    if (c === "custom") {
      setOpen((v) => !v);
      return;
    }
    setOpen(false);
    setChoice(c);
    url(c, range);
  };

  const rows = useMemo(() => (stats ? packRows(stats.blocks) : []), [stats]);
  const accent = stats ? stats.color : ({ today: "#E6EB5E", week: "#FF8A3D", month: "#B79CF5", all: "#F2A7C3" } as Record<string, string>)[choice] ?? "#FF8A3D";
  const dim = loading && !!stats && !fresh;
  const customStart = range.start || stats?.start || today;
  const customEnd = range.end || stats?.end || today;

  const selector = (
    <div style={{ position: "relative" }} className="r2-st-selector">
      <PeriodSelector options={OPTIONS} value={choice} onChange={pick} ariaLabel="Statistics period" activeColor={accent} />
      {open ? (
        <CustomRange
          today={today || customEnd}
          start={customStart}
          end={customEnd}
          onClose={() => setOpen(false)}
          onApply={(a, b) => {
            const r = { start: a, end: b };
            setRange(r);
            setChoice("custom");
            setOpen(false);
            url("custom", r);
          }}
        />
      ) : null}
    </div>
  );

  return (
    <div className="r2-st" data-testid="r2-stats" data-period={stats?.period ?? choice} style={{ ["--r2-accent" as string]: accent } as React.CSSProperties}>
      <PageHeader title="Statistics" subline={
          stats ? (
            <>
              <span className="max-md:hidden">{stats.subline}</span>
              <span className="md:hidden">{stats.sublineShort}</span>
            </>
          ) : (
            <Skeleton width={320} height={20} />
          )
        } right={selector} />
      {error && !stats ? (
        <div style={{ marginTop: 32 }}>
          <ErrorState title="Couldn't load the statistics" message={error} onRetry={() => void reload()} />
        </div>
      ) : !stats ? (
        <StatsSkeleton />
      ) : (
        <div style={{ opacity: dim ? 0.55 : 1, transition: "opacity var(--r2-t-base) var(--r2-ease-out)" }}>
          {stats.lowData ? (
            <div style={{ marginTop: 32 }}>
              <NumeralBand numeral={stats.lowData.numeral} headline={stats.lowData.title} sub={stats.lowData.sentence} color={accent} index={0} />
            </div>
          ) : null}
          <div className="r2-st-grid" style={stats.lowData ? { marginTop: 24 } : undefined} key={`${stats.period}-${stats.start}-${stats.end}`}>
            {(() => {
              let i = 0;
              return rows.map((row) =>
                row.kind === "band" ? (
                  <div key={row.key}>
                    <StatsBlock block={row.blocks[0]} index={i++} />
                  </div>
                ) : (
                  <div
                    key={row.key}
                    className={row.hero ? "r2-st-row r2-st-hero-row" : "r2-st-row"}
                    style={{ ["--r2-cols" as string]: row.cols.split(" ").map((c) => `minmax(0,${c})`).join(" ") } as React.CSSProperties}
                  >
                    {row.blocks.map((b) => (
                      <StatsBlock key={b.id} block={b} index={i++} />
                    ))}
                  </div>
                )
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}
