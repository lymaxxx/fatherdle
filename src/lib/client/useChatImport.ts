"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { apiFetch } from "@/lib/client/rooms";
import { adminCall } from "@/lib/client/useAdmin";
import { ParsedChat, parseWhatsAppChat, suggestPlayerId } from "@/lib/chat-import";
import { describeImportResult, planChatImport } from "@/lib/chat-import-plan";

interface PlayerLite {
  id: string;
  name: string;
}

/** State and actions of the WhatsApp chat import, shared by the v1 and r2 admin panels. */
export function useChatImport({ players, onImported, active = true }: { players: PlayerLite[]; onImported: () => void; active?: boolean }) {
  const [raw, setRaw] = useState("");
  const [parsed, setParsed] = useState<ParsedChat | null>(null);
  const [mapping, setMapping] = useState<Record<string, string>>({}); // sender -> player id | "new" | "skip"
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [overwrite, setOverwrite] = useState(false);
  const [existing, setExisting] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const loadExisting = useCallback(async () => {
    try {
      const res = await apiFetch("/api/admin?keys=1");
      const json = await res.json();
      setExisting(new Set<string>(json.resultKeys ?? []));
    } catch {
      setExisting(new Set());
    }
  }, []);

  useEffect(() => {
    if (active) loadExisting();
  }, [active, loadExisting]);

  const readChat = (text: string, order?: "DMY" | "MDY") => {
    setMessage(null);
    const chat = parseWhatsAppChat(text, order);
    if (chat.messages.length === 0) {
      setParsed(null);
      setMessage({
        kind: "error",
        text: "Couldn't find any chat messages. Paste the text from the exported chat (the _chat.txt file).",
      });
      return;
    }
    const next: Record<string, string> = {};
    for (const s of chat.senders) {
      next[s.name] = suggestPlayerId(s.name, players as never) ?? (s.results > 0 ? "new" : "skip");
    }
    setMapping(next);
    const dates = chat.results.map((r) => r.date).sort();
    setFrom(dates[0] ?? "");
    setTo(dates[dates.length - 1] ?? "");
    setParsed(chat);
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    if (/\.zip$/i.test(file.name)) {
      setMessage({ kind: "error", text: "That's a zip. Open it and use the _chat.txt inside." });
      return;
    }
    const text = await file.text();
    setRaw(text);
    readChat(text);
  };

  const plan = useMemo(() => (parsed ? planChatImport(parsed, mapping, from, to, existing) : null), [parsed, mapping, from, to, existing]);

  const runImport = async () => {
    if (!plan || plan.items.length === 0) return;
    setBusy(true);
    setMessage(null);
    try {
      const out = await adminCall({
        action: "import-results",
        overwrite,
        entries: plan.items.map((i) => ({ player: i.ref, date: i.r.date, text: i.r.text, sentAt: i.r.sentAt })),
      });
      setMessage({ kind: "ok", text: describeImportResult(out) });
      await loadExisting();
      onImported();
    } catch (e) {
      setMessage({ kind: "error", text: e instanceof Error ? e.message : "Import failed." });
    } finally {
      setBusy(false);
    }
  };

  /** Read the same chat again with day and month the other way round. */
  const swapDateOrder = () => {
    if (parsed && raw) readChat(raw, parsed.dateOrder === "DMY" ? "MDY" : "DMY");
  };

  const unrecognised = parsed ? Object.entries(parsed.unrecognised).sort((a, b) => b[1] - a[1]) : [];

  return { raw, setRaw, parsed, mapping, setMapping, from, setFrom, to, setTo, overwrite, setOverwrite, busy, message, readChat, onFile, plan, runImport, unrecognised, swapDateOrder };
}
