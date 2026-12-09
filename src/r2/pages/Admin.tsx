"use client";

import React, { useState } from "react";
import { Check, Link2 } from "lucide-react";
import { ACTIVE_GAME_SLUGS, GAMES } from "@/lib/constants";
import { copyText, inviteLink } from "@/lib/client/rooms";
import { ADMIN_COLORS, gameTracking, nextDisabledGames, offSinceLabel } from "@/lib/client/admin";
import { adminCall, useAdmin } from "@/lib/client/useAdmin";
import { useShellData } from "@/r2/hooks/useShellData";
import { invalidateLeague } from "@/r2/hooks/useLeague";
import { GameIcon } from "@/r2/ui/GameIcon";
import { PlayerCircle } from "@/r2/ui/PlayerCircle";
import { ChatImportSection } from "@/r2/pages/ChatImportSection";
import { Modal } from "@/r2/overlays/Modal";
import { playerColorOf } from "@/r2/tokens";

const h1: React.CSSProperties = { margin: 0, fontFamily: "var(--r2-font-display)", fontWeight: 400, fontSize: "var(--r2-fs-display)", lineHeight: 0.92, textTransform: "uppercase" };
const h2: React.CSSProperties = { margin: 0, fontFamily: "var(--r2-font-display)", fontWeight: 400, fontSize: 24, lineHeight: 1, textTransform: "uppercase", letterSpacing: "0.01em" };

interface Confirm {
  title: string;
  text: string;
  yes: string;
  run: () => void;
}

