"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/client/rooms";
import type { AdminPlayer, AdminRoom } from "@/lib/client/admin";

/** POST /api/admin. Throws with the server's error text. */
export async function adminCall(body: Record<string, unknown>) {
  const res = await apiFetch("/api/admin", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || `Request failed (${res.status})`);
  return json;
}

export interface AdminMessage {
  kind: "ok" | "error";
  text: string;
}

/**
 * Session and data of the room admin, shared by the v1 and r2 panels: loads /api/admin, login/logout, and `run`
 * (an admin action that refreshes the panel and reports success or the server's error).
 */
const noop = () => undefined;

export function useAdmin({ onChanged = noop, onAuthChange = noop }: { onChanged?: () => void; onAuthChange?: (authed: boolean) => void } = {}) {
  const [room, setRoom] = useState<AdminRoom | null>(null);
  const [roomName, setRoomName] = useState("");
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [players, setPlayers] = useState<AdminPlayer[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState<AdminMessage | null>(null);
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

  const reload = () =>
    apiFetch("/api/admin")
      .then((r) => r.json())
      .then(apply)
      .catch(() => undefined);

  const run = async (body: Record<string, unknown>, success: string | ((j: any) => string)) => {
    setBusy(true);
    setMessage(null);
    try {
      const json = await adminCall(body);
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

  const login = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      apply(await adminCall({ action: "login", pin: password }));
      setPassword("");
    } catch (err) {
      setMessage({ kind: "error", text: err instanceof Error ? err.message : "Login failed." });
    } finally {
      setBusy(false);
    }
  };

  const logout = async () => {
    await adminCall({ action: "logout" });
    apply({ authed: false });
  };

  return { room, roomName, setRoomName, authed, players, names, setNames, password, setPassword, message, setMessage, busy, setBusy, apply, reload, run, login, logout };
}
