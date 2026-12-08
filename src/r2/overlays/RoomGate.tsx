"use client";

import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, Copy, Minus, Plus, X } from "lucide-react";
import { ACTIVE_GAME_SLUGS, GAMES } from "@/lib/constants";
import { Membership, ROOM_CODE_LENGTH, copyText, inviteLink, isCompleteCode } from "@/lib/client/rooms";
import { MAX_PLAYERS, MIN_PLAYERS, typeIntoCode } from "@/lib/client/gate";
import { GateMode, GateResult, useRoomGate } from "@/lib/client/useRoomGate";
import { Logo } from "@/r2/ui/Logo";
import { GameIcon } from "@/r2/ui/GameIcon";
import { PlayerCircle } from "@/r2/ui/PlayerCircle";
import { R2_COLORS, R2_EXTRA_PLAYER_COLORS } from "@/r2/tokens";

const ROW_COLORS: string[] = [R2_COLORS.lime, R2_COLORS.orange, R2_COLORS.sand, R2_COLORS.sky, R2_COLORS.olive, R2_COLORS.violet, ...R2_EXTRA_PLAYER_COLORS];

const title: React.CSSProperties = { margin: 0, fontFamily: "var(--r2-font-display)", fontWeight: 400, fontSize: "var(--r2-fs-display)", lineHeight: 0.92, textTransform: "uppercase", letterSpacing: "0.005em" };
const body: React.CSSProperties = { margin: 0, fontSize: 15, lineHeight: 1.45, color: "var(--r2-muted)" };

