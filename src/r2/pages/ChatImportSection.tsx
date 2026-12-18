"use client";

import React, { useState } from "react";
import { ChevronDown, Upload } from "lucide-react";
import { GAMES } from "@/lib/constants";
import { firstName } from "@/lib/chat-import";
import { useChatImport } from "@/lib/client/useChatImport";

const h2: React.CSSProperties = { margin: 0, fontFamily: "var(--r2-font-display)", fontWeight: 400, fontSize: 24, lineHeight: 1, textTransform: "uppercase", letterSpacing: "0.01em" };
const small: React.CSSProperties = { margin: 0, fontSize: 14, color: "var(--r2-muted)", lineHeight: 1.45 };

/** WhatsApp chat import for /admin. Same logic as v1 (useChatImport), r2 styling. */
export function ChatImportSection({ players, onImported }: { players: { id: string; name: string }[]; onImported: () => void }) {
  const [open, setOpen] = useState(false);
  const c = useChatImport({ players, onImported, active: open });
  const { parsed, plan } = c;

  return (
    <section data-testid="chat-import" style={{ borderRadius: 28, padding: 20, background: "var(--r2-surface)", boxShadow: "inset 0 0 0 1px var(--r2-line)", display: "flex", flexDirection: "column", gap: 14 }}>
      <button
        type="button"
        aria-expanded={open}
        data-testid="chat-import-toggle"
        onClick={() => setOpen((o) => !o)}
        style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, minHeight: 44, padding: 0, border: 0, background: "transparent", color: "var(--r2-text)", textAlign: "left", cursor: "pointer", font: "inherit" }}
      >
        <span style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <span style={h2}>Chat import</span>
          <span style={small}>Paste or upload an exported WhatsApp chat. Every result goes to the right player and day.</span>
        </span>
        <ChevronDown size={22} aria-hidden style={{ flex: "none", transform: open ? "rotate(180deg)" : "none", transition: "transform var(--r2-t-fast)" }} />
      </button>

      {open ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <textarea
            aria-label="Exported chat text"
            data-testid="chat-import-text"
            value={c.raw}
            onChange={(e) => c.setRaw(e.target.value)}
            rows={5}
            placeholder="Paste the whole exported chat here…"
            className="r2-field"
            style={{ height: "auto", padding: 14, resize: "vertical", fontFamily: "var(--r2-font-body)", fontSize: 14, lineHeight: 1.4 }}
          />
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
            <button type="button" data-testid="chat-import-read" className="r2-btn r2-btn-lime" disabled={!c.raw.trim()} onClick={() => c.readChat(c.raw)}>Read chat</button>
            <label className="r2-btn r2-btn-outline" style={{ cursor: "pointer" }}>
              <Upload size={16} aria-hidden />
              Choose .txt file
              <input type="file" accept=".txt,text/plain" aria-label="Choose chat .txt file" style={{ display: "none" }} onChange={(e) => void c.onFile(e.target.files?.[0])} />
            </label>
          </div>
          <p style={{ ...small, fontSize: 13 }}>In WhatsApp: group, Export chat, Without media.</p>

          {c.message ? (
            <div role={c.message.kind === "error" ? "alert" : "status"} data-testid="chat-import-message" style={{ padding: "12px 16px", borderRadius: 16, fontSize: 14, fontWeight: 700, background: c.message.kind === "ok" ? "color-mix(in srgb, var(--r2-lime) 22%, transparent)" : "color-mix(in srgb, var(--r2-hot) 16%, transparent)", color: c.message.kind === "ok" ? "var(--r2-text)" : "var(--r2-hot)" }}>
              {c.message.text}
            </div>
          ) : null}

          {parsed && plan ? (
            <>
              <p style={{ ...small, color: "var(--r2-text)" }} data-testid="chat-import-found">
                Read {parsed.messages.length.toLocaleString()} messages and found <strong>{parsed.results.length}</strong> results
                {parsed.results.length > 0 ? ` (dates read as ${parsed.dateOrder === "DMY" ? "day/month" : "month/day"})` : ""}.{" "}
                {parsed.results.length > 0 ? (
                  <button type="button" onClick={c.swapDateOrder} data-testid="chat-import-swap" style={{ fontWeight: 700, textDecoration: "underline", background: "none", border: 0, padding: 0, color: "inherit", cursor: "pointer" }}>
                    Swap day/month
                  </button>
                ) : null}
              </p>

              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <div className="r2-label">Who is who</div>
                {parsed.senders.map((s) => (
                  <div key={s.name} style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
                    <div style={{ flex: "1 1 140px", minWidth: 0, fontSize: 15 }}>
                      <span style={{ fontWeight: 700 }}>{s.name}</span>
                      <span style={{ color: "var(--r2-muted)", fontSize: 13 }}> · {s.results} results</span>
                    </div>
                    <select aria-label={`Player for ${s.name}`} value={c.mapping[s.name] ?? "skip"} onChange={(e) => c.setMapping((m) => ({ ...m, [s.name]: e.target.value }))} className="r2-field" style={{ flex: "1 1 170px", width: "auto", height: 44 }}>
                      <option value="skip">Skip</option>
                      {players.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                      <option value="new">New player “{firstName(s.name)}”</option>
                    </select>
                  </div>
                ))}
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, maxWidth: 440 }}>
                <label style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: 6 }}>
                  <span className="r2-label">From</span>
                  <input type="date" value={c.from} onChange={(e) => c.setFrom(e.target.value)} className="r2-field" style={{ height: 44, minWidth: 0 }} />
                </label>
                <label style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: 6 }}>
                  <span className="r2-label">To</span>
                  <input type="date" value={c.to} onChange={(e) => c.setTo(e.target.value)} className="r2-field" style={{ height: 44, minWidth: 0 }} />
                </label>
              </div>

              <div data-testid="chat-import-preview" style={{ borderRadius: 20, padding: 16, background: "var(--r2-surface2)", display: "flex", flexDirection: "column", gap: 10 }}>
                <div style={{ fontSize: 15, lineHeight: 1.45 }}>
                  <strong>{plan.items.length}</strong> results from <strong>{plan.people}</strong> players across <strong>{plan.days}</strong> days: <strong>{plan.fresh} new</strong>
                  {plan.already > 0 ? <>, <span style={{ color: "var(--r2-muted)" }}>{plan.already} already in the league {c.overwrite ? "(will be replaced)" : "(will be skipped)"}</span></> : null}.
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {Object.entries(plan.perGame).sort((a, b) => b[1] - a[1]).map(([slug, n]) => (
                    <span key={slug} style={{ padding: "5px 11px", borderRadius: 99, fontSize: 12, fontWeight: 700, color: "var(--r2-ink)", background: GAMES[slug as keyof typeof GAMES]?.color ?? "var(--r2-lime)" }}>
                      {GAMES[slug as keyof typeof GAMES]?.name ?? slug} {n}
                    </span>
                  ))}
                </div>
                {c.unrecognised.length > 0 ? (
                  <div style={{ fontSize: 13, color: "var(--r2-hot)" }}>
                    Not imported, games Fatherdle doesn&apos;t know: {c.unrecognised.map(([name, n]) => `${name} ×${n}`).join(", ")}.
                  </div>
                ) : null}
              </div>

              <label style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 44, fontSize: 15, cursor: "pointer" }}>
                <input type="checkbox" checked={c.overwrite} onChange={(e) => c.setOverwrite(e.target.checked)} style={{ width: 20, height: 20, accentColor: "var(--r2-lime)" }} />
                Replace results that are already in the league
              </label>

              <button type="button" data-testid="chat-import-confirm" className="r2-btn r2-btn-lime r2-btn-lg" disabled={c.busy || plan.items.length === 0} onClick={() => void c.runImport()}>
                {c.busy ? "Importing…" : `Import ${c.overwrite ? plan.items.length : plan.fresh} results`}
              </button>
            </>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
