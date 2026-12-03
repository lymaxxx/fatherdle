"use client";

import { apiFetch, copyText, inviteLink } from "@/lib/client/rooms";
import { ACTIVE_GAME_SLUGS, GAMES } from "@/lib/constants";
import { GameIcon } from "@/components/ui";
import type { GameSlug } from "@/lib/types";
import React, { useCallback, useEffect, useState } from "react";
import { ChatImport } from "@/components/ChatImport";
import { addDays } from "@/lib/analytics/dates";

interface AdminPlayer {
  id: string;
  slug: string;
  name: string;
  color: string;
  avatarInitials: string;
  joinedAt: string;
  submissions: number;
}

const COLORS = [
  "#E6EB5E",
  "#FF8A3D",
  "#E3CDBE",
  "#6FA8DC",
  "#8A8C45",
  "#F2A7C3",
  "#5CC8B0",
  "#B79CF5",
  "#B8794F",
];

async function call(body: Record<string, unknown>) {
  const res = await apiFetch("/api/admin", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || `Request failed (${res.status})`);
  return json;
}

interface AdminRoom {
  code: string;
  name: string;
  disabledGames: { slug: GameSlug; from: string }[];
}

export function AdminPanel({
  onChanged,
  onAuthChange,
  todayDate,
  roomCode = "",
  isLegacyRoom = false,
}: {
  onChanged: () => void;
  onAuthChange: (authed: boolean) => void;
  todayDate: string;
  roomCode?: string;
  isLegacyRoom?: boolean;
}) {
  const [room, setRoom] = useState<AdminRoom | null>(null);
  const [roomName, setRoomName] = useState("");
  const [newPin, setNewPin] = useState("");
  const [linkCopied, setLinkCopied] = useState(false);
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [players, setPlayers] = useState<AdminPlayer[]>([]);
  const [password, setPassword] = useState("");
  const [newName, setNewName] = useState("");
  const [names, setNames] = useState<Record<string, string>>({});
  const [mergeTarget, setMergeTarget] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const apply = useCallback(
    (json: { authed?: boolean; players?: AdminPlayer[]; room?: AdminRoom }) => {
      if (json.authed === false) {
        setAuthed(false);
        onAuthChange(false);
        return;
      }
      if (json.room) {
        setRoom(json.room);
        setRoomName(json.room.name);
      }
      if (json.players) {
        setAuthed(true);
        onAuthChange(true);
        setPlayers(json.players);
        setNames(Object.fromEntries(json.players.map((p) => [p.id, p.name])));
      }
    },
    [onAuthChange]
  );

  useEffect(() => {
    apiFetch("/api/admin")
      .then((r) => r.json())
      .then(apply)
      .catch(() => setAuthed(false));
  }, [apply]);

  const run = async (body: Record<string, unknown>, success: string | ((j: any) => string)) => {
    setBusy(true);
    setMessage(null);
    try {
      const json = await call(body);
      apply(json);
      setMessage({ kind: "ok", text: typeof success === "function" ? success(json) : success });
      onChanged();
      return true;
    } catch (e) {
      setMessage({ kind: "error", text: e instanceof Error ? e.message : "Something went wrong." });
      return false;
    } finally {
      setBusy(false);
    }
  };

  const login = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      apply(await call({ action: "login", pin: password }));
      setPassword("");
    } catch (err) {
      setMessage({ kind: "error", text: err instanceof Error ? err.message : "Login failed." });
    } finally {
      setBusy(false);
    }
  };

  if (authed === null) {
    return <div className="text-muted text-sm py-10">Loading…</div>;
  }

  if (!authed) {
    return (
      <div className="max-w-sm mx-auto py-10 space-y-5">
        <h1 className="text-[40px] md:text-[56px] font-bold tracking-[-1.5px] leading-none">Admin</h1>
        <form onSubmit={login} className="space-y-3">
          <label className="block text-xs font-bold text-muted uppercase tracking-wider">
            {isLegacyRoom ? "Admin password" : "Room PIN"}
          </label>
          {isLegacyRoom && (
            <p className="text-[13px] text-muted">This is the original league. Use the admin password.</p>
          )}
          <input
            type="password"
            data-testid="admin-pin"
            inputMode={isLegacyRoom ? "text" : "numeric"}
            autoComplete="off"
            autoFocus
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full bg-surface2 border border-line rounded-xl px-4 py-3 text-base font-bold text-text focus:outline-none focus:border-lime"
          />
          {message && <p className="text-sm text-orange">{message.text}</p>}
          <button
            type="submit"
            disabled={busy || !password}
            className="w-full h-12 rounded-full bg-lime text-[#121212] text-[15px] font-extrabold disabled:opacity-50"
          >
            Log in
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-[40px] md:text-[56px] font-bold tracking-[-1.5px] leading-none">
          Admin
        </h1>
        <button
          type="button"
          onClick={async () => {
            await call({ action: "logout" });
            apply({ authed: false });
          }}
          className="px-4 py-2 rounded-full border border-line text-xs font-bold hover:bg-surface"
        >
          Log out
        </button>
      </div>

      {message && (
        <div
          className={`rounded-xl px-4 py-3 text-sm font-semibold ${
            message.kind === "ok" ? "bg-lime/15 text-lime" : "bg-orange/15 text-orange"
          }`}
        >
          {message.text}
        </div>
      )}

      {room && (
        <section className="bg-surface border border-line/50 rounded-[22px] p-5 space-y-4" data-testid="admin-room">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-[20px] font-bold tracking-tight">Room</h2>
            <span className="text-[13px] font-bold tracking-[0.14em] text-lime" data-testid="admin-room-code">{room.code}</span>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex-1 min-w-[200px]">
              <label className="block text-xs font-bold text-muted uppercase tracking-wider mb-1.5">Room name</label>
              <input
                value={roomName}
                onChange={(e) => setRoomName(e.target.value)}
                maxLength={40}
                data-testid="admin-room-name"
                className="w-full bg-surface2 border border-line rounded-xl px-4 py-3 text-base font-bold text-text focus:outline-none focus:border-lime"
              />
            </div>
            <button
              type="button"
              disabled={busy || !roomName.trim() || roomName.trim() === room.name}
              onClick={() => run({ action: "update-room", name: roomName.trim() }, "Room renamed.")}
              className="h-12 px-6 rounded-full bg-lime text-[#121212] text-[14px] font-extrabold disabled:opacity-40"
            >
              Rename
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={async () => {
                if (await copyText(inviteLink(room.code || roomCode))) {
                  setLinkCopied(true);
                  setTimeout(() => setLinkCopied(false), 1600);
                }
              }}
              className="px-4 py-2.5 rounded-full border border-line text-xs font-bold hover:bg-surface2"
            >
              {linkCopied ? "Invite link copied" : "Copy invite link"}
            </button>
            {isLegacyRoom && (
              <button
                type="button"
                data-testid="resync-legacy"
                disabled={busy}
                onClick={() => {
                  if (!window.confirm("Copy anything missing from the original league into this room? Nothing is deleted or changed.")) return;
                  run(
                    { action: "resync-legacy" },
                    (j) =>
                      j.playersAdded || j.submissionsAdded
                        ? `Added ${j.playersAdded} players and ${j.submissionsAdded} results from the original league.`
                        : "Already up to date."
                  );
                }}
                className="px-4 py-2.5 rounded-full border border-line text-xs font-bold hover:bg-surface2"
              >
                Resync from original
              </button>
            )}
            {(
              <button
                type="button"
                data-testid="reset-pin"
                disabled={busy}
                onClick={async () => {
                  const msg = isLegacyRoom
                    ? "Reset the admin PIN? The global admin password will stop working for this room, and the old PIN stops working straight away."
                    : "Reset the admin PIN? The old PIN stops working straight away.";
                  if (!window.confirm(msg)) return;
                  setBusy(true);
                  try {
                    const json = await call({ action: "reset-pin" });
                    setNewPin(String(json.pin));
                  } catch (e) {
                    setMessage({ kind: "error", text: e instanceof Error ? e.message : "Couldn't reset the PIN." });
                  } finally {
                    setBusy(false);
                  }
                }}
                className="px-4 py-2.5 rounded-full border border-orange/60 text-orange text-xs font-bold hover:bg-orange/10"
              >
                Reset PIN
              </button>
            )}
          </div>
          {newPin && (
            <div className="rounded-2xl bg-bg border border-orange/60 px-4 py-3 space-y-1" data-testid="new-pin">
              <div className="text-[11px] font-bold tracking-[1.6px] uppercase text-orange">New admin PIN</div>
              <div className="text-[32px] font-bold tracking-[0.2em] leading-none">{newPin}</div>
              <p className="text-xs text-muted">Shown once. Save it now.</p>
              <button type="button" onClick={() => setNewPin("")} className="text-xs font-bold text-muted hover:text-text pt-1">
                I&apos;ve saved it
              </button>
            </div>
          )}

          <div className="pt-2 space-y-2">
            <h3 className="text-[16px] font-bold">Games</h3>
            <p className="text-[13px] text-muted">Stops counting from tomorrow. Past results stay.</p>
            <div className="grid sm:grid-cols-2 gap-2" data-testid="admin-games">
              {ACTIVE_GAME_SLUGS.map((slug) => {
                const entry = room.disabledGames.find((d) => d.slug === slug);
                const off = Boolean(entry && entry.from <= todayDate);
                const stopsSoon = Boolean(entry && entry.from > todayDate);
                const shownOff = off || stopsSoon;
                return (
                  <div
                    key={slug}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-2xl border border-line/60 ${shownOff ? "opacity-60" : ""}`}
                  >
                    <GameIcon slug={slug} size={34} />
                    <span className="flex-1 min-w-0">
                      <span className="block text-[14px] font-semibold truncate">{GAMES[slug].name}</span>
                      {off && <span className="block text-[11px] text-muted">{entry!.from <= "2000-01-01" ? "Off from the start" : `Off since ${entry!.from}`}</span>}
                      {stopsSoon && <span className="block text-[11px] text-orange">Stops counting from tomorrow</span>}
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={!shownOff}
                      aria-label={`${GAMES[slug].name} tracking`}
                      data-testid={`toggle-${slug}`}
                      disabled={busy}
                      onClick={() => {
                        if (shownOff) {
                          run(
                            { action: "update-room", disabledGames: room.disabledGames.filter((d) => d.slug !== slug) },
                            `${GAMES[slug].name} is on again.`
                          );
                        } else if (
                          window.confirm(
                            `Stop tracking ${GAMES[slug].name}? It stops counting from tomorrow. Past results stay.`
                          )
                        ) {
                          run(
                            {
                              action: "update-room",
                              disabledGames: [
                                ...room.disabledGames.filter((d) => d.slug !== slug),
                                { slug, from: addDays(todayDate, 1) },
                              ],
                            },
                            `${GAMES[slug].name} stops counting from tomorrow.`
                          );
                        }
                      }}
                      className={`relative w-12 h-7 rounded-full shrink-0 transition-colors ${shownOff ? "bg-surface2 border border-line" : "bg-lime"}`}
                    >
                      <span
                        className={`absolute top-1 w-5 h-5 rounded-full transition-all ${
                          shownOff ? "left-1 bg-muted" : "left-6 bg-[#121212]"
                        }`}
                      />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (await run({ action: "add", name: newName }, `Added ${newName.trim()}.`)) setNewName("");
        }}
        className="bg-surface border border-line/50 rounded-[22px] p-5 flex flex-wrap items-end gap-3"
      >
        <div className="flex-1 min-w-[200px]">
          <label className="block text-xs font-bold text-muted uppercase tracking-wider mb-1.5">
            Add a player
          </label>
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="First name"
            maxLength={24}
            className="w-full bg-surface2 border border-line rounded-xl px-4 py-3 text-base font-bold text-text focus:outline-none focus:border-lime"
          />
        </div>
        <button
          type="submit"
          disabled={busy || !newName.trim()}
          className="h-12 px-6 rounded-full bg-lime text-[#121212] text-[14px] font-extrabold disabled:opacity-50"
        >
          Add
        </button>
      </form>

      <ChatImport
        players={players}
        onImported={() => {
          apiFetch("/api/admin")
            .then((r) => r.json())
            .then(apply)
            .catch(() => undefined);
          onChanged();
        }}
      />

      <div className="bg-surface border border-line/50 rounded-[22px] divide-y divide-line/50">
        {players.map((p) => {
          const others = players.filter((o) => o.id !== p.id);
          const target = mergeTarget[p.id] ?? others[0]?.id ?? "";
          const nameChanged = (names[p.id] ?? p.name).trim() !== p.name;
          return (
            <div key={p.id} className="p-5 space-y-3">
              <div className="flex flex-wrap items-center gap-3">
                <span style={{ backgroundColor: p.color }} className="w-3 h-3 rounded-full shrink-0" />
                <input
                  value={names[p.id] ?? p.name}
                  onChange={(e) => setNames((n) => ({ ...n, [p.id]: e.target.value }))}
                  maxLength={24}
                  aria-label={`Name for ${p.name}`}
                  className="bg-surface2 border border-line rounded-xl px-3 py-2 text-base font-bold text-text w-[180px] focus:outline-none focus:border-lime"
                />
                <button
                  type="button"
                  disabled={busy || !nameChanged}
                  onClick={() =>
                    run(
                      { action: "update", playerId: p.id, name: names[p.id] },
                      `Renamed ${p.name} to ${(names[p.id] || "").trim()}.`
                    )
                  }
                  className="px-4 py-2 rounded-full bg-lime text-[#121212] text-xs font-extrabold disabled:opacity-40"
                >
                  Save name
                </button>
                <span className="text-xs text-muted ml-auto">
                  {p.submissions} result{p.submissions === 1 ? "" : "s"} · joined {p.joinedAt}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Colour ${c}`}
                    disabled={busy}
                    onClick={() =>
                      run({ action: "update", playerId: p.id, color: c }, `Changed ${p.name}'s colour.`)
                    }
                    style={{ backgroundColor: c }}
                    className={`w-6 h-6 rounded-full ${
                      c.toLowerCase() === p.color.toLowerCase()
                        ? "ring-2 ring-text ring-offset-2 ring-offset-surface"
                        : ""
                    }`}
                  />
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {others.length > 0 && (
                  <>
                    <span className="text-xs text-muted">Merge into</span>
                    <select
                      value={target}
                      onChange={(e) => setMergeTarget((m) => ({ ...m, [p.id]: e.target.value }))}
                      className="bg-surface2 border border-line rounded-xl px-3 py-2 text-sm font-bold text-text"
                    >
                      {others.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={busy || !target}
                      onClick={() => {
                        const t = players.find((o) => o.id === target);
                        if (
                          !t ||
                          !window.confirm(
                            `Merge ${p.name} into ${t.name}? ${p.name}'s ${p.submissions} result(s) move to ${t.name} and ${p.name} is deleted. If both have the same game on the same day, ${t.name}'s result is kept.`
                          )
                        )
                          return;
                        run(
                          { action: "merge", sourceId: p.id, targetId: target },
                          (j) =>
                            `Merged ${p.name} into ${t.name}: ${j.moved} moved, ${j.dropped} duplicate${
                              j.dropped === 1 ? "" : "s"
                            } dropped.`
                        );
                      }}
                      className="px-4 py-2 rounded-full border border-line text-xs font-bold hover:bg-surface2"
                    >
                      Merge
                    </button>
                  </>
                )}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    if (
                      !window.confirm(
                        `Remove ${p.name}? This permanently deletes ${p.name} and their ${p.submissions} result(s).`
                      )
                    )
                      return;
                    run(
                      { action: "remove", playerId: p.id },
                      (j) => `Removed ${p.name} and ${j.removedSubmissions} result(s).`
                    );
                  }}
                  className="ml-auto px-4 py-2 rounded-full border border-orange/60 text-orange text-xs font-bold hover:bg-orange/10"
                >
                  Remove
                </button>
              </div>
            </div>
          );
        })}
        {players.length === 0 && <div className="p-5 text-sm text-muted">No players yet.</div>}
      </div>
    </div>
  );
}
