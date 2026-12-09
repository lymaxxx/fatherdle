"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useTheme } from "@/r2/hooks/useTheme";

export interface AvatarMenuProps {
  initial: string;
  color: string;
  size?: number;
  name?: string;
}

/** Avatar circle; opens a small popover with the theme switch (light/dark/system) and the admin link. */
export function AvatarMenu({ initial, color, size = 44, name }: AvatarMenuProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const { pref, setMode } = useTheme();

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  return (
    <div ref={ref} style={{ position: "relative" }}>
      <button
        type="button"
        aria-label="Account menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        style={{
          width: size,
          height: size,
          borderRadius: 99,
          background: color,
          border: "2px solid var(--r2-ink)",
          color: "var(--r2-ink)",
          fontFamily: "var(--r2-font-body)",
          fontWeight: 800,
          fontSize: Math.round(size * 0.41),
          cursor: "pointer",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          padding: 0,
        }}
      >
        {initial}
      </button>
      {open ? (
        <div
          role="menu"
          className="r2-popover"
          style={{
            position: "absolute",
            right: 0,
            top: size + 8,
            zIndex: 40,
            width: 220,
            padding: 12,
            borderRadius: 20,
            background: "var(--r2-surface)",
            border: "1px solid var(--r2-line)",
            boxShadow: "0 12px 40px rgba(0,0,0,0.35)",
            display: "flex",
            flexDirection: "column",
            gap: 10,
          }}
        >
          {name ? <div style={{ fontWeight: 700, fontSize: 14, padding: "2px 4px", color: "var(--r2-text)" }}>{name}</div> : null}
          <div style={{ fontSize: 11, fontWeight: 700, color: "var(--r2-muted)", letterSpacing: "0.06em", padding: "0 4px" }}>THEME</div>
          <div style={{ display: "flex", padding: 4, gap: 4, borderRadius: 99, background: "var(--r2-bg)" }}>
            {(["light", "dark", "system"] as const).map((p) => (
              <button
                key={p}
                type="button"
                role="menuitemradio"
                aria-checked={pref === p}
                onClick={() => setMode(p)}
                style={{
                  flex: 1,
                  height: 32,
                  border: 0,
                  borderRadius: 99,
                  cursor: "pointer",
                  background: pref === p ? "var(--r2-lime)" : "var(--r2-surface2)",
                  color: pref === p ? "var(--r2-ink)" : "var(--r2-muted)",
                  fontWeight: 700,
                  fontSize: 13,
                  textTransform: "capitalize",
                }}
              >
                {p}
              </button>
            ))}
          </div>
          <Link href="/test/admin" role="menuitem" onClick={() => setOpen(false)} style={{ padding: "6px 4px", fontSize: 14, fontWeight: 600, color: "var(--r2-text)" }}>
            Admin
          </Link>
        </div>
      ) : null}
    </div>
  );
}
