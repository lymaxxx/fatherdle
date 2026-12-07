"use client";

import React, { useState } from "react";
import {
  Card,
  CapsuleRun,
  Chip,
  DensityCurve,
  DistributionColumns,
  Dock,
  EmptyState,
  ErrorState,
  GameIcon,
  HBar,
  Header,
  Logo,
  PageHeader,
  PeriodSelector,
  PhoneBar,
  PlaceStrip,
  PlayerCircle,
  Pill,
  PointsSticker,
  Ring,
  SectionHeading,
  Skeleton,
  StandingsBar,
  StatusChip,
  Sticker,
  WrappedPill,
} from "@/r2/ui";
import { R2_COLORS, R2_GAME_ICONS } from "@/r2/tokens";

const PLAYERS = [
  { name: "Chris", i: "C", color: R2_COLORS.lime, pts: 62, wins: 3, counted: 5, days: [1, 1, 1, 0, 0, 0, 0] },
  { name: "Alex", i: "A", color: R2_COLORS.orange, pts: 59, wins: 2, counted: 4, days: [0, 1, 1, 0, 0, 0, 0] },
  { name: "Maya", i: "M", color: R2_COLORS.sand, pts: 51, wins: 1, counted: 5, days: [1, 0, 0, 0, 0, 0, 0] },
  { name: "Sam", i: "S", color: R2_COLORS.sky, pts: 38, wins: 0, counted: 3, days: [0, 0, 0, 0, 0, 0, 0] },
  { name: "Jo", i: "J", color: R2_COLORS.olive, pts: 22, wins: 0, counted: 2, days: [0, 0, 0, 0, 0, 0, 0] },
];

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div className="r2-display" style={{ fontSize: 14, letterSpacing: "0.08em", color: "var(--r2-muted)", textTransform: "uppercase" }}>
        {title}
      </div>
      {children}
    </section>
  );
}