/** Four big boxes for the room code: uppercases, accepts a pasted code, ignores look-alike characters. */
export function R2CodeInput({ value, onChange, onSubmit, invalid, autoFocus }: { value: string; onChange: (c: string) => void; onSubmit: () => void; invalid?: boolean; autoFocus?: boolean }) {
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
  return (
    <div role="group" aria-label="Room code" style={{ display: "flex", gap: 10 }}>
      {Array.from({ length: ROOM_CODE_LENGTH }, (_, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          data-testid={`code-${i}`}
          aria-label={`Room code character ${i + 1}`}
          aria-invalid={invalid || undefined}
          value={value[i] ?? ""}
          autoCapitalize="characters"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => {
            const r = typeIntoCode(value, i, e.target.value);
            if (!r) return;
            onChange(r.code);
            if (e.target.value !== "") focusBox(r.focus);
          }}
          onPaste={(e) => {
            e.preventDefault();
            const r = typeIntoCode("", 0, e.clipboardData.getData("text"));
            if (r?.code) {
              onChange(r.code);
              focusBox(r.code.length >= ROOM_CODE_LENGTH ? ROOM_CODE_LENGTH - 1 : r.code.length);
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
          style={{ flex: 1, minWidth: 0, maxWidth: 84, height: 84, textAlign: "center", borderRadius: 20, background: "var(--r2-surface)", color: "var(--r2-text)", caretColor: "var(--r2-lime)", border: `2px solid ${invalid ? "var(--r2-hot)" : value[i] ? "var(--r2-text)" : "var(--r2-line)"}`, fontFamily: "var(--r2-font-display)", fontSize: 48, textTransform: "uppercase" }}
        />
      ))}
    </div>
  );
}

function CopyButton({ text, label, tone = "outline", testId }: { text: string; label: string; tone?: "outline" | "ink"; testId?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" data-testid={testId} className={`r2-btn ${tone === "ink" ? "r2-btn-ink" : "r2-btn-outline"}`} style={{ height: 44 }} onClick={async () => { if (await copyText(text)) { setDone(true); setTimeout(() => setDone(false), 1600); } }}>
      {done ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}
      {done ? "Copied" : label}
    </button>
  );
}

function Progress({ step }: { step: 1 | 2 | 3 }) {
  return (
    <div aria-hidden style={{ display: "flex", gap: 6 }}>
      {[1, 2, 3].map((n) => (
        <span key={n} style={{ flex: 1, height: 5, borderRadius: 99, background: n <= step ? "var(--r2-lime)" : "var(--r2-line)" }} />
      ))}
    </div>
  );
}

/** Page frame of the room flows: logo (and close), a centred column. */
export function GateFrame({ children, onClose }: { children: React.ReactNode; onClose?: () => void }) {
  return (
    <div className="r2-ov" style={{ minHeight: "100dvh", background: "var(--r2-bg)", color: "var(--r2-text)", display: "flex", flexDirection: "column" }}>
      <header style={{ height: 64, padding: "0 var(--r2-margin)", display: "flex", alignItems: "center", justifyContent: "space-between", maxWidth: 1440, width: "100%", margin: "0 auto" }}>
        <Logo small />
        {onClose ? (
          <button type="button" aria-label="Close" onClick={onClose} style={{ width: 44, height: 44, borderRadius: 99, border: 0, background: "transparent", color: "var(--r2-muted)", cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
            <X size={22} aria-hidden />
          </button>
        ) : null}
      </header>
      <main style={{ flex: 1, width: "100%", maxWidth: 480, margin: "0 auto", padding: "8px var(--r2-margin) 40px", display: "flex", flexDirection: "column" }}>{children}</main>
    </div>
  );
}

/** Join by code, create a room (name & players, games), room ready. Same APIs and storage as v1's RoomGate. */
export function R2RoomGate({ memberships, initialMode = "join", initialCode = "", initialError = "", onJoined, onClose }: {
  memberships: Membership[];
  initialMode?: GateMode;
  initialCode?: string;
  initialError?: string;
  onJoined: (r: GateResult) => void;
  onClose?: () => void;
}) {
  const g = useRoomGate({ initialMode, initialCode, initialError, onJoined });
  const canGoBack = g.mode === "create" ? g.step !== "done" : Boolean(onClose);
  const back = () => {
    if (!g.back()) onClose?.();
  };
  const err = g.error ? (
    <p role="alert" data-testid="gate-error" style={{ margin: 0, fontSize: 14, fontWeight: 700, color: "var(--r2-hot)" }}>{g.error}</p>
  ) : null;

  return (
    <GateFrame onClose={onClose && g.step !== "done" ? onClose : undefined}>
      {canGoBack && (g.mode === "create" || onClose) ? (
        <button type="button" onClick={back} style={{ alignSelf: "flex-start", display: "inline-flex", alignItems: "center", gap: 6, minHeight: 44, margin: "0 0 8px -8px", padding: "0 8px", border: 0, background: "transparent", color: "var(--r2-muted)", fontFamily: "var(--r2-font-body)", fontSize: 14, fontWeight: 700, cursor: "pointer" }}>
          <ArrowLeft size={16} aria-hidden /> Back
        </button>
      ) : null}

      {g.mode === "join" ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 28, flex: 1 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <h1 style={title}>Join your league</h1>
            <p style={body}>Enter the 4-character code from your admin.</p>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <R2CodeInput value={g.code} onChange={(c) => { g.setCode(c); g.setError(""); }} onSubmit={() => g.join(g.code)} invalid={Boolean(g.error)} autoFocus />
            {err}
            <button type="button" data-testid="join-room" className="r2-btn r2-btn-lime r2-btn-lg" style={{ width: "100%" }} disabled={g.busy || !isCompleteCode(g.code)} onClick={() => g.join(g.code)}>
              {g.busy ? "Joining…" : "Join room"}
            </button>
          </div>
          {memberships.length > 0 ? (
            <div>
              <div className="r2-label" style={{ marginBottom: 10 }}>Recent rooms</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                {memberships.map((m) => (
                  <button key={m.code} type="button" disabled={g.busy} onClick={() => g.join(m.code)} style={{ display: "inline-flex", alignItems: "center", gap: 8, minHeight: 44, padding: "0 16px", borderRadius: 99, border: 0, background: "var(--r2-surface)", color: "var(--r2-text)", boxShadow: "inset 0 0 0 1px var(--r2-line)", fontFamily: "var(--r2-font-body)", fontSize: 14, fontWeight: 700, cursor: "pointer" }}>
                    <span style={{ maxWidth: 150, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{m.roomName}</span>
                    <span style={{ fontSize: 11, letterSpacing: "0.1em", color: "var(--r2-muted)" }}>{m.code}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          <button type="button" data-testid="create-room" className="r2-btn r2-btn-outline r2-btn-lg" style={{ width: "100%", marginTop: "auto" }} onClick={() => g.goMode("create")}>
            Create a room
          </button>
        </div>
      ) : null}

      {g.mode === "create" && g.step === "name" ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 20, flex: 1 }}>
          <Progress step={1} />
          <div className="r2-label">Step 1 of 3</div>
          <h1 style={title}>Name &amp; players</h1>
          <div>
            <label htmlFor="r2-room-name" className="r2-label" style={{ display: "block", marginBottom: 8 }}>Room name</label>
            <input id="r2-room-name" data-testid="room-name" className="r2-field" value={g.roomName} maxLength={40} onChange={(e) => g.setRoomName(e.target.value)} placeholder="e.g. Dads, Work, The Flat" />
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
              <span className="r2-label">Players · {g.filled.length}</span>
              <span style={{ fontSize: 12, color: "var(--r2-muted)" }}>{MIN_PLAYERS} to {MAX_PLAYERS}</span>
            </div>
            {g.names.map((n, i) => (
              <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, padding: "4px 6px 4px 6px", borderRadius: 99, background: ROW_COLORS[i % ROW_COLORS.length], color: "var(--r2-ink)" }}>
                <PlayerCircle initials={(n.trim()[0] || String(i + 1)).toUpperCase()} color="var(--r2-paper)" size={40} />
                <input
                  data-testid={`player-name-${i}`}
                  aria-label={`Player ${i + 1} name`}
                  value={n}
                  maxLength={40}
                  onChange={(e) => g.setNames((arr) => arr.map((v, j) => (j === i ? e.target.value : v)))}
                  placeholder={`Player ${i + 1}`}
                  style={{ flex: 1, minWidth: 0, height: 44, border: 0, background: "transparent", color: "var(--r2-ink)", fontFamily: "var(--r2-font-body)", fontSize: 17, fontWeight: 700 }}
                />
                <button type="button" aria-label={`Remove player ${i + 1}`} disabled={g.names.length <= MIN_PLAYERS} onClick={() => g.setNames((arr) => arr.filter((_, j) => j !== i))} style={{ width: 44, height: 44, borderRadius: 99, border: 0, background: "rgba(18,18,18,0.12)", color: "var(--r2-ink)", display: "inline-flex", alignItems: "center", justifyContent: "center", cursor: "pointer", opacity: g.names.length <= MIN_PLAYERS ? 0.35 : 1 }}>
                  <Minus size={16} aria-hidden />
                </button>
              </div>
            ))}
            {g.names.length < MAX_PLAYERS ? (
              <button type="button" data-testid="add-player" onClick={() => g.setNames((a) => [...a, ""])} style={{ minHeight: 48, borderRadius: 99, border: "1.5px dashed var(--r2-line)", background: "transparent", color: "var(--r2-muted)", fontFamily: "var(--r2-font-body)", fontSize: 15, fontWeight: 700, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8, cursor: "pointer" }}>
                <Plus size={16} aria-hidden /> Add player
              </button>
            ) : null}
          </div>
          {err}
          <button type="button" data-testid="wizard-next" className="r2-btn r2-btn-lime r2-btn-lg" style={{ width: "100%", marginTop: "auto" }} onClick={g.nextFromName}>Next</button>
        </div>
      ) : null}

      {g.mode === "create" && g.step === "games" ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 20, flex: 1 }}>
          <Progress step={2} />
          <div className="r2-label">Step 2 of 3</div>
          <h1 style={title}>Pick the games</h1>
          <p style={body}>All on by default. You can change this later in admin.</p>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {ACTIVE_GAME_SLUGS.map((slug) => {
              const on = g.enabled.has(slug);
              return (
                <button key={slug} type="button" data-testid={`game-${slug}`} aria-pressed={on} onClick={() => g.toggleGame(slug)} style={{ display: "flex", alignItems: "center", gap: 12, minHeight: 56, padding: "8px 14px 8px 10px", borderRadius: 20, border: 0, background: "var(--r2-surface)", color: "var(--r2-text)", boxShadow: "inset 0 0 0 1px var(--r2-line)", opacity: on ? 1 : 0.55, textAlign: "left", fontFamily: "var(--r2-font-body)", cursor: "pointer" }}>
                  <GameIcon slug={slug} size={38} />
                  <span style={{ flex: 1, fontSize: 16, fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{GAMES[slug].name}</span>
                  <span aria-hidden style={{ width: 28, height: 28, borderRadius: 99, display: "inline-flex", alignItems: "center", justifyContent: "center", background: on ? "var(--r2-lime)" : "transparent", color: "var(--r2-ink)", boxShadow: on ? "none" : "inset 0 0 0 1.5px var(--r2-line)" }}>
                    {on ? <Check size={16} strokeWidth={3} /> : null}
                  </span>
                </button>
              );
            })}
          </div>
          {err}
          <div style={{ display: "flex", gap: 12, marginTop: "auto" }}>
            <button type="button" className="r2-btn r2-btn-outline r2-btn-lg" onClick={back}>Back</button>
            <button type="button" data-testid="create-confirm" className="r2-btn r2-btn-lime r2-btn-lg" style={{ flex: 1 }} disabled={g.busy || g.enabled.size === 0} onClick={g.create}>
              {g.busy ? "Creating…" : "Create room"}
            </button>
          </div>
        </div>
      ) : null}

      {g.mode === "create" && g.step === "done" && g.created ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 16, flex: 1 }}>
          <Progress step={3} />
          <div className="r2-label">Step 3 of 3</div>
          <h1 style={title}>Room ready</h1>
          <div style={{ borderRadius: 28, background: "var(--r2-lime)", color: "var(--r2-ink)", padding: "20px 20px 18px", textAlign: "center" }}>
            <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--r2-ink-muted)" }}>Room code</div>
            <div data-testid="created-code" className="r2-display" style={{ fontSize: 96, lineHeight: 1, letterSpacing: "0.06em", paddingLeft: "0.06em", margin: "6px 0 12px" }}>{g.created.code}</div>
            <CopyButton text={g.created.code} label="Copy code" tone="ink" />
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 48, padding: "0 16px", borderRadius: 99, background: "var(--r2-surface)", boxShadow: "inset 0 0 0 1px var(--r2-line)", fontSize: 14, fontWeight: 600 }}>
            <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: "var(--r2-muted)" }}>{inviteLink(g.created.code, undefined, "/test/")}</span>
            <CopyButton text={inviteLink(g.created.code, undefined, "/test/")} label="Copy link" />
          </div>
          <div style={{ borderRadius: 24, background: "var(--r2-orange)", color: "var(--r2-ink)", padding: "16px 20px" }}>
            <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: "0.1em", textTransform: "uppercase" }}>Admin PIN</div>
            <div data-testid="created-pin" className="r2-display r2-num" style={{ fontSize: 56, lineHeight: 1.05, letterSpacing: "0.12em" }}>{g.created.pin}</div>
            <p style={{ margin: "2px 0 10px", fontSize: 14, fontWeight: 500, color: "var(--r2-ink-muted)" }}>Save this. It&apos;s the only way to manage the room.</p>
            <CopyButton text={g.created.pin} label="Copy PIN" tone="ink" />
          </div>
          <label style={{ display: "flex", alignItems: "center", gap: 12, minHeight: 44, fontSize: 15, fontWeight: 700, cursor: "pointer" }}>
            <input type="checkbox" data-testid="pin-saved" checked={g.pinSaved} onChange={(e) => g.setPinSaved(e.target.checked)} style={{ width: 22, height: 22, accentColor: "var(--r2-lime)" }} />
            I&apos;ve saved the PIN
          </label>
          <button type="button" data-testid="pick-player" className="r2-btn r2-btn-lime r2-btn-lg" style={{ width: "100%", marginTop: "auto" }} disabled={!g.pinSaved} onClick={() => onJoined({ code: g.created!.code, name: g.created!.name })}>
            Pick your player
          </button>
        </div>
      ) : null}
    </GateFrame>
  );
}

