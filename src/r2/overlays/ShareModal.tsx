"use client";

import React, { useMemo, useState } from "react";
import { Download, Share2 } from "lucide-react";
import { GAMES } from "@/lib/constants";
import { addDays, mondayOf } from "@/lib/analytics/dates";
import type { GameSlug, Player } from "@/lib/types";
import { CARD_H, CARD_W } from "@/lib/share/render";
import { OpsCanvas } from "@/components/ShareCanvas";
import { exportCard, useShareCard } from "@/lib/client/useShareCard";
import { useRoomSnapshot } from "@/r2/hooks/useLeague";
import { usePhone } from "@/r2/hooks/useMedia";
import { playerColorOf } from "@/r2/tokens";
import { GameIcon } from "@/r2/ui/GameIcon";
import { Modal } from "./Modal";

export type ShareCardType = "player" | "game" | "league";
export type SharePeriod = "today" | "week" | "month" | "all";

const CARDS: { id: ShareCardType; label: string }[] = [
  { id: "player", label: "Player" },
  { id: "game", label: "Game" },
  { id: "league", label: "League" },
];
const PERIODS: Record<ShareCardType, SharePeriod[]> = {
  player: ["today", "week", "month", "all"],
  game: ["week", "month"],
  league: ["week"],
};
const PERIOD_LABEL: Record<SharePeriod, string> = { today: "Today", week: "This week", month: "Month", all: "All time" };
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

interface DateChip {
  /** Anchor date sent to the card API (a day inside the day / week / month). */
  date: string;
  label: string;
}

function dowOf(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12)).getUTCDay();
}

/** Recent days, weeks or months ending today; none for all time. */
export function dateChipsFor(period: SharePeriod, today: string): DateChip[] {
  if (period === "today") {
    return Array.from({ length: 7 }, (_, i) => {
      const date = addDays(today, -i);
      return { date, label: i === 0 ? "Today" : i === 1 ? "Yesterday" : `${WEEKDAYS[dowOf(date)]} ${Number(date.slice(8))}` };
    });
  }
  if (period === "week") {
    const monday = mondayOf(today);
    return Array.from({ length: 5 }, (_, i) => {
      const date = addDays(monday, -7 * i);
      return { date, label: i === 0 ? "This week" : i === 1 ? "Last week" : `${Number(date.slice(8))} ${MONTHS[Number(date.slice(5, 7)) - 1]}` };
    });
  }
  if (period === "month") {
    let y = Number(today.slice(0, 4));
    let m = Number(today.slice(5, 7));
    return Array.from({ length: 4 }, () => {
      const date = `${y}-${String(m).padStart(2, "0")}-01`;
      const label = MONTHS[m - 1];
      m -= 1;
      if (m === 0) {
        m = 12;
        y -= 1;
      }
      return { date, label };
    });
  }
  return [];
}

/** The chip anchor an arbitrary date belongs to for this period. */
function anchorFor(period: SharePeriod, date: string): string {
  if (period === "week") return mondayOf(date);
  if (period === "month") return `${date.slice(0, 7)}-01`;
  return date;
}

function cardQueryFor(o: { type: ShareCardType; period: SharePeriod; date: string; playerId: string; gameSlug: string }): string {
  const q = new URLSearchParams();
  if (o.type === "league") {
    q.set("kind", "league");
    q.set("date", o.date);
  } else if (o.type === "game") {
    if (!o.gameSlug) return "";
    q.set("kind", "game");
    q.set("game", o.gameSlug);
    q.set("period", o.period);
    q.set("date", o.date);
  } else {
    if (!o.playerId) return "";
    q.set("kind", o.period);
    q.set("player", o.playerId);
    if (o.period === "all") q.set("period", "all");
    else q.set("date", o.date);
  }
  return q.toString();
}

/** Fits the fixed 1080x1350 card into a fixed preview width (540 on desktop, 132 on phone). */
function Preview({ width, children, loading, errored }: { width: number; children: React.ReactNode; loading: boolean; errored: boolean }) {
  const scale = width / CARD_W;
  return (
    <div data-testid="r2-share-preview" style={{ width, height: Math.round(CARD_H * scale), flex: "none", position: "relative", overflow: "hidden", borderRadius: width > 200 ? 24 : 10, background: "var(--r2-surface2)" }}>
      {loading ? (
        <div className={errored ? undefined : "animate-pulse"} style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", padding: 8, textAlign: "center", fontSize: width > 200 ? 15 : 11, fontWeight: 700, color: "var(--r2-muted)" }}>
          {errored ? "Couldn't load this card" : ""}
        </div>
      ) : (
        <div style={{ width: CARD_W, height: CARD_H, transform: `scale(${scale})`, transformOrigin: "top left" }}>{children}</div>
      )}
    </div>
  );
}

