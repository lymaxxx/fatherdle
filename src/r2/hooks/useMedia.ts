"use client";

import { useEffect, useState } from "react";

/** True while the media query matches. False on the server and on the first client render, so markup matches. */
export function useMedia(query: string): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const update = () => setOn(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, [query]);
  return on;
}

/** Below the 768px breakpoint the stylesheets use for the phone layout. */
export const usePhone = () => useMedia("(max-width: 767px)");
