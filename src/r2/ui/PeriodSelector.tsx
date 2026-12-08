"use client";

import React, { useLayoutEffect, useRef, useState } from "react";

export interface PeriodOption<T extends string = string> {
  id: T;
  label: string;
  /** Shown instead of `label` below 768px (e.g. "Previous"). */
  short?: string;
  /** Not offered below 768px. */
  phoneHidden?: boolean;
}

export interface PeriodSelectorProps<T extends string = string> {
  options: PeriodOption<T>[];
  value: T;
  onChange: (id: T) => void;
  ariaLabel?: string;
  className?: string;
  /** Colour of the sliding pill (default lime). */
  activeColor?: string;
}

/** Pill segmented control. The active pill (lime) slides to the chosen option in 200ms. */
export function PeriodSelector<T extends string = string>({ options, value, onChange, ariaLabel = "Period", className, activeColor = "var(--r2-lime)" }: PeriodSelectorProps<T>) {
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [box, setBox] = useState<{ left: number; width: number } | null>(null);
  const [ready, setReady] = useState(false);

  useLayoutEffect(() => {
    const measure = () => {
      const el = refs.current[value];
      if (el) setBox({ left: el.offsetLeft, width: el.offsetWidth });
    };
    measure();
    const t = requestAnimationFrame(() => setReady(true));
    window.addEventListener("resize", measure);
    document.fonts?.ready.then(measure).catch(() => {});
    return () => {
      cancelAnimationFrame(t);
      window.removeEventListener("resize", measure);
    };
  }, [value, options]);

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={className}
      style={{ position: "relative", display: "inline-flex", padding: "var(--r2-seg-pad)", gap: "var(--r2-seg-gap)", borderRadius: 99, background: "var(--r2-surface)" }}
    >
      {box ? (
        <span
          aria-hidden
          style={{
            position: "absolute",
            top: "var(--r2-seg-pad)",
            bottom: "var(--r2-seg-pad)",
            left: box.left,
            width: box.width,
            borderRadius: 99,
            background: activeColor,
            transition: ready ? "left var(--r2-t-base) var(--r2-ease-out), width var(--r2-t-base) var(--r2-ease-out), background var(--r2-t-base) var(--r2-ease-out)" : "none",
          }}
        />
      ) : null}
      {options.map((o) => {
        const on = o.id === value;
        return (
          <button
            key={o.id}
            ref={(el) => {
              refs.current[o.id] = el;
            }}
            role="tab"
            className={o.phoneHidden ? "r2-hit max-md:hidden" : "r2-hit"}
            aria-selected={on}
            type="button"
            onClick={() => onChange(o.id)}
            style={{
              position: "relative",
              zIndex: 1,
              height: "var(--r2-seg-h)",
              padding: "0 var(--r2-seg-px, 16px)",
              border: 0,
              background: "transparent",
              borderRadius: 99,
              cursor: "pointer",
              fontFamily: "var(--r2-font-body)",
              fontSize: 15,
              fontWeight: on ? 700 : 500,
              color: on ? "var(--r2-ink)" : "var(--r2-muted)",
              whiteSpace: "nowrap",
              transition: "color var(--r2-t-base) var(--r2-ease-out)",
            }}
          >
            {o.short ? (
              <>
                <span className="max-md:hidden">{o.label}</span>
                <span className="md:hidden">{o.short}</span>
              </>
            ) : (
              o.label
            )}
          </button>
        );
      })}
    </div>
  );
}
