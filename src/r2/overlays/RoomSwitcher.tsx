"use client";

import React, { useEffect, useRef, useState } from "react";
import { Check, Link2, LogIn, LogOut, Plus } from "lucide-react";
import { useRooms } from "@/components/rooms-context";
import { usePhone } from "@/r2/hooks/useMedia";
import { Modal, useDialogBehavior } from "./Modal";

export interface RoomSwitcherProps {
  open: boolean;
  onClose: () => void;
  /** The header room chip: the desktop popover hangs from it. */
  anchor: HTMLElement | null;
  onCopyInvite: (code: string) => void;
  copied: boolean;
}

/** Bottom sheet on phone, popover anchored to the header room chip on desktop. Same room actions as v1. */
export function RoomSwitcher(props: RoomSwitcherProps) {
  const phone = usePhone();
  const rooms = useRooms();
  if (!props.open || !rooms) return null;
  if (phone) {
    return (
      <Modal open onClose={props.onClose} label="Your rooms" title="Your rooms" testId="room-switcher">
        <SwitcherBody {...props} sheet />
      </Modal>
    );
  }
  return <Popover {...props} />;
}

function Popover(props: RoomSwitcherProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [rect, setRect] = useState<{ top: number; left: number } | null>(null);
  useDialogBehavior(true, ref, props.onClose);
  useEffect(() => {
    const place = () => {
      const r = props.anchor?.getBoundingClientRect();
      const w = 360;
      setRect({ top: (r?.bottom ?? 60) + 8, left: Math.max(12, Math.min(r?.left ?? 48, window.innerWidth - w - 12)) });
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [props.anchor]);
  return (
    <div className="r2-ov" onMouseDown={props.onClose} style={{ position: "fixed", inset: 0, zIndex: 60 }}>
      <div
        ref={ref}
        role="dialog"
        aria-label="Your rooms"
        data-testid="room-switcher"
        tabIndex={-1}
        className="r2-popover-l"
        onMouseDown={(e) => e.stopPropagation()}
        style={{ position: "fixed", top: rect?.top ?? 84, left: rect?.left ?? 48, width: 360, maxHeight: "calc(100dvh - 100px)", overflowY: "auto", padding: 16, borderRadius: 24, background: "var(--r2-surface)", color: "var(--r2-text)", border: "1px solid var(--r2-line)", boxShadow: "0 16px 56px rgba(0,0,0,0.4)", outline: "none" }}
      >
        <SwitcherBody {...props} />
      </div>
    </div>
  );
}

const action: React.CSSProperties = { display: "flex", alignItems: "center", gap: 12, width: "100%", minHeight: 48, padding: "0 12px", borderRadius: 14, border: 0, background: "transparent", color: "var(--r2-text)", fontFamily: "var(--r2-font-body)", fontSize: 15, fontWeight: 600, textAlign: "left", cursor: "pointer" };

function SwitcherBody({ onClose, onCopyInvite, copied, sheet }: RoomSwitcherProps & { sheet?: boolean }) {
  const rooms = useRooms()!;
  const { memberships, active } = rooms;
  const current = memberships.find((m) => m.code === active);
  const [leaving, setLeaving] = useState(false);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      {sheet ? null : <div className="r2-label" style={{ margin: "2px 4px 8px" }}>Your rooms</div>}
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {memberships.map((m) => {
          const on = m.code === active;
          return (
            <button
              key={m.code}
              type="button"
              data-testid={`switch-${m.code}`}
              aria-current={on ? "true" : undefined}
              onClick={() => {
                if (!on) rooms.switchRoom(m.code);
                onClose();
              }}
              style={{ display: "flex", alignItems: "center", gap: 12, minHeight: 64, padding: "10px 16px", borderRadius: 20, border: 0, textAlign: "left", cursor: "pointer", background: on ? "var(--r2-lime)" : "var(--r2-surface2)", color: on ? "var(--r2-ink)" : "var(--r2-text)", fontFamily: "var(--r2-font-body)" }}
            >
              <span style={{ minWidth: 0, flex: 1 }}>
                <span style={{ display: "block", fontSize: 17, fontWeight: 800, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{m.roomName}</span>
                <span style={{ display: "block", fontSize: 12, fontWeight: 600, color: on ? "var(--r2-ink-muted)" : "var(--r2-muted)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  <b style={{ letterSpacing: "0.1em", fontWeight: 800 }}>{m.code}</b> · {m.playerName ? `you: ${m.playerName}` : "pick your player"}
                </span>
              </span>
              {on ? <Check size={22} strokeWidth={3} aria-hidden /> : null}
            </button>
          );
        })}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 2, marginTop: 10 }}>
        {current ? (
          <button type="button" style={action} onClick={() => onCopyInvite(current.code)}>
            {copied ? <Check size={20} aria-hidden /> : <Link2 size={20} aria-hidden />}
            {copied ? "Invite link copied" : "Copy invite link"}
          </button>
        ) : null}
        <button type="button" data-testid="join-another" style={action} onClick={() => { onClose(); rooms.openGate("join"); }}>
          <LogIn size={20} aria-hidden /> Join another room
        </button>
        <button type="button" data-testid="create-another" style={action} onClick={() => { onClose(); rooms.openGate("create"); }}>
          <Plus size={20} aria-hidden /> Create a room
        </button>
        {current && !leaving ? (
          <button type="button" data-testid="leave-room" style={{ ...action, color: "var(--r2-hot)" }} onClick={() => setLeaving(true)}>
            <LogOut size={20} aria-hidden /> Leave this room
          </button>
        ) : null}
        {current && leaving ? (
          <div role="alertdialog" aria-label="Leave this room" style={{ padding: 12, borderRadius: 16, background: "var(--r2-surface2)" }}>
            <p style={{ margin: "0 0 10px", fontSize: 14, lineHeight: 1.4 }}>
              Leave <b>{current.roomName}</b>? You can rejoin later with the code <b>{current.code}</b>.
            </p>
            <div style={{ display: "flex", gap: 8 }}>
              <button type="button" className="r2-btn r2-btn-outline" style={{ height: 44 }} onClick={() => setLeaving(false)}>Cancel</button>
              <button type="button" data-testid="leave-confirm" className="r2-btn r2-btn-ink" style={{ height: 44, background: "var(--r2-hot)", color: "var(--r2-ink)" }} onClick={() => { onClose(); rooms.leaveRoom(current.code); }}>
                Leave
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
