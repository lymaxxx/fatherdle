"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { R2_THEME_KEY, type R2Mode } from "@/r2/tokens";

/** The stored preference. "system" follows the OS colour scheme live. */
export type R2Pref = "light" | "dark" | "system";

const DARK_QUERY = "(prefers-color-scheme: dark)";

interface ThemeValue {
  /** The resolved mode ("light" or "dark"), written to data-mode. */
  mode: R2Mode;
  /** The stored preference, including "system". */
  pref: R2Pref;
  setMode: (p: R2Pref) => void;
  toggle: () => void;
}

const ThemeContext = createContext<ThemeValue | null>(null);

/** Inline script run before paint: applies the saved theme to the nearest [data-r2] ancestor. Default light; "system" resolves via matchMedia. */
export const THEME_INIT_SCRIPT = `(function(){try{var m=localStorage.getItem(${JSON.stringify(
  R2_THEME_KEY
)});var p=(m==="dark"||m==="light"||m==="system")?m:"light";var d=p==="system"?(window.matchMedia&&window.matchMedia("${DARK_QUERY}").matches?"dark":"light"):p;var s=document.currentScript;var r=s&&s.closest?s.closest("[data-r2]"):null;if(r)r.setAttribute("data-mode",d);}catch(e){}})();`;

function isPref(v: unknown): v is R2Pref {
  return v === "light" || v === "dark" || v === "system";
}

function readSaved(): R2Pref {
  try {
    const m = window.localStorage.getItem(R2_THEME_KEY);
    return isPref(m) ? m : "light";
  } catch {
    return "light";
  }
}

function systemMode(): R2Mode {
  return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia(DARK_QUERY).matches ? "dark" : "light";
}

function resolve(p: R2Pref): R2Mode {
  return p === "system" ? systemMode() : p;
}

/** Provides the theme and renders the [data-r2] root. */
export function ThemeRoot({ children }: { children: React.ReactNode }) {
  const [pref, setPrefState] = useState<R2Pref>("light");
  const [mode, setModeState] = useState<R2Mode>("light");

  useEffect(() => {
    setPrefState(readSaved());
  }, []);

  // Keep the resolved mode in step with the preference; while "system", follow OS changes live.
  useEffect(() => {
    setModeState(resolve(pref));
    if (pref !== "system" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia(DARK_QUERY);
    const onChange = () => setModeState(mq.matches ? "dark" : "light");
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [pref]);

  const setMode = useCallback((p: R2Pref) => {
    setPrefState(p);
    setModeState(resolve(p));
    try {
      window.localStorage.setItem(R2_THEME_KEY, p);
    } catch {
      /* private mode: theme just won't persist */
    }
  }, []);

  const value = useMemo<ThemeValue>(
    () => ({ mode, pref, setMode, toggle: () => setMode(mode === "dark" ? "light" : "dark") }),
    [mode, pref, setMode]
  );

  return (
    <ThemeContext.Provider value={value}>
      <div data-r2 data-mode={mode} suppressHydrationWarning>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        {children}
      </div>
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeValue {
  const v = useContext(ThemeContext);
  if (v) return v;
  // Outside a ThemeRoot (e.g. isolated rendering): a harmless light default.
  return { mode: "light", pref: "light", setMode: () => {}, toggle: () => {} };
}