/** "Can't reach room": the server said the room isn't there. We never drop it without the user's say-so. */
export function R2RoomNotFound({ code, name, retrying, onRetry, onRemove }: { code: string; name?: string; retrying: boolean; onRetry: () => void; onRemove: () => void }) {
  return (
    <GateFrame>
      <div role="alert" style={{ display: "flex", flexDirection: "column", gap: 20, flex: 1 }}>
        <div style={{ borderRadius: 28, background: "var(--r2-orange)", color: "var(--r2-ink)", padding: "20px 20px 22px" }}>
          <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: "0.1em", textTransform: "uppercase" }}>Can&apos;t reach room</div>
          <div className="r2-display" style={{ fontSize: 96, lineHeight: 1, letterSpacing: "0.04em", margin: "6px 0 12px" }}>{code}</div>
          <p style={{ margin: 0, fontSize: 16, fontWeight: 700, lineHeight: 1.35 }}>
            Couldn&apos;t find this room{name ? ` (${name})` : ""}. It may be offline, or the code may have changed.
          </p>
        </div>
        <p style={body}>Your room stays saved on this device until you remove it.</p>
        <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: "auto" }}>
          <button type="button" className="r2-btn r2-btn-lime r2-btn-lg" disabled={retrying} onClick={onRetry}>{retrying ? "Retrying…" : "Retry"}</button>
          <button type="button" className="r2-btn r2-btn-outline r2-btn-lg" onClick={onRemove}>Remove from this device</button>
        </div>
      </div>
    </GateFrame>
  );
}

