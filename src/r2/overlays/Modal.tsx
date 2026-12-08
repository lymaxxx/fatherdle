"use client";

import React, { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { usePhone } from "@/r2/hooks/useMedia";

const FOCUSABLE = 'a[href],button:not([disabled]),textarea:not([disabled]),input:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])';

/** Esc closes, Tab cycles inside `ref`, focus moves in on open and returns on close, the page behind stops scrolling. */
export function useDialogBehavior(open: boolean, ref: React.RefObject<HTMLElement | null>, onClose: () => void, opts: { trap?: boolean } = {}) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const trap = opts.trap !== false;
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const el = ref.current;
    const first = el?.querySelector<HTMLElement>("[data-autofocus]") ?? el?.querySelector<HTMLElement>(FOCUSABLE);
    (first ?? el)?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        closeRef.current();
        return;
      }
      if (trap && e.key === "Tab" && el) {
        const items = [...el.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((n) => n.offsetParent !== null || n === document.activeElement);
        if (items.length === 0) {
          e.preventDefault();
          return;
        }
        const a = items[0];
        const z = items[items.length - 1];
        if (e.shiftKey && (document.activeElement === a || !el.contains(document.activeElement))) {
          e.preventDefault();
          z.focus();
        } else if (!e.shiftKey && (document.activeElement === z || !el.contains(document.activeElement))) {
          e.preventDefault();
          a.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      prev?.focus?.({ preventScroll: true });
    };
  }, [open, ref, trap]);
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);
}

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  /** Accessible name. */
  label: string;
  /** Visible title (Anton). Omit for a custom header. */
  title?: React.ReactNode;
  /** Max width of the desktop card. */
  width?: number;
  /** "sheet": bottom sheet on phone, centred card on desktop (default). */
  children: React.ReactNode;
  /** Sticky footer (buttons). */
  footer?: React.ReactNode;
  /** Hide the built-in close button. */
  hideClose?: boolean;
  testId?: string;
  /** Closing by backdrop click / Esc / X is allowed (default true). */
  dismissible?: boolean;
}

/**
 * The r2 dialog: centred card on desktop, bottom sheet on phone. Focus trap, Esc, backdrop click, 44px close.
 * Rendered inside the [data-r2] root so tokens and the theme apply.
 */
export function Modal({ open, onClose, label, title, width = 600, children, footer, hideClose, testId, dismissible = true }: ModalProps) {
  const ref = useRef<HTMLDivElement>(null);
  const phone = usePhone();
  useDialogBehavior(open, ref, () => dismissible && onClose());
  if (!open) return null;
  return (
    <div
      className="r2-dim r2-ov"
      onMouseDown={(e) => {
        if (dismissible && e.target === e.currentTarget) onClose();
      }}
      style={{ position: "fixed", inset: 0, zIndex: 60, background: "rgba(8,8,8,0.72)", display: "flex", alignItems: phone ? "flex-end" : "center", justifyContent: "center", padding: phone ? 0 : 24 }}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        data-testid={testId}
        className={phone ? "r2-sheet" : "r2-modal"}
        style={{
          width: "100%",
          maxWidth: phone ? "none" : width,
          maxHeight: phone ? "92dvh" : "calc(100dvh - 48px)",
          display: "flex",
          flexDirection: "column",
          background: "var(--r2-surface)",
          color: "var(--r2-text)",
          border: "1px solid var(--r2-line)",
          borderRadius: phone ? "28px 28px 0 0" : 32,
          boxShadow: "0 24px 80px rgba(0,0,0,0.45)",
          outline: "none",
          overflow: "hidden",
        }}
      >
        {phone ? <div aria-hidden style={{ width: 40, height: 4, borderRadius: 99, background: "var(--r2-line)", margin: "10px auto 0", flex: "none" }} /> : null}
        {title !== undefined || !hideClose ? (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: phone ? "14px 20px 4px" : "24px 28px 4px", flex: "none" }}>
            <h2 className="r2-display" style={{ margin: 0, fontSize: phone ? 32 : 36, lineHeight: 1, textTransform: "uppercase", letterSpacing: "0.01em" }}>
              {title}
            </h2>
            {hideClose ? null : <CloseButton onClick={onClose} />}
          </div>
        ) : null}
        <div className="r2-scroll" style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: phone ? "12px 20px 20px" : "12px 28px 24px" }}>
          {children}
        </div>
        {footer ? <div style={{ flex: "none", padding: phone ? "12px 20px calc(16px + env(safe-area-inset-bottom))" : "16px 28px 24px", borderTop: "1px solid var(--r2-line)" }}>{footer}</div> : null}
      </div>
    </div>
  );
}

export function CloseButton({ onClick, label = "Close" }: { onClick: () => void; label?: string }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} style={{ width: 44, height: 44, flex: "none", borderRadius: 99, border: 0, background: "transparent", color: "var(--r2-muted)", display: "inline-flex", alignItems: "center", justifyContent: "center", cursor: "pointer", marginRight: -10 }}>
      <X size={22} aria-hidden />
    </button>
  );
}