/** Admin at /test/admin: PIN login, room settings, game switches and player management. Same /api/admin as v1. */
export function Admin() {
  const shell = useShellData();
  const a = useAdmin({ onChanged: () => { invalidateLeague(); void shell.reload(); } });
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [linkCopied, setLinkCopied] = useState(false);
  const [newPin, setNewPin] = useState("");
  const [newName, setNewName] = useState("");
  const [mergeTarget, setMergeTarget] = useState<Record<string, string>>({});

  // The original league keeps its admin password (same rule as v1).
  const legacy = shell.roomCode === "DADS";

  const crumb = `${shell.roomName || "Room"} · admin`;

  if (a.authed === null) {
    return <div style={{ padding: "40px 0", color: "var(--r2-muted)", fontSize: 15 }}>Loading…</div>;
  }

  if (!a.authed) {
    return (
      <form onSubmit={a.login} data-testid="r2-admin-login" style={{ maxWidth: 440, margin: "0 auto", display: "flex", flexDirection: "column", gap: 18 }}>
        <div className="r2-label">{crumb}</div>
        <h1 style={h1}>{legacy ? "Admin password" : "Room PIN"}</h1>
        <p style={{ margin: 0, fontSize: 15, color: "var(--r2-muted)", lineHeight: 1.45 }}>
          {legacy ? "This is the original league. Use the admin password." : "Enter the PIN from when the room was created."}
        </p>
        <input
          type="password"
          data-testid="admin-pin"
          aria-label={legacy ? "Admin password" : "Room PIN"}
          inputMode={legacy ? "text" : "numeric"}
          autoComplete="off"
          autoFocus
          value={a.password}
          onChange={(e) => a.setPassword(e.target.value)}
          className="r2-field"
          style={{ height: 64, fontSize: 28, letterSpacing: "0.3em", textAlign: "center" }}
        />
        {a.message ? <p role="alert" style={{ margin: 0, fontSize: 14, fontWeight: 700, color: "var(--r2-hot)" }}>{a.message.text}</p> : null}
        <button type="submit" data-testid="admin-unlock" className="r2-btn r2-btn-lime r2-btn-lg" disabled={a.busy || !a.password}>Unlock admin</button>
      </form>
    );
  }

  const room = a.room;
  return (
    <div className="r2-ov" style={{ maxWidth: 760, margin: "0 auto", display: "flex", flexDirection: "column", gap: 20 }}>
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 16 }}>
        <div>
          <div className="r2-label" style={{ marginBottom: 8 }}>{crumb}</div>
          <h1 style={h1}>Room settings</h1>
        </div>
        <button type="button" className="r2-btn r2-btn-outline" onClick={() => void a.logout()}>Log out</button>
      </div>

      <div role="status" aria-live="polite">
        {a.message ? (
          <div style={{ padding: "12px 16px", borderRadius: 16, fontSize: 14, fontWeight: 700, background: a.message.kind === "ok" ? "color-mix(in srgb, var(--r2-lime) 22%, transparent)" : "color-mix(in srgb, var(--r2-hot) 16%, transparent)", color: a.message.kind === "ok" ? "var(--r2-text)" : "var(--r2-hot)" }}>
            {a.message.text}
          </div>
        ) : null}
      </div>

      {room ? (
        <section data-testid="admin-room" style={{ borderRadius: 28, padding: 20, background: "var(--r2-lime)", color: "var(--r2-ink)", display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="r2-label" style={{ color: "var(--r2-ink-muted)" }}>Room</div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <input aria-label="Room name" data-testid="admin-room-name" value={a.roomName} maxLength={40} onChange={(e) => a.setRoomName(e.target.value)} className="r2-field" style={{ flex: "1 1 200px", background: "var(--r2-paper)", color: "var(--r2-ink)", borderRadius: 99 }} />
            <button type="button" className="r2-btn r2-btn-ink" disabled={a.busy || !a.roomName.trim() || a.roomName.trim() === room.name} onClick={() => void a.run({ action: "update-room", name: a.roomName.trim() }, "Room renamed.")}>Save</button>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
            <span data-testid="admin-room-code" className="r2-display" style={{ fontSize: 56, lineHeight: 1, letterSpacing: "0.06em" }}>{room.code}</span>
            <button type="button" className="r2-btn r2-btn-outline" style={{ boxShadow: "inset 0 0 0 1.5px var(--r2-ink)", color: "var(--r2-ink)", height: 44 }} onClick={async () => { if (await copyText(inviteLink(room.code || shell.roomCode, undefined, "/test/"))) { setLinkCopied(true); setTimeout(() => setLinkCopied(false), 1600); } }}>
              {linkCopied ? <Check size={16} aria-hidden /> : <Link2 size={16} aria-hidden />}
              {linkCopied ? "Copied" : "Copy invite link"}
            </button>
          </div>
          {legacy ? (
            <button
              type="button"
              data-testid="resync-legacy"
              className="r2-btn r2-btn-outline"
              style={{ boxShadow: "inset 0 0 0 1.5px var(--r2-ink)", color: "var(--r2-ink)" }}
              disabled={a.busy}
              onClick={() =>
                setConfirm({
                  title: "Resync from original?",
                  text: "Copy anything missing from the original league into this room? Nothing is deleted or changed.",
                  yes: "Resync",
                  run: () => void a.run({ action: "resync-legacy" }, (j) => (j.playersAdded || j.submissionsAdded ? `Added ${j.playersAdded} players and ${j.submissionsAdded} results from the original league.` : "Already up to date.")),
                })
              }
            >
              Resync from original
            </button>
          ) : null}
          <button
            type="button"
            data-testid="reset-pin"
            className="r2-btn r2-btn-outline"
            style={{ boxShadow: "inset 0 0 0 1.5px var(--r2-ink)", color: "var(--r2-ink)" }}
            disabled={a.busy}
            onClick={() =>
              setConfirm({
                title: "Reset PIN?",
                text: legacy ? "The global admin password will stop working for this room, and the old PIN stops working straight away." : "The old PIN stops working straight away.",
                yes: "Reset PIN",
                run: async () => {
                  a.setBusy(true);
                  try {
                    setNewPin(String((await adminCall({ action: "reset-pin" })).pin));
                  } catch (e) {
                    a.setMessage({ kind: "error", text: e instanceof Error ? e.message : "Couldn't reset the PIN." });
                  } finally {
                    a.setBusy(false);
                  }
                },
              })
            }
          >
            Reset PIN
          </button>
          {newPin ? (
            <div data-testid="new-pin" style={{ borderRadius: 20, background: "var(--r2-orange)", padding: "14px 16px" }}>
              <div className="r2-label" style={{ color: "var(--r2-ink)" }}>New admin PIN</div>
              <div className="r2-display r2-num" style={{ fontSize: 48, lineHeight: 1.05, letterSpacing: "0.12em" }}>{newPin}</div>
              <p style={{ margin: "2px 0 8px", fontSize: 14, color: "var(--r2-ink-muted)" }}>Shown once. Save it now.</p>
              <button type="button" className="r2-btn r2-btn-ink" style={{ height: 44 }} onClick={() => setNewPin("")}>I&apos;ve saved it</button>
            </div>
          ) : null}
        </section>
      ) : null}

      {room ? (
        <section style={{ borderRadius: 28, padding: 20, background: "var(--r2-surface)", boxShadow: "inset 0 0 0 1px var(--r2-line)", display: "flex", flexDirection: "column", gap: 12 }}>
          <h2 style={h2}>Games</h2>
          <p style={{ margin: 0, fontSize: 14, color: "var(--r2-muted)" }}>Stops counting from tomorrow. Past results stay.</p>
          <div data-testid="admin-games" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 4 }}>
            {ACTIVE_GAME_SLUGS.map((slug) => {
              const t = gameTracking(room.disabledGames, slug, shell.todayDate);
              return (
                <div key={slug} style={{ display: "flex", alignItems: "center", gap: 12, minHeight: 60, padding: "6px 4px", opacity: t.shownOff ? 0.6 : 1 }}>
                  <GameIcon slug={slug} size={40} />
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: "block", fontSize: 16, fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{GAMES[slug].name}</span>
                    {t.off ? <span style={{ display: "block", fontSize: 12, color: "var(--r2-muted)" }}>{offSinceLabel(t.since!)}</span> : null}
                    {t.stopsSoon ? <span style={{ display: "block", fontSize: 12, fontWeight: 700, color: "var(--r2-hot)" }}>Stops counting from tomorrow</span> : null}
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={!t.shownOff}
                    aria-label={`${GAMES[slug].name} tracking`}
                    data-testid={`toggle-${slug}`}
                    disabled={a.busy}
                    onClick={() => {
                      if (t.shownOff) void a.run({ action: "update-room", disabledGames: nextDisabledGames(room.disabledGames, slug, shell.todayDate, true) }, `${GAMES[slug].name} is on again.`);
                      else
                        setConfirm({
                          title: `Stop ${GAMES[slug].name}?`,
                          text: "It stops counting from tomorrow. Past results stay.",
                          yes: "Stop tracking",
                          run: () => void a.run({ action: "update-room", disabledGames: nextDisabledGames(room.disabledGames, slug, shell.todayDate, false) }, `${GAMES[slug].name} stops counting from tomorrow.`),
                        });
                    }}
                    style={{ position: "relative", flex: "none", width: 56, height: 44, border: 0, background: "transparent", cursor: "pointer" }}
                  >
                    <span aria-hidden style={{ position: "absolute", left: 0, top: 8, width: 56, height: 28, borderRadius: 99, background: t.shownOff ? "var(--r2-surface2)" : "var(--r2-lime)", boxShadow: t.shownOff ? "inset 0 0 0 1.5px var(--r2-line)" : "none", transition: "background var(--r2-t-fast)" }} />
                    <span aria-hidden style={{ position: "absolute", top: 12, left: t.shownOff ? 4 : 32, width: 20, height: 20, borderRadius: 99, background: t.shownOff ? "var(--r2-muted)" : "var(--r2-ink)", transition: "left var(--r2-t-fast) var(--r2-ease-out)" }} />
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      <ChatImportSection players={a.players} onImported={() => { void a.reload(); invalidateLeague(); void shell.reload(); }} />

      <section style={{ borderRadius: 28, padding: 20, background: "var(--r2-surface)", boxShadow: "inset 0 0 0 1px var(--r2-line)", display: "flex", flexDirection: "column", gap: 14 }}>
        <h2 style={h2}>Players · {a.players.length}</h2>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (await a.run({ action: "add", name: newName }, `Added ${newName.trim()}.`)) setNewName("");
          }}
          style={{ display: "flex", gap: 10, flexWrap: "wrap" }}
        >
          <input aria-label="New player name" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Add a player" maxLength={24} className="r2-field" style={{ flex: "1 1 200px" }} />
          <button type="submit" className="r2-btn r2-btn-lime" disabled={a.busy || !newName.trim()}>Add</button>
        </form>
        {a.players.map((p) => {
          const others = a.players.filter((o) => o.id !== p.id);
          const target = mergeTarget[p.id] ?? others[0]?.id ?? "";
          const nameChanged = (a.names[p.id] ?? p.name).trim() !== p.name;
          return (
            <div key={p.id} data-testid={`admin-player-${p.id}`} style={{ display: "flex", flexDirection: "column", gap: 10, paddingTop: 14, borderTop: "1px solid var(--r2-line)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                <PlayerCircle initials={p.avatarInitials} color={playerColorOf(p)} size={40} ringGap="var(--r2-surface)" />
                <input aria-label={`Name for ${p.name}`} value={a.names[p.id] ?? p.name} onChange={(e) => a.setNames((n) => ({ ...n, [p.id]: e.target.value }))} maxLength={24} className="r2-field" style={{ width: 180, flex: "1 1 140px" }} />
                <button type="button" className="r2-btn r2-btn-lime" style={{ height: 44 }} disabled={a.busy || !nameChanged} onClick={() => void a.run({ action: "update", playerId: p.id, name: a.names[p.id] }, `Renamed ${p.name} to ${(a.names[p.id] || "").trim()}.`)}>Save</button>
                <span style={{ fontSize: 12, color: "var(--r2-muted)" }}>{p.submissions} result{p.submissions === 1 ? "" : "s"} · joined {p.joinedAt}</span>
              </div>
              <div role="group" aria-label={`Colour for ${p.name}`} style={{ display: "flex", flexWrap: "wrap", gap: 2 }}>
                {ADMIN_COLORS.map((c) => {
                  const on = c.toLowerCase() === p.color.toLowerCase();
                  return (
                    <button key={c} type="button" aria-label={`Colour ${c}`} aria-pressed={on} disabled={a.busy} onClick={() => void a.run({ action: "update", playerId: p.id, color: c }, `Changed ${p.name}'s colour.`)} style={{ width: 44, height: 44, border: 0, background: "transparent", cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
                      <span style={{ width: 26, height: 26, borderRadius: 99, background: c, boxShadow: on ? "0 0 0 2px var(--r2-surface), 0 0 0 4px var(--r2-text)" : "inset 0 0 0 1.5px rgba(18,18,18,0.6)" }} />
                    </button>
                  );
                })}
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                {others.length > 0 ? (
                  <>
                    <select aria-label={`Merge ${p.name} into`} value={target} onChange={(e) => setMergeTarget((m) => ({ ...m, [p.id]: e.target.value }))} className="r2-field" style={{ width: 160, height: 44 }}>
                      {others.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
                    </select>
                    <button
                      type="button"
                      className="r2-btn r2-btn-outline"
                      style={{ height: 44 }}
                      disabled={a.busy || !target}
                      onClick={() => {
                        const t = a.players.find((o) => o.id === target);
                        if (!t) return;
                        setConfirm({
                          title: `Merge ${p.name}?`,
                          text: `${p.name}'s ${p.submissions} result(s) move to ${t.name} and ${p.name} is deleted. If both have the same game on the same day, ${t.name}'s result is kept.`,
                          yes: "Merge",
                          run: () => void a.run({ action: "merge", sourceId: p.id, targetId: target }, (j) => `Merged ${p.name} into ${t.name}: ${j.moved} moved, ${j.dropped} duplicate${j.dropped === 1 ? "" : "s"} dropped.`),
                        });
                      }}
                    >
                      Merge into
                    </button>
                  </>
                ) : null}
                <button
                  type="button"
                  className="r2-btn r2-btn-hot"
                  style={{ marginLeft: "auto", height: 44 }}
                  disabled={a.busy}
                  onClick={() =>
                    setConfirm({
                      title: `Remove ${p.name}?`,
                      text: `This permanently deletes ${p.name} and their ${p.submissions} result(s).`,
                      yes: "Remove",
                      run: () => void a.run({ action: "remove", playerId: p.id }, (j) => `Removed ${p.name} and ${j.removedSubmissions} result(s).`),
                    })
                  }
                >
                  Remove
                </button>
              </div>
            </div>
          );
        })}
        {a.players.length === 0 ? <p style={{ margin: 0, fontSize: 14, color: "var(--r2-muted)" }}>No players yet.</p> : null}
      </section>

      <Modal open={Boolean(confirm)} onClose={() => setConfirm(null)} label={confirm?.title ?? "Confirm"} title={confirm?.title} width={440} testId="r2-confirm">
        <p style={{ margin: "0 0 20px", fontSize: 15, lineHeight: 1.45, color: "var(--r2-muted)" }}>{confirm?.text}</p>
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 12 }}>
          <button type="button" data-autofocus className="r2-btn r2-btn-outline" onClick={() => setConfirm(null)}>Cancel</button>
          <button type="button" data-testid="r2-confirm-yes" className="r2-btn r2-btn-lime" onClick={() => { const c = confirm; setConfirm(null); c?.run(); }}>{confirm?.yes}</button>
        </div>
      </Modal>
    </div>
  );
}
