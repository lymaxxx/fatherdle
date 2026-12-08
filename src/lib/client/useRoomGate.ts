"use client";

import { useState } from "react";
import { ACTIVE_GAME_SLUGS } from "@/lib/constants";
import { apiFetch, isCompleteCode, joinRoomRequest, RoomRequestError, sanitizeCodeInput } from "@/lib/client/rooms";
import { roomSetupError } from "@/lib/client/gate";

export interface GateResult {
  code: string;
  name: string;
}

export type GateMode = "join" | "create";
export type GateStep = "name" | "games" | "done";

/** State and actions of the join / create-room flow, shared by the v1 and r2 gates. Same APIs as ever. */
export function useRoomGate({
  initialMode = "join",
  initialCode = "",
  initialError = "",
  onJoined,
}: {
  initialMode?: GateMode;
  initialCode?: string;
  initialError?: string;
  onJoined: (r: GateResult) => void;
}) {
  const [mode, setMode] = useState<GateMode>(initialMode);
  const [code, setCode] = useState(sanitizeCodeInput(initialCode));
  const [error, setError] = useState(initialError);
  const [busy, setBusy] = useState(false);

  // create wizard
  const [step, setStep] = useState<GateStep>("name");
  const [roomName, setRoomName] = useState("");
  const [names, setNames] = useState<string[]>(["", "", ""]);
  const [enabled, setEnabled] = useState<Set<string>>(() => new Set(ACTIVE_GAME_SLUGS));
  const [created, setCreated] = useState<{ code: string; pin: string; name: string } | null>(null);
  const [pinSaved, setPinSaved] = useState(false);

  const join = async (raw: string) => {
    const c = sanitizeCodeInput(raw);
    if (!isCompleteCode(c)) {
      setError("Room codes have 4 characters.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const r = await joinRoomRequest(c);
      onJoined({ code: r.code, name: r.name });
    } catch (e) {
      setError(e instanceof RoomRequestError ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const filled = names.map((n) => n.trim()).filter(Boolean);
  const nameStepError = roomSetupError(roomName, names);

  const create = async () => {
    setBusy(true);
    setError("");
    try {
      const disabledGames = ACTIVE_GAME_SLUGS.filter((s) => !enabled.has(s));
      const res = await apiFetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "create", name: roomName.trim(), players: filled, disabledGames }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Couldn't create the room.");
      setCreated({ code: json.code, pin: json.pin, name: roomName.trim() });
      setStep("done");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't create the room.");
    } finally {
      setBusy(false);
    }
  };

  const goMode = (m: GateMode) => {
    setMode(m);
    setError("");
    setStep("name");
  };

  /** Next on the name step: validates, then moves to the games step. */
  const nextFromName = () => {
    if (nameStepError) setError(nameStepError);
    else {
      setError("");
      setStep("games");
    }
  };

  const toggleGame = (slug: string) =>
    setEnabled((s) => {
      const n = new Set(s);
      if (n.has(slug)) n.delete(slug);
      else n.add(slug);
      return n;
    });

  /** One step back. Returns true when it stayed inside the gate; false means "leave the gate" (caller decides). */
  const back = (): boolean => {
    setError("");
    if (mode === "create" && step === "games") setStep("name");
    else if (mode === "create" && step === "name") goMode("join");
    else return false;
    return true;
  };

  return {
    mode, goMode, code, setCode, error, setError, busy, step, setStep, roomName, setRoomName, names, setNames,
    enabled, toggleGame, created, pinSaved, setPinSaved, join, create, filled, nameStepError, nextFromName, back,
  };
}
