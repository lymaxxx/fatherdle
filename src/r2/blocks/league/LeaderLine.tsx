import React from "react";
import { Zap } from "lucide-react";

/** One-sentence race summary: lightning + text in a pill (surface in dark, lime in light). */
export function LeaderLine({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="r2-leader-pill"
      style={{ display: "inline-flex", alignItems: "center", gap: 12, padding: "12px 20px", borderRadius: 24, maxWidth: "100%", fontSize: 16, fontWeight: 600, lineHeight: 1.35 }}
    >
      <Zap size={18} strokeWidth={2} aria-hidden style={{ flex: "none" }} />
      <span>{children}</span>
    </div>
  );
}
