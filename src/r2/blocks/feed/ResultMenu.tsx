"use client";

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Ellipsis, Trash2 } from "lucide-react";

export interface ResultMenuProps {
  gameName: string;
  /** Other rooms this player is in (the same paste can be removed there too). */
  otherRooms: string[];
  /** Resolves true when the delete in this room went through. */
  onDelete: (everywhere: boolean) => Promise<void>;
  /** Lets the card lift itself above its neighbours while the popover is open. */
  onOpenChange?: (open: boolean) => void;
}

const item: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 10,
  width: "100%",
  textAlign: "left",
  padding: "10px 12px",
  borderRadius: 12,
  border: 0,
  background: "transparent",
  color: "var(--r2-text)",
  fontFamily: "var(--r2-font-body)",
  fontSize: 14,
  fontWeight: 700,
  cursor: "pointer",
};

/** ⋯ menu of a result card: delete own result, with the "also remove from N other rooms" choice. */
export function ResultMenu({ gameName, otherRooms, onDelete, onOpenChange }: ResultMenuProps) {
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [up, setUp] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const popRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    onOpenChange?.(open);
  }, [open, onOpenChange]);

  // Open upwards when the popover would run off the bottom of the viewport (the last card on the page).
  useLayoutEffect(() => {
    if (!open || !popRef.current || !ref.current) return;
    const h = popRef.current.offsetHeight + 40;
    const r = ref.current.getBoundingClientRect();
    const below = window.innerHeight - r.bottom;
    setUp(below < h && r.top > below);
  }, [open, confirm]);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent) {
        if (e.key === "Escape") setOpen(false);
      } else if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const run = async (everywhere: boolean) => {
    setBusy(true);
    try {
      await onDelete(everywhere);
    } finally {
      setBusy(false);
      setOpen(false);
      setConfirm(false);
    }
  };
  const n = otherRooms.length;

  return (
    <div ref={ref} style={{ position: "relative", flex: "none" }}>
      <button
        type="button"
        aria-label="Manage result"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => {
          setOpen((o) => !o);
          setConfirm(false);
        }}
        style={{ width: 28, height: 28, borderRadius: 99, border: 0, background: "transparent", color: "var(--r2-muted)", display: "inline-flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}
      >
        <Ellipsis size={18} aria-hidden />
      </button>
      {open ? (
        <div
          role="menu"
          ref={popRef}
          className="r2-popover"
          style={{ position: "absolute", right: 0, ...(up ? { bottom: 32 } : { top: 32 }), zIndex: 40, width: 260, padding: 8, borderRadius: 16, background: "var(--r2-surface)", border: "1px solid var(--r2-line)", boxShadow: "0 12px 40px rgba(0,0,0,0.35)" }}
        >
          {!confirm ? (
            <button type="button" role="menuitem" style={{ ...item, color: "var(--r2-hot)" }} onClick={() => setConfirm(true)}>
              <Trash2 size={16} aria-hidden /> Delete result
            </button>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
              <div style={{ padding: "6px 12px 8px", fontSize: 13, fontWeight: 600, color: "var(--r2-muted)", lineHeight: 1.35 }}>Delete this {gameName} result?</div>
              <button type="button" role="menuitem" disabled={busy} style={{ ...item, color: "var(--r2-hot)" }} onClick={() => void run(false)}>
                <Trash2 size={16} aria-hidden /> {n > 0 ? "Delete here only" : "Delete"}
              </button>
              {n > 0 ? (
                <button type="button" role="menuitem" disabled={busy} style={{ ...item, color: "var(--r2-hot)", alignItems: "flex-start", flexDirection: "column", gap: 2 }} onClick={() => void run(true)}>
                  <span>{n === 1 ? `Delete here and in ${otherRooms[0]}` : `Delete here and in ${n} other rooms`}</span>
                  {n > 1 ? <span style={{ fontSize: 12, fontWeight: 500, color: "var(--r2-muted)" }}>{otherRooms.join(", ")}</span> : null}
                </button>
              ) : null}
              <button type="button" role="menuitem" disabled={busy} style={{ ...item, color: "var(--r2-muted)" }} onClick={() => setConfirm(false)}>
                Cancel
              </button>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
