"use client";

import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, Copy, Minus, Plus, X } from "lucide-react";
import { ACTIVE_GAME_SLUGS, APP_WORDMARK, GAMES } from "@/lib/constants";
import { GameIcon } from "@/components/ui";
import {
  Membership,
  ROOM_CODE_LENGTH,
  RoomRequestError,
  apiFetch,
  copyText,
  inviteLink,
  isCompleteCode,
  joinRoomRequest,
  sanitizeCodeInput,
} from "@/lib/client/rooms";

export interface GateResult {
  code: string;
  name: string;
}

type Mode = "join" | "create";
type Step = "name" | "games" | "done";

const MAX_PLAYERS = 12;
const MIN_PLAYERS = 2;

/** Four big boxes for the room code: uppercases, accepts a pasted code, ignores look-alike characters. */
export function CodeInput({
  value,
  onChange,
  onSubmit,
  invalid,
  autoFocus,
}: {
  value: string;
  onChange: (code: string) => void;
  onSubmit: () => void;
  invalid?: boolean;
  autoFocus?: boolean;
}) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const focusBox = (i: number) => {
    const el = refs.current[Math.max(0, Math.min(ROOM_CODE_LENGTH - 1, i))];
    el?.focus();
    el?.select();
  };

  useEffect(() => {
    if (autoFocus) focusBox(value.length);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const typed = (i: number, raw: string) => {
    if (raw === "") {
      onChange(value.slice(0, i) + value.slice(i + 1));
      return;
    }
    const chars = sanitizeCodeInput(raw.length > 2 ? raw : raw.slice(-1));
    if (!chars) return; // look-alike or invalid: ignore
    const next = sanitizeCodeInput(value.slice(0, i) + chars + value.slice(i + 1));
    onChange(next);
    focusBox(Math.min(i + chars.length, ROOM_CODE_LENGTH - 1));
  };

  return (
    <div className="flex items-center justify-center gap-2.5 sm:gap-3" role="group" aria-label="Room code">
      {Array.from({ length: ROOM_CODE_LENGTH }, (_, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          data-testid={`code-${i}`}
          aria-label={`Room code character ${i + 1}`}
          value={value[i] ?? ""}
          inputMode="text"
          autoCapitalize="characters"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => typed(i, e.target.value)}
          onPaste={(e) => {
            e.preventDefault();
            const code = sanitizeCodeInput(e.clipboardData.getData("text"));
            if (code) {
              onChange(code);
              focusBox(code.length >= ROOM_CODE_LENGTH ? ROOM_CODE_LENGTH - 1 : code.length);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === "Backspace" && !value[i] && i > 0) {
              e.preventDefault();
              onChange(value.slice(0, i - 1));
              focusBox(i - 1);
            } else if (e.key === "ArrowLeft") focusBox(i - 1);
            else if (e.key === "ArrowRight") focusBox(i + 1);
            else if (e.key === "Enter") onSubmit();
          }}
          className={`w-[62px] h-[78px] sm:w-[72px] sm:h-[92px] rounded-[20px] bg-surface text-center text-[40px] sm:text-[48px] font-bold uppercase text-text caret-lime border-[1.5px] focus:outline-none focus:border-lime transition-colors ${
            invalid ? "border-orange" : value[i] ? "border-line" : "border-line/70"
          }`}
        />
      ))}
    </div>
  );
}

function Wordmark() {
  return (
    <div className="flex items-center gap-2.5">
      <span className="w-3.5 h-3.5 rounded-full bg-lime" />
      <span className="text-[12px] font-bold tracking-[0.14em] text-lime">{APP_WORDMARK}</span>
    </div>
  );
}

function CopyButton({ text, label, className = "" }: { text: string; label: string; className?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        if (await copyText(text)) {
          setDone(true);
          setTimeout(() => setDone(false), 1600);
        }
      }}
      className={`tap inline-flex items-center justify-center gap-2 rounded-full border-[1.5px] border-line text-[14px] font-semibold text-text px-5 h-11 hover:bg-surface2 ${className}`}
    >
      {done ? <Check className="w-4 h-4 text-lime" /> : <Copy className="w-4 h-4" />}
      <span>{done ? "Copied" : label}</span>
    </button>
  );
}