function KitBody({ mode }: { mode: "dark" | "light" }) {
  const [period, setPeriod] = useState("week");
  const noop = () => {};
  return (
    <div data-r2 data-mode={mode} style={{ minHeight: 0, padding: "0 0 48px", position: "relative" }}>
      <div style={{ padding: "16px var(--r2-margin) 0" }} className="r2-display">
        <span style={{ fontSize: 14, letterSpacing: "0.1em", color: "var(--r2-muted)" }}>KIT · {mode.toUpperCase()}</span>
      </div>

      <div style={{ position: "relative", overflow: "hidden" }}>
        <Header
          alwaysVisible
          roomName="Dads"
          active="league"
          firstGame="maptap"
          meId="p_alex"
          meInitial="A"
          meColor={R2_COLORS.orange}
          wrapped={{ state: "open" }}
          onRoomClick={noop}
          onPaste={noop}
        />
      </div>

      <div style={{ padding: "var(--r2-section-gap) var(--r2-margin)", display: "flex", flexDirection: "column", gap: "var(--r2-section-gap)" }}>
        <Block title="Logo">
          <div style={{ display: "flex", gap: 32, alignItems: "center" }}>
            <Logo />
            <Logo small />
          </div>
        </Block>

        <Block title="Wrapped pill · locked / open / seen / active">
          <div style={{ display: "flex", gap: 24, alignItems: "center", flexWrap: "wrap", paddingTop: 12 }}>
            <WrappedPill state="locked" countdown="6D 14H" />
            <WrappedPill state="open" />
            <WrappedPill state="seen" />
            <WrappedPill state="active" />
          </div>
        </Block>

        <Block title="Header tabs / Pill">
          <div style={{ display: "flex", gap: 4 }}>
            <Pill active>League</Pill>
            <Pill>Feed</Pill>
            <Pill>Statistics</Pill>
          </div>
        </Block>

        <Block title="PageHeader · SectionHeading · PeriodSelector">
          <PageHeader
            title="League"
            subline="Week 47 · Thursday · 3 days to play"
            right={
              <PeriodSelector
                value={period}
                onChange={setPeriod}
                options={[
                  { id: "today", label: "Today" },
                  { id: "week", label: "This week" },
                  { id: "prev", label: "Previous leagues" },
                ]}
              />
            }
          />
          <SectionHeading sentence="9 of 15 counted · a game counts once half the active players post">Games today</SectionHeading>
        </Block>

        <Block title="StandingsBar · big (default / you / pending) and small">
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {PLAYERS.map((p, i) => (
              <StandingsBar
                key={p.name}
                place={i + 1}
                name={p.name}
                initials={p.i}
                color={p.color}
                points={p.pts}
                subline={`${p.counted} counted${p.wins ? ` · ${p.wins} win${p.wins > 1 ? "s" : ""}` : ""}`}
                days={p.days.map(Boolean)}
                state={p.name === "Alex" ? "you" : "default"}
                scale={1 / 62}
                index={i}
              />
            ))}
            <StandingsBar place={6} name="Dan" initials="D" color={R2_COLORS.violet} points={null} state="pending" scale={1 / 62} index={5} />
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8, maxWidth: 560 }}>
            {PLAYERS.slice(0, 2).map((p, i) => (
              <StandingsBar key={p.name} size="small" place={i + 6} name={p.name} color={p.color} points={p.pts} state={p.name === "Alex" ? "you" : "default"} scale={1 / 62} index={i} />
            ))}
            <StandingsBar size="small" place={8} name="Duncan" color={R2_COLORS.sky} points={null} state="pending" scale={1 / 62} />
          </div>
          <Card color="var(--r2-paper)" padding={24} style={{ maxWidth: 760 }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <StandingsBar onPaper place={2} name="Alex" initials="A" color={R2_COLORS.sky} points={59} subline="4 counted · 2 wins" days={[1, 1, 0, 0, 0, 0, 0].map(Boolean)} scale={1 / 62} />
              <StandingsBar onPaper place={6} name="Duncan" initials="D" color={R2_COLORS.sky} points={null} state="pending" scale={1 / 62} />
            </div>
          </Card>
        </Block>

        <Block title="GameIcon · all games, sizes">
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            {Object.keys(R2_GAME_ICONS)
              .filter((s) => s !== "custom")
              .map((s) => (
                <GameIcon key={s} slug={s} size={56} title={s} />
              ))}
          </div>
          <div style={{ display: "flex", gap: 20, alignItems: "flex-end" }}>
            {[24, 32, 40, 48, 64, 96].map((s) => (
              <GameIcon key={s} slug="maptap" size={s} />
            ))}
          </div>
        </Block>

        <Block title="PlayerCircle · sizes, 1st ring, dashed +N">
          <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
            <PlayerCircle initials="C" color={R2_COLORS.lime} size={52} />
            <PlayerCircle initials="A" color={R2_COLORS.orange} size={36} />
            <PlayerCircle initials="C" color={R2_COLORS.lime} size={22} ring="lime" />
            <PlayerCircle initials="M" color={R2_COLORS.sand} size={26} />
            <PlayerCircle initials="S" color={R2_COLORS.sky} size={26} ring="lime" />
            <PlayerCircle more={4} size={26} />
          </div>
        </Block>

        <Block title="Chip · StatusChip · Sticker">
          <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
            <Chip>2 Alex</Chip>
            <Chip tone="lime">Lime</Chip>
            <Chip tone="outline">Outline</Chip>
            <Chip tone="ink" display size="sm">
              YOU
            </Chip>
            <StatusChip counts />
            <StatusChip counts={false} />
          </div>
          <div style={{ display: "flex", gap: 56, alignItems: "center", padding: "24px 24px 8px" }}>
            <Card color={R2_COLORS.lime} padding={28} style={{ width: 220, height: 120 }}>
              <span className="r2-display" style={{ fontSize: 28 }}>
                WK 46
              </span>
              <Sticker corner="tr" size={64} rotate={10} stroke="var(--r2-bg)">
                <span className="r2-display" style={{ fontSize: 20 }}>
                  7
                </span>
              </Sticker>
            </Card>
            <PointsSticker points={68} size={120} rotate={-8} />
            <Sticker shape="burst" size={56} color="var(--r2-lime)" rotate={0}>
              <span className="r2-display" style={{ fontSize: 14 }}>
                REC
              </span>
            </Sticker>
            <Sticker size={72} color="var(--r2-orange)" sway rotate={6}>
              <span className="r2-display" style={{ fontSize: 26 }}>
                5🔥
              </span>
            </Sticker>
          </div>
        </Block>

        <Block title="CapsuleRun · PlaceStrip">
          <CapsuleRun days={[true, true, true, false, true, true, null, null, null]} labels={["M", "T", "W", "T", "F", "S", "S", "M", "T"]} />
          <PlaceStrip
            labelWidth={52}
            columns={["M", "T", "W", "T", "F", "S", "S"]}
            rows={[
              { id: "c", label: "Chris", places: [1, 2, 1, 3, 4, null, null] },
              { id: "a", label: "Alex", places: [2, 1, 3, 1, 2, null, null] },
            ]}
          />
        </Block>

        <Block title="Ring · DensityCurve · DistributionColumns · HBar (on colour and on surface)">
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 16 }}>
            <Card>
              <div style={{ display: "flex", gap: 20, alignItems: "center" }}>
                <Ring
                  size={140}
                  thickness={24}
                  segments={[
                    { value: 5, color: R2_COLORS.lime, label: "Chris" },
                    { value: 3, color: R2_COLORS.orange, label: "Alex" },
                    { value: 2, color: R2_COLORS.sand, label: "Maya" },
                  ]}
                >
                  <span className="r2-display" style={{ fontSize: 40 }}>
                    10
                  </span>
                </Ring>
                <div style={{ color: "var(--r2-muted)", fontSize: 13, fontWeight: 600 }}>Win share</div>
              </div>
            </Card>
            <Card color={R2_COLORS.teal}>
              <DensityCurve mean={0.74} sd={0.12} avgLabel="avg 742" minLabel="0" maxLabel="1000" />
            </Card>
            <Card color={R2_COLORS.orange}>
              <DistributionColumns
                bins={[
                  { label: "1", count: 0 },
                  { label: "2", count: 2 },
                  { label: "3", count: 7 },
                  { label: "4", count: 12, highlight: true },
                  { label: "5", count: 5 },
                  { label: "6", count: 1 },
                ]}
              />
            </Card>
            <Card>
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <HBar label="Round 1" value={82} max={100} color={R2_COLORS.orange} />
                <HBar label="Round 2" value={64} max={100} color={R2_COLORS.orange} index={1} />
                <HBar label="Round 3" value={91} max={100} color={R2_COLORS.orange} index={2} />
              </div>
            </Card>
            <Card color={R2_COLORS.sky} oversized="br" padding={28}>
              <HBar label="Alex" value={742} max={1000} valueLabel="742" color="var(--r2-ink)" track="rgba(18,18,18,0.15)" textColor="var(--r2-ink)" />
              <div style={{ marginTop: 12, color: "var(--r2-ink-muted)", fontSize: 13, fontWeight: 600 }}>Ink at 65% for muted text on colour · oversized corner (40)</div>
            </Card>
          </div>
        </Block>

        <Block title="Skeleton · EmptyState · ErrorState">
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 16 }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <Skeleton height="var(--r2-bar-h)" />
              <Skeleton height="var(--r2-bar-h)" width="80%" />
              <Skeleton height={20} width="40%" />
            </div>
            <EmptyState title="Nothing yet" body="Paste your first result to get the week going." action={<Chip tone="lime">Paste result</Chip>} />
            <ErrorState message="The league didn't load. Check your connection." onRetry={noop} />
          </div>
        </Block>
      </div>

      <div style={{ padding: "0 var(--r2-margin)", display: "flex", flexDirection: "column", gap: 24 }}>
        <Block title="PhoneBar and Dock">
          <div style={{ width: 390, maxWidth: "100%", position: "relative", overflow: "hidden", borderRadius: 24, border: "1px solid var(--r2-line)", transform: "translateZ(0)" }}>
            <PhoneBar alwaysVisible roomName="Dads" meInitial="A" meColor={R2_COLORS.sky} onRoomClick={noop} />
            <div style={{ height: 120 }} />
            <div style={{ position: "relative", height: 76 }}>
              <Dock alwaysVisible active="league" firstGame="maptap" meId="p_alex" onPaste={noop} />
            </div>
          </div>
        </Block>
      </div>
    </div>
  );
}

/** Dev-only preview of every primitive in dark and light. */
export function Kit() {
  return (
    <div>
      <KitBody mode="dark" />
      <KitBody mode="light" />
    </div>
  );
}