/** "Who are you?": pick your name in this room, remembered on this device. */
export function R2PickPlayer({ roomName, players, onPick, onClose }: {
  roomName: string;
  players: Array<{ id: string; name: string; color: string; avatarInitials: string }>;
  onPick: (id: string) => void;
  onClose: () => void;
}) {
  const [sel, setSel] = useState("");
  return (
    <GateFrame onClose={onClose}>
      <div data-testid="r2-pick-player" style={{ display: "flex", flexDirection: "column", gap: 16, flex: 1 }}>
        <div className="r2-label">{roomName}</div>
        <h1 style={title}>Who are you?</h1>
        <p style={body}>Pick your name. We&apos;ll remember it on this device.</p>
        <div role="radiogroup" aria-label="Players" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          {players.map((p) => {
            const on = sel === p.id;
            return (
              <button key={p.id} type="button" role="radio" aria-checked={on} data-testid={`pick-${p.id}`} onClick={() => setSel(p.id)} style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8, minHeight: 112, borderRadius: 28, border: 0, background: p.color, color: "var(--r2-ink)", boxShadow: on ? "0 0 0 3px var(--r2-bg), 0 0 0 6px var(--r2-text)" : "none", fontFamily: "var(--r2-font-body)", cursor: "pointer" }}>
                <PlayerCircle initials={p.avatarInitials} color="var(--r2-paper)" size={48} />
                <span style={{ fontSize: 17, fontWeight: 800, maxWidth: "90%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.name}</span>
                {on ? <span aria-hidden style={{ position: "absolute", top: 8, right: 8, width: 26, height: 26, borderRadius: 99, background: "var(--r2-ink)", color: "var(--r2-paper)", display: "inline-flex", alignItems: "center", justifyContent: "center" }}><Check size={15} strokeWidth={3} /></span> : null}
              </button>
            );
          })}
        </div>
        <button type="button" data-testid="pick-confirm" className="r2-btn r2-btn-lime r2-btn-lg" style={{ width: "100%", marginTop: "auto" }} disabled={!sel} onClick={() => onPick(sel)}>
          That&apos;s me
        </button>
      </div>
    </GateFrame>
  );
}
