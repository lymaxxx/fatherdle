"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, ClipboardPaste, TriangleAlert } from "lucide-react";
import type { Membership } from "@/lib/client/rooms";
import { apiFetch } from "@/lib/client/rooms";
import { gameOf } from "@/lib/constants";
import type { Player } from "@/lib/types";
import { usePasteResult, type PasteOutcome } from "@/lib/client/usePasteResult";
import { joinList, perRoomOutcome } from "@/lib/client/paste";
import { GameIcon } from "@/r2/ui/GameIcon";
import { Modal } from "./Modal";
import { gameIconOf } from "@/r2/tokens";

interface Place {
  place: number;
  slug: string;
  gameName: string;
  line: string;
  sub: string;
}

const ordinal = (n: number) => {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
};

/** Where the first saved result landed in the active room today (null when it can't be worked out). */
async function loadPlace(outcome: PasteOutcome, activeRoom: string, playerId: string, date: string): Promise<Place | null> {
  const first = outcome.results.find((r) => r.status === "saved" && r.room === activeRoom);
  if (!first) return null;
  try {
    const res = await apiFetch(`/api/league?preset=today&gameSlug=${encodeURIComponent(first.game)}&gameDate=${date}`);
    if (!res.ok) return null;
    const json = await res.json();
    const st = json.gamePage?.todayStanding as { rankings: Array<{ playerId: string; playerName: string; displayResult: string; placement: number }>; missingPlayers: unknown[] } | undefined;
    const mine = st?.rankings.find((r) => r.playerId === playerId);
    if (!st || !mine) return null;
    const leader = st.rankings[0];
    const left = st.missingPlayers.length;
    const tail = left > 0 ? `${left} ${left === 1 ? "player" : "players"} still to post.` : "Everyone has posted.";
    const tied = st.rankings.filter((r) => r.placement === mine.placement).length > 1;
    return {
      place: mine.placement,
      slug: first.game,
      gameName: first.gameName,
      line: mine.placement === 1 ? (tied ? "Joint first so far." : "You're 1st so far.") : `You're ${ordinal(mine.placement)} so far.`,
      sub: mine.placement === 1 ? tail : `${leader.playerName}'s ${leader.displayResult} is the one to beat. ${tail}`,
    };
  } catch {
    return null;
  }
}

export interface PasteModalProps {
  isOpen: boolean;
  onClose: () => void;
  players: Player[];
  activePlayerId: string;
  defaultDate: string;
  activeRoom?: string;
  memberships?: Membership[];
  onSubmitted: () => void;
}

