"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { R2_THEME_KEY, type R2Mode } from "@/r2/tokens";

interface ThemeValue {
  mode: R2Mode;
  setMode: (m: R2Mode) => void;
  toggle: () => void;
}

const ThemeContext = createContext<ThemeValue | null>(null);

/** Inline script run before paint: applies the saved theme to the nearest [data-r2] ancestor. */
export const THEME_INIT_SCRIPT = `(function(){try{var m=localStorage.getItem(${JSON.stringify(
  R2_THEME_KEY
)});if(m==="light"||m==="dark"){var s=document.currentScript;var r=s&&s.closest?s.closest("[data-r2]"):null;if(r)r.setAttribute("data-mode",m);}}catch(e){}})();`;

function readSaved(): R2Mode {
  try {
    const m = window.localStorage.getItem(R2_THEME_KEY);
    return m === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

/** Provides the theme and renders the [data-r2] root. */
export function ThemeRoot({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<R2Mode>("dark");

  useEffect(() => {
    setModeState(readSaved());
  }, []);

  const setMode = useCallback((m: R2Mode) => {
    setModeState(m);
    try {
      window.localStorage.setItem(R2_THEME_KEY, m);
    } catch {
      /* private mode: theme just won't persist */
    }
  }, []);

  const value = useMemo<ThemeValue>(
    () => ({ mode, setMode, toggle: () => setMode(mode === "dark" ? "light" : "dark") }),
    [mode, setMode]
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
  // Outside a ThemeRoot (e.g. isolated rendering): a harmless dark default.
  return { mode: "dark", setMode: () => {}, toggle: () => {} };
}
