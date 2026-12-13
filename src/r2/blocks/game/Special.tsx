import React from "react";
import { Card } from "@/r2/ui/Card";
import { DistributionColumns } from "@/r2/ui/DistributionColumns";
import { Avatar, BlockTitle, Takeaway } from "./shared";
import type { R2GameSpecial } from "@/lib/analytics/r2/game-types";

const CONN = { yellow: "#E6EB5E", green: "#5CC8B0", blue: "#6FA8DC", purple: "#B79CF5" } as const;

/** The game-specific block: guess/hint/score distribution, Connections solve order and mistakes, or a personal-best ladder. */
export function SpecialBlock({ special, color }: { special: R2GameSpecial; color: string }) {
  return (
    <Card as="section" padding={20} style={{ display: "flex", flexDirection: "column", gap: 12, maxWidth: 720 }}>
      <BlockTitle>{special.title}</BlockTitle>
      <Takeaway strong>{special.sentence}</Takeaway>
      {special.kind === "distribution" ? (
        <div style={{ maxWidth: special.bins.length > 8 ? 640 : 460 }}>
          <DistributionColumns bins={special.bins} color={color} textColor="var(--r2-text)" height={96} />
        </div>
      ) : null}
      {special.kind === "connections" ? (
        <div style={{ display: "flex", flexWrap: "wrap", gap: "20px 40px", alignItems: "flex-end" }}>
          <div style={{ width: 280, maxWidth: "100%" }}>
            <DistributionColumns bins={special.mistakes} color="var(--r2-pink)" textColor="var(--r2-text)" height={80} />
          </div>
          {special.order.length ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <span className="r2-display" style={{ fontSize: 12, letterSpacing: "0.08em", color: "var(--r2-muted)" }}>
                USUAL SOLVE ORDER
              </span>
              <div style={{ display: "flex", gap: 6 }}>
                {special.order.map((o, i) => (
                  <div key={o.colour} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
                    <span className="r2-display r2-num" style={{ width: 52, height: 40, borderRadius: 12, background: CONN[o.colour], color: "var(--r2-ink)", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 18 }} title={`${o.colour}: solved ${o.avg} on average`}>
                      {i + 1}
                    </span>
                    <span style={{ fontSize: 11, fontWeight: 600, color: "var(--r2-muted)", textTransform: "capitalize" }}>{o.colour}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
      {special.kind === "players" ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 8, maxWidth: 460 }}>
          {special.rows.map((r) => (
            <div key={r.player.id} style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <Avatar player={r.player} size={28} ring={r.you} />
              <span style={{ flex: 1, minWidth: 0, fontSize: 14, fontWeight: r.you ? 800 : 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{r.player.name}</span>
              <span style={{ fontSize: 12, fontWeight: 600, color: "var(--r2-muted)" }}>{r.detail}</span>
              <span className="r2-display r2-num" style={{ minWidth: 56, textAlign: "right", fontSize: 20, lineHeight: 1 }}>
                {r.value}
              </span>
            </div>
          ))}
        </div>
      ) : null}
      {special.kind === "ladder" ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 8, maxWidth: 460 }}>
          {special.rows.map((r, i) => (
            <div key={r.player.id} style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span className="r2-display r2-num" style={{ width: 22, fontSize: 18, color: "var(--r2-muted)" }}>
                {i + 1}
              </span>
              <Avatar player={r.player} size={28} ring={r.you} />
              <span style={{ flex: 1, minWidth: 0, fontSize: 14, fontWeight: r.you ? 800 : 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{r.player.name}</span>
              <span style={{ fontSize: 12, fontWeight: 600, color: "var(--r2-muted)" }}>{r.date}</span>
              <span className="r2-display r2-num" style={{ minWidth: 70, textAlign: "right", fontSize: 20, lineHeight: 1 }}>
                {r.value}
              </span>
            </div>
          ))}
        </div>
      ) : null}
    </Card>
  );
}