export function RoomGate({
  memberships,
  initialMode = "join",
  initialCode = "",
  initialError = "",
  onJoined,
  onClose,
}: {
  memberships: Membership[];
  initialMode?: Mode;
  initialCode?: string;
  initialError?: string;
  /** A room was joined (or created and confirmed). */
  onJoined: (r: GateResult) => void;
  /** Present when leaving the gate is possible (the user is already in a room). */
  onClose?: () => void;
}) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [code, setCode] = useState(sanitizeCodeInput(initialCode));
  const [error, setError] = useState(initialError);
  const [busy, setBusy] = useState(false);

  // create wizard
  const [step, setStep] = useState<Step>("name");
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

  const trimmed = names.map((n) => n.trim());
  const filled = trimmed.filter(Boolean);
  const dupe = new Set(filled.map((n) => n.toLowerCase())).size !== filled.length;
  const nameStepError =
    !roomName.trim() ? "Give the room a name." : filled.length < MIN_PLAYERS ? "Add at least 2 players." : dupe ? "Player names must be different." : "";

  const create = async () => {
    setBusy(true);
    setError("");
    try {
      const res = await apiFetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "create", name: roomName.trim(), players: filled }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Couldn't create the room.");
      const disabled = ACTIVE_GAME_SLUGS.filter((s) => !enabled.has(s));
      if (disabled.length) {
        // The new room has no results yet, so "off from the start" is the same as off from today.
        await apiFetch("/api/admin", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-fatherdle-room": json.code },
          body: JSON.stringify({
            action: "update-room",
            disabledGames: disabled.map((slug) => ({ slug, from: "2000-01-01" })),
          }),
        }).catch(() => undefined);
      }
      setCreated({ code: json.code, pin: json.pin, name: roomName.trim() });
      setStep("done");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't create the room.");
    } finally {
      setBusy(false);
    }
  };

  const goMode = (m: Mode) => {
    setMode(m);
    setError("");
    setStep("name");
  };

  const back = () => {
    setError("");
    if (mode === "create" && step === "games") setStep("name");
    else if (mode === "create" && step === "name") goMode("join");
    else onClose?.();
  };

  const canGoBack = mode === "create" ? step !== "done" : Boolean(onClose);

  return (
    <div className="min-h-[100dvh] bg-bg text-text flex flex-col">
      <header className="h-[64px] lg:h-[80px] px-5 lg:px-12 flex items-center justify-between max-w-[1440px] w-full mx-auto">
        <Wordmark />
        {onClose && step !== "done" && (
          <button type="button" aria-label="Close" onClick={onClose} className="tap w-10 h-10 rounded-full hover:bg-surface flex items-center justify-center text-muted">
            <X className="w-5 h-5" />
          </button>
        )}
      </header>

      <main className="flex-1 w-full max-w-md mx-auto px-5 pt-4 pb-12">
        {canGoBack && (
          <button type="button" onClick={back} className="tap -ml-2 mb-3 inline-flex items-center gap-1.5 px-2 py-1.5 text-[13px] font-semibold text-muted hover:text-text">
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
        )}

        {mode === "join" && (
          <div className="space-y-7">
            <div className="space-y-3">
              <h1 className="text-[44px] md:text-[52px] font-bold tracking-[-1.5px] leading-[0.98]">
                Join your
                <br />
                league.
              </h1>
              <p className="text-[15px] text-muted">Enter the 4-character room code your friend shared.</p>
            </div>

            <div className="space-y-4">
              <CodeInput value={code} onChange={(c) => { setCode(c); setError(""); }} onSubmit={() => join(code)} invalid={Boolean(error)} autoFocus />
              {error && (
                <p role="alert" data-testid="gate-error" className="text-center text-[13px] font-semibold text-orange">
                  {error}
                </p>
              )}
              <button
                type="button"
                data-testid="join-room"
                disabled={busy || !isCompleteCode(code)}
                onClick={() => join(code)}
                className="btn-primary w-full h-[60px] rounded-full bg-lime text-[#121212] text-[17px] font-bold disabled:opacity-40"
              >
                {busy ? "Joining..." : "Join room"}
              </button>
            </div>

            {memberships.length > 0 && (
              <div className="space-y-2.5">
                <div className="text-[11px] font-bold tracking-[1.6px] uppercase text-muted">Your rooms</div>
                <div className="flex flex-wrap gap-2">
                  {memberships.map((m) => (
                    <button
                      key={m.code}
                      type="button"
                      disabled={busy}
                      onClick={() => join(m.code)}
                      className="tap inline-flex items-center gap-2 pl-4 pr-3 h-10 rounded-full bg-surface border border-line text-[14px] font-semibold"
                    >
                      <span className="truncate max-w-[150px]">{m.roomName}</span>
                      <span className="text-[11px] font-bold tracking-wider text-muted">{m.code}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-2 border-t border-line/60">
              <button
                type="button"
                data-testid="create-room"
                onClick={() => goMode("create")}
                className="btn-secondary w-full h-[56px] mt-6 rounded-full border-[1.5px] border-line text-[16px] font-semibold"
              >
                Create a room
              </button>
            </div>
          </div>
        )}

        {mode === "create" && step === "name" && (
          <div className="space-y-6">
            <div className="space-y-2">
              <div className="text-[11px] font-bold tracking-[1.6px] uppercase text-muted">Step 1 of 3</div>
              <h1 className="text-[40px] font-bold tracking-[-1.2px] leading-none">Name your room</h1>
            </div>
            <input
              data-testid="room-name"
              value={roomName}
              maxLength={40}
              onChange={(e) => setRoomName(e.target.value)}
              placeholder="e.g. Dads, Work, The Flat"
              className="w-full bg-surface border-[1.5px] border-line rounded-2xl px-4 h-14 text-[17px] font-semibold focus:outline-none focus:border-lime placeholder:text-muted/60"
            />
            <div className="space-y-2.5">
              <div className="flex items-baseline justify-between">
                <div className="text-[11px] font-bold tracking-[1.6px] uppercase text-muted">Players ({filled.length})</div>
                <div className="text-[12px] text-muted">2 to 12</div>
              </div>
              {names.map((n, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input
                    data-testid={`player-name-${i}`}
                    value={n}
                    maxLength={40}
                    onChange={(e) => setNames((arr) => arr.map((v, j) => (j === i ? e.target.value : v)))}
                    placeholder={`Player ${i + 1}`}
                    className="flex-1 min-w-0 bg-surface border-[1.5px] border-line rounded-2xl px-4 h-12 text-[16px] font-semibold focus:outline-none focus:border-lime placeholder:text-muted/60"
                  />
                  <button
                    type="button"
                    aria-label={`Remove player ${i + 1}`}
                    disabled={names.length <= MIN_PLAYERS}
                    onClick={() => setNames((arr) => arr.filter((_, j) => j !== i))}
                    className="tap w-12 h-12 rounded-2xl border-[1.5px] border-line text-muted flex items-center justify-center disabled:opacity-30"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                </div>
              ))}
              {names.length < MAX_PLAYERS && (
                <button
                  type="button"
                  data-testid="add-player"
                  onClick={() => setNames((arr) => [...arr, ""])}
                  className="tap w-full h-12 rounded-2xl border-[1.5px] border-dashed border-line text-[14px] font-semibold text-muted hover:text-text inline-flex items-center justify-center gap-2"
                >
                  <Plus className="w-4 h-4" />
                  Add player
                </button>
              )}
            </div>
            {error && <p role="alert" className="text-[13px] font-semibold text-orange">{error}</p>}
            <button
              type="button"
              data-testid="wizard-next"
              onClick={() => {
                if (nameStepError) setError(nameStepError);
                else {
                  setError("");
                  setStep("games");
                }
              }}
              className="btn-primary w-full h-[60px] rounded-full bg-lime text-[#121212] text-[17px] font-bold"
            >
              Next
            </button>
          </div>
        )}

        {mode === "create" && step === "games" && (
          <div className="space-y-6">
            <div className="space-y-2">
              <div className="text-[11px] font-bold tracking-[1.6px] uppercase text-muted">Step 2 of 3</div>
              <h1 className="text-[40px] font-bold tracking-[-1.2px] leading-none">Which games?</h1>
              <p className="text-[14px] text-muted">Everything is on by default. You can change this later in Admin.</p>
            </div>
            <div className="grid grid-cols-1 gap-2">
              {ACTIVE_GAME_SLUGS.map((slug) => {
                const on = enabled.has(slug);
                return (
                  <button
                    key={slug}
                    type="button"
                    data-testid={`game-${slug}`}
                    aria-pressed={on}
                    onClick={() =>
                      setEnabled((s) => {
                        const n = new Set(s);
                        if (n.has(slug)) n.delete(slug);
                        else n.add(slug);
                        return n;
                      })
                    }
                    className={`tap flex items-center gap-3 px-3 py-2.5 rounded-2xl border-[1.5px] text-left transition-colors ${
                      on ? "bg-surface border-line" : "border-line/50 opacity-55"
                    }`}
                  >
                    <GameIcon slug={slug} size={36} />
                    <span className="flex-1 text-[15px] font-semibold truncate">{GAMES[slug].name}</span>
                    <span className={`w-6 h-6 rounded-full flex items-center justify-center ${on ? "bg-lime text-[#121212]" : "border-[1.5px] border-line"}`}>
                      {on && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
                    </span>
                  </button>
                );
              })}
            </div>
            {error && <p role="alert" className="text-[13px] font-semibold text-orange">{error}</p>}
            <button
              type="button"
              data-testid="create-confirm"
              disabled={busy || enabled.size === 0}
              onClick={create}
              className="btn-primary w-full h-[60px] rounded-full bg-lime text-[#121212] text-[17px] font-bold disabled:opacity-40"
            >
              {busy ? "Creating..." : "Create room"}
            </button>
          </div>
        )}

        {mode === "create" && step === "done" && created && (
          <div className="space-y-6">
            <div className="space-y-2">
              <div className="text-[11px] font-bold tracking-[1.6px] uppercase text-muted">Step 3 of 3</div>
              <h1 className="text-[40px] font-bold tracking-[-1.2px] leading-none">{created.name} is ready</h1>
            </div>

            <div className="rounded-[24px] bg-lime text-[#121212] px-5 py-6 text-center">
              <div className="text-[11px] font-bold tracking-[1.6px] uppercase opacity-70">Room code</div>
              <div data-testid="created-code" className="text-[76px] sm:text-[88px] font-bold tracking-[0.08em] leading-none mt-1 pl-[0.08em]">
                {created.code}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <CopyButton text={created.code} label="Copy code" className="flex-1" />
              <CopyButton text={inviteLink(created.code)} label="Copy invite link" className="flex-1" />
            </div>

            <div className="rounded-[20px] bg-surface border border-orange/60 px-5 py-4 space-y-1.5">
              <div className="text-[11px] font-bold tracking-[1.6px] uppercase text-orange">Admin PIN</div>
              <div data-testid="created-pin" className="text-[40px] font-bold tracking-[0.2em] leading-none">{created.pin}</div>
              <p className="text-[13px] text-muted">Save this. It&apos;s the only way to manage the room.</p>
              <CopyButton text={created.pin} label="Copy PIN" className="mt-1.5" />
            </div>

            <label className="flex items-center gap-3 text-[14px] font-semibold cursor-pointer">
              <input type="checkbox" checked={pinSaved} onChange={(e) => setPinSaved(e.target.checked)} className="w-5 h-5 accent-[#E6EB5E]" data-testid="pin-saved" />
              I&apos;ve saved the PIN
            </label>
            <button
              type="button"
              data-testid="pick-player"
              disabled={!pinSaved}
              onClick={() => onJoined({ code: created.code, name: created.name })}
              className="btn-primary w-full h-[60px] rounded-full bg-lime text-[#121212] text-[17px] font-bold disabled:opacity-40"
            >
              Pick your player
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