/** r2 paste flow: textarea + live parse preview, multi-room footer, then a success card with where you landed. */
export function PasteModal({ isOpen, onClose, players, activePlayerId, defaultDate, activeRoom = "", memberships = [], onSubmitted }: PasteModalProps) {
  const router = useRouter();
  const p = usePasteResult({ isOpen, players, activePlayerId, defaultDate, activeRoom, memberships, onSubmitted });
  const [done, setDone] = useState<{ outcome: PasteOutcome; place: Place | null | undefined } | null>(null);

  useEffect(() => {
    if (!isOpen) setDone(null);
  }, [isOpen]);

  const n = p.preview.parsed.length;
  const multi = p.chosenRooms.length > 1;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const outcome = await p.submit();
    if (!outcome) return;
    setDone({ outcome, place: undefined });
    const place = await loadPlace(outcome, activeRoom, p.selectedPlayerId, p.leagueDate);
    setDone((d) => (d && d.outcome === outcome ? { outcome, place } : d));
  };

  if (done) {
    const { outcome, place } = done;
    const rooms = perRoomOutcome(outcome.results).filter((r) => r.room !== activeRoom);
    const here = perRoomOutcome(outcome.results).find((r) => r.room === activeRoom);
    const color = place ? gameIconOf(place.slug).base : "var(--r2-lime)";
    return (
      <Modal
        open={isOpen}
        onClose={onClose}
        label="Paste result"
        title="Paste result"
        width={560}
        testId="r2-paste-modal"
        footer={
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "flex-end", gap: 12 }}>
            <button type="button" className="r2-btn r2-btn-outline" onClick={() => { p.setRawText(""); setDone(null); }}>
              Paste another
            </button>
            <button type="button" data-autofocus className="r2-btn r2-btn-lime" onClick={() => { onClose(); router.push("/test"); }}>
              <ArrowRight size={18} aria-hidden /> See today&apos;s board
            </button>
          </div>
        }
      >
        <div data-testid="r2-paste-success" style={{ display: "flex", gap: 18, alignItems: "center", padding: 18, borderRadius: 24, background: color, color: "var(--r2-ink)" }}>
          <span aria-hidden style={{ width: 76, height: 76, flex: "none", borderRadius: 99, background: "var(--r2-paper)", border: "2px solid var(--r2-ink)", display: "inline-flex", alignItems: "center", justifyContent: "center", fontFamily: "var(--r2-font-display)", fontSize: 44, lineHeight: 1 }}>
            {place ? place.place : place === undefined ? "…" : <Check size={36} strokeWidth={3} />}
          </span>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: "0.08em", textTransform: "uppercase" }}>
              Saved{place ? ` · ${place.gameName}` : ""}
            </div>
            <div style={{ fontSize: 24, fontWeight: 800, letterSpacing: "-0.01em", lineHeight: 1.15, marginTop: 2 }}>
              {place ? place.line : here && here.saved > 0 ? `${here.saved} ${here.saved === 1 ? "result" : "results"} saved.` : outcome.summary.text}
            </div>
            <div style={{ fontSize: 14, fontWeight: 500, color: "var(--r2-ink-muted)", lineHeight: 1.35, marginTop: 2 }}>
              {place ? place.sub : place === undefined ? " " : outcome.summary.notes.join(" · ")}
            </div>
          </div>
        </div>
        {outcome.summary.notes.length > 0 && place ? (
          <p style={{ margin: "14px 0 0", fontSize: 13, color: "var(--r2-muted)" }}>{outcome.summary.notes.join(" · ")}</p>
        ) : null}
        {rooms.length > 0 ? (
          <div style={{ marginTop: 20 }}>
            <div className="r2-label" style={{ marginBottom: 10 }}>Also saved to</div>
            <div data-testid="r2-paste-rooms" style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {rooms.map((r) => {
                const ok = r.saved > 0;
                const label = ok ? r.name : r.skipped > 0 && r.duplicate === 0 ? `${r.name} · not tracked` : r.duplicate > 0 ? `${r.name} · already saved` : `${r.name} · no player`;
                return (
                  <span key={r.room} style={{ display: "inline-flex", alignItems: "center", gap: 6, height: 36, padding: "0 14px", borderRadius: 99, fontSize: 14, fontWeight: 700, background: ok ? "var(--r2-surface2)" : "transparent", color: ok ? "var(--r2-text)" : "var(--r2-muted)", border: ok ? "1.5px solid transparent" : "1.5px dashed var(--r2-line)" }}>
                    {label}
                    {ok ? <Check size={15} strokeWidth={3} aria-hidden /> : null}
                  </span>
                );
              })}
            </div>
          </div>
        ) : null}
      </Modal>
    );
  }

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      label="Paste result"
      title="Paste result"
      width={640}
      testId="r2-paste-modal"
      footer={
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {p.otherRooms.length > 0 ? (
            <div data-testid="room-targets" role="group" aria-label="Also save to" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
              <span style={{ fontSize: 13, fontWeight: 700, color: "var(--r2-muted)" }}>Also saving to</span>
              {p.otherRooms.map((m) => {
                const on = !p.skipRooms.includes(m.code);
                return (
                  <button
                    key={m.code}
                    type="button"
                    aria-pressed={on}
                    data-testid={`target-${m.code}`}
                    onClick={() => p.toggleRoom(m.code)}
                    style={{ display: "inline-flex", alignItems: "center", gap: 6, minHeight: 44, padding: "0 14px", borderRadius: 99, border: on ? "1.5px solid var(--r2-text)" : "1.5px dashed var(--r2-line)", background: on ? "var(--r2-surface2)" : "transparent", color: on ? "var(--r2-text)" : "var(--r2-muted)", textDecoration: on ? "none" : "line-through", fontFamily: "var(--r2-font-body)", fontSize: 14, fontWeight: 700, cursor: "pointer" }}
                  >
                    {m.roomName}
                    {on ? <Check size={15} strokeWidth={3} aria-hidden /> : null}
                  </button>
                );
              })}
            </div>
          ) : null}
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 12 }}>
            <button type="button" className="r2-btn r2-btn-outline" onClick={onClose}>Cancel</button>
            <button type="submit" form="r2-paste-form" data-testid="r2-paste-submit" className="r2-btn r2-btn-lime" disabled={p.isSubmitting || n === 0}>
              {p.isSubmitting ? "Saving…" : multi ? `Submit to ${p.chosenRooms.length} rooms` : n > 0 ? `Submit ${n} ${n === 1 ? "result" : "results"}` : "Submit"}
            </button>
          </div>
        </div>
      }
    >
      <form id="r2-paste-form" onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 8 }}>
            <label htmlFor="r2-paste-text" className="r2-label">Share text</label>
            <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
              {p.rawText ? <button type="button" className="r2-btn r2-btn-ghost" style={{ height: 44 }} onClick={() => p.setRawText("")}>Clear</button> : null}
              <button type="button" className="r2-btn r2-btn-lime" style={{ height: 44 }} onClick={p.pasteFromClipboard}>
                <ClipboardPaste size={17} aria-hidden /> Paste
              </button>
            </div>
          </div>
          <textarea
            id="r2-paste-text"
            data-testid="r2-paste-text"
            rows={5}
            value={p.rawText}
            onChange={(e) => p.setRawText(e.target.value)}
            placeholder={"Paste your share text from Wordle, MapTap, Connections, Strands, GeoGuessr and the rest.\n\nSeveral games at once is fine: Puzzleague splits and identifies them."}
            className="r2-field"
            style={{ height: "auto", minHeight: 132, padding: 14, borderRadius: 20, resize: "vertical", fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontSize: 13, fontWeight: 500, lineHeight: 1.45 }}
          />
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <div style={{ minWidth: 0 }}>
            <label htmlFor="r2-paste-player" className="r2-label" style={{ display: "block", marginBottom: 6 }}>Player</label>
            <select id="r2-paste-player" className="r2-field" value={p.selectedPlayerId} onChange={(e) => p.setSelectedPlayerId(e.target.value)}>
              {players.map((pl) => (
                <option key={pl.id} value={pl.id}>{pl.name}</option>
              ))}
            </select>
          </div>
          <div style={{ minWidth: 0 }}>
            <label htmlFor="r2-paste-date" className="r2-label" style={{ display: "block", marginBottom: 6 }}>Date (London)</label>
            <input id="r2-paste-date" type="date" className="r2-field" value={p.leagueDate} max={defaultDate} onChange={(e) => p.setLeagueDate(e.target.value)} />
          </div>
        </div>

        <div>
          <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", marginBottom: 8 }}>
            <span className="r2-label">Detected games ({n})</span>
            {p.preview.unrecognisedBlocks.length > 0 ? (
              <span style={{ fontSize: 12, fontWeight: 700, color: "var(--r2-hot)" }}>{p.preview.unrecognisedBlocks.length} unrecognised block(s)</span>
            ) : null}
          </div>
          {n === 0 ? (
            <div style={{ padding: 14, borderRadius: 16, border: "1.5px dashed var(--r2-line)", fontSize: 13, color: "var(--r2-muted)", lineHeight: 1.45 }}>
              Nothing detected yet. Copy a result from a game and tap Paste.
            </div>
          ) : (
            <ul data-testid="r2-paste-detected" style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 8 }}>
              {p.preview.parsed.map((item, idx) => {
                const g = gameOf(item.gameSlug);
                const off = p.notTrackedIn(item.gameSlug);
                return (
                  <li key={`${item.gameSlug}_${idx}`} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 14px", borderRadius: 16, background: "var(--r2-surface2)" }}>
                    <GameIcon slug={item.gameSlug} size={36} />
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontSize: 14, fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {g.name}
                        {item.puzzleId ? <span style={{ marginLeft: 6, fontSize: 12, fontWeight: 500, color: "var(--r2-muted)" }}>{item.puzzleId}</span> : null}
                      </div>
                      {off.length > 0 ? (
                        <div data-testid="not-tracked" style={{ fontSize: 12, fontWeight: 700, color: "var(--r2-hot)" }}>not tracked in {joinList(off)}</div>
                      ) : (
                        <div style={{ fontSize: 12, color: "var(--r2-muted)" }}>{g.rankingDirection === "lower" ? "Lower is better" : "Higher is better"}</div>
                      )}
                    </div>
                    <div className="r2-display r2-num" style={{ fontSize: 24, lineHeight: 1, flex: "none" }}>{item.displayResult}</div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {p.errorMsg ? (
          <div role="alert" style={{ display: "flex", alignItems: "center", gap: 10, padding: "12px 14px", borderRadius: 16, background: "color-mix(in srgb, var(--r2-hot) 16%, transparent)", color: "var(--r2-hot)", fontSize: 14, fontWeight: 700 }}>
            <TriangleAlert size={18} aria-hidden style={{ flex: "none" }} /> <span>{p.errorMsg}</span>
          </div>
        ) : null}
      </form>
    </Modal>
  );
}