export interface ShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Card type the menu opens on: where you came from. */
  card: ShareCardType;
  /** Player pre-picked (the page's player, or the signed-in one). */
  playerId?: string;
  /** Game pre-picked. */
  gameSlug?: GameSlug | string;
  /** Period pre-picked (default: this week). */
  period?: SharePeriod;
  /** Day inside the week / month / day to open on (default: today). */
  date?: string;
}

/** The one r2 share menu: modal on desktop, bottom sheet on phone. The preview is the real card from the share renderer. */
export function ShareModal(props: ShareModalProps) {
  // Mount the body only while open, so every opening starts from the page you came from.
  return props.isOpen ? <ShareBody {...props} /> : null;
}

function ShareBody({ onClose, card, playerId, gameSlug, period: period0 = "week", date: date0 }: ShareModalProps) {
  const phone = usePhone();
  const { data } = useRoomSnapshot();
  const today: string = data?.todayDate ?? new Date().toISOString().slice(0, 10);
  const players: Player[] = useMemo(() => data?.players ?? [], [data]);
  const games: GameSlug[] = useMemo(() => (data?.room?.activeGames as GameSlug[] | undefined) ?? (data?.games?.map((g: { slug: GameSlug }) => g.slug) ?? []), [data]);
  const origin = useMemo(() => ({ card, playerId, gameSlug }), []); // eslint-disable-line react-hooks/exhaustive-deps

  const [type, setType] = useState<ShareCardType>(card);
  const [pid, setPid] = useState(playerId ?? "");
  const [slug, setSlug] = useState<string>(gameSlug ?? "");
  const [period, setPeriod] = useState<SharePeriod>(PERIODS[card].includes(period0) ? period0 : "week");
  const [date, setDate] = useState(() => anchorFor(PERIODS[card].includes(period0) ? period0 : "week", date0 ?? today));

  const playerId2 = pid || players[0]?.id || "";
  const slug2 = slug || (games.includes("maptap" as GameSlug) ? "maptap" : games[0]) || "";
  const player = players.find((p) => p.id === playerId2);

  const query = cardQueryFor({ type, period, date, playerId: playerId2, gameSlug: slug2 });
  const { ops, loading, errored } = useShareCard(true, query);
  const fileName = `puzzleague-${type}-${period}-${date}.png`;

  const chips = dateChipsFor(period, today);
  // A date outside the recent chips (an older week from the League page) still shows as a selected chip.
  const shownChips = period === "all" || chips.some((c) => c.date === date) ? chips : [{ date, label: period === "week" ? `${Number(date.slice(8))} ${MONTHS[Number(date.slice(5, 7)) - 1]}` : MONTHS[Number(date.slice(5, 7)) - 1] }, ...chips];

  const pickType = (t: ShareCardType) => {
    setType(t);
    if (!PERIODS[t].includes(period)) {
      setPeriod("week");
      setDate(anchorFor("week", today));
    }
  };
  const pickPeriod = (p: SharePeriod) => {
    setPeriod(p);
    setDate(anchorFor(p, today));
  };

  const dateLabel = shownChips.find((c) => c.date === date)?.label;
  const periodTitle = period === "all" ? "All time" : period === "month" ? dateLabel ?? "Month" : period === "week" ? (dateLabel === "This week" || dateLabel === "Last week" ? dateLabel : `Week of ${dateLabel}`) : dateLabel ?? "Today";
  const subject = type === "player" ? player?.name : type === "game" ? GAMES[slug2 as GameSlug]?.shortName : "League";
  const heading = `${subject ?? ""} · ${periodTitle}`.toUpperCase();
  const originName = origin.card === "player" ? `${players.find((p) => p.id === origin.playerId)?.name ?? "the player"}'s page` : origin.card === "game" ? `${GAMES[origin.gameSlug as GameSlug]?.shortName ?? "the game"}'s page` : "the League page";
  const note = `Opened from ${originName}, so it is picked. Switch card, ${type === "league" ? "week" : type === "game" ? "game" : "player"} or period any time.`;

  const seg = (items: { id: string; label: string }[], value: string, onPick: (id: string) => void, label: string) => (
    <div role="tablist" aria-label={label} style={{ display: "flex", width: phone ? "100%" : "fit-content", maxWidth: "100%", padding: 4, gap: 4, borderRadius: 99, background: "var(--r2-surface2)" }}>
      {items.map((it) => {
        const on = it.id === value;
        return (
          <button key={it.id} type="button" role="tab" aria-selected={on} onClick={() => onPick(it.id)} style={{ flex: phone ? 1 : "none", minWidth: 0, height: phone ? 32 : 38, padding: phone ? "0 6px" : "0 14px", borderRadius: 99, border: 0, background: on ? "var(--r2-lime)" : "transparent", color: on ? "var(--r2-ink)" : "var(--r2-muted)", fontFamily: "var(--r2-font-body)", fontSize: 14, fontWeight: 700, whiteSpace: "nowrap", cursor: "pointer" }}>
            {it.label}
          </button>
        );
      })}
    </div>
  );
  const section = (label: string, body: React.ReactNode) => (
    <div>
      <div className="r2-label" style={{ marginBottom: 8 }}>{label}</div>
      {body}
    </div>
  );
  const chipStyle = (on: boolean): React.CSSProperties => ({ display: "inline-flex", alignItems: "center", justifyContent: phone ? "flex-start" : "center", gap: 8, height: phone ? 36 : 38, minWidth: 0, padding: "0 14px 0 6px", borderRadius: 99, border: 0, background: on ? "var(--r2-lime)" : "var(--r2-surface2)", color: on ? "var(--r2-ink)" : "var(--r2-text)", fontFamily: "var(--r2-font-body)", fontSize: 14, fontWeight: 700, whiteSpace: "nowrap", cursor: "pointer" });
  const dateChipStyle = (on: boolean): React.CSSProperties => ({ ...chipStyle(on), justifyContent: "center", padding: "0 16px" });
  const grid: React.CSSProperties = phone ? { display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 8 } : { display: "flex", flexWrap: "wrap", gap: 8 };

  const actions = (
    <div style={{ display: "flex", gap: 12 }}>
      <button type="button" className="r2-btn r2-btn-outline" style={{ flex: 1 }} disabled={ops.length === 0} onClick={() => void exportCard(ops, fileName, false)} data-testid="r2-share-download">
        <Download size={18} aria-hidden /> Download
      </button>
      <button type="button" className="r2-btn r2-btn-lime" style={{ flex: 1 }} disabled={ops.length === 0} onClick={() => void exportCard(ops, fileName, true)} data-testid="r2-share-send">
        <Share2 size={18} aria-hidden /> Share
      </button>
    </div>
  );

  const preview = (
    <Preview width={phone ? 132 : 540} loading={loading} errored={errored}>
      <OpsCanvas ops={ops} />
    </Preview>
  );

  const controls = (
    <>
      {section("Card", seg(CARDS, type, (id) => pickType(id as ShareCardType), "Card"))}
      {type === "player"
        ? section(
            "Player",
            <div style={grid}>
              {players.map((p) => (
                <button key={p.id} type="button" aria-pressed={p.id === playerId2} onClick={() => setPid(p.id)} style={chipStyle(p.id === playerId2)}>
                  <span aria-hidden style={{ width: 22, height: 22, flex: "none", borderRadius: 99, background: playerColorOf({ color: p.color, slug: p.slug }), boxShadow: "inset 0 0 0 1.5px var(--r2-ink)", color: "var(--r2-ink)", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 800 }}>
                    {p.avatarInitials?.[0] ?? p.name[0]}
                  </span>
                  <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{p.name}</span>
                </button>
              ))}
            </div>
          )
        : type === "game"
          ? section(
              "Game",
              <div style={grid}>
                {games.map((g) => (
                  <button key={g} type="button" aria-pressed={g === slug2} onClick={() => setSlug(g)} style={chipStyle(g === slug2)}>
                    <GameIcon slug={g} size={24} />
                    <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{GAMES[g]?.shortName ?? g}</span>
                  </button>
                ))}
              </div>
            )
          : <p style={{ margin: 0, fontSize: 14, fontWeight: 600, color: "var(--r2-muted)", lineHeight: 1.4 }}>The league card covers the whole group for the week.</p>}
      {section(
        "Period",
        seg(PERIODS[type].map((p) => ({ id: p, label: phone && p === "all" ? "All" : PERIOD_LABEL[p] })), period, (id) => pickPeriod(id as SharePeriod), "Period")
      )}
      {shownChips.length > 0
        ? section(
            period === "today" ? "Day" : period === "week" ? "Week" : "Month",
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {shownChips.map((c) => (
                <button key={c.date} type="button" aria-pressed={c.date === date} onClick={() => setDate(c.date)} style={dateChipStyle(c.date === date)}>
                  {c.label}
                </button>
              ))}
            </div>
          )
        : null}
    </>
  );

  return (
    <Modal open onClose={onClose} label="Share card" title="Share" width={960} testId="r2-share-modal" footer={phone ? actions : undefined}>
      {phone ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ display: "flex", gap: 16, alignItems: "flex-start" }}>
            {preview}
            <div style={{ minWidth: 0 }}>
              <div className="r2-display" style={{ fontSize: 22, lineHeight: 1.05 }}>{heading}</div>
              <p style={{ margin: "6px 0 0", fontSize: 13, fontWeight: 600, color: "var(--r2-muted)", lineHeight: 1.35 }}>{note}</p>
            </div>
          </div>
          {controls}
        </div>
      ) : (
        <div style={{ display: "flex", gap: 28, alignItems: "stretch" }}>
          {preview}
          <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 20 }}>
            <p style={{ margin: 0, fontSize: 15, fontWeight: 600, color: "var(--r2-muted)", lineHeight: 1.4 }}>{note}</p>
            {controls}
            <div style={{ marginTop: "auto", paddingTop: 8 }}>{actions}</div>
          </div>
        </div>
      )}
    </Modal>
  );
}
