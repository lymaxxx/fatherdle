"use client";

import { useEffect, useMemo, useState } from "react";
import { apiFetch, fetchRoomInfo, Membership } from "@/lib/client/rooms";
import { parseMultiGamePaste } from "@/lib/parsers";
import type { Player } from "@/lib/types";
import { buildTargets, joinList, MultiResult, otherRoomsFor, PasteSummary, summarise } from "@/lib/client/paste";

export interface PasteOutcome {
  summary: PasteSummary;
  results: MultiResult[];
  /** Rooms this paste was sent to (room codes). */
  rooms: string[];
}

export interface UsePasteResultOptions {
  isOpen: boolean;
  players: Player[];
  activePlayerId: string;
  defaultDate: string;
  activeRoom?: string;
  memberships?: Membership[];
  onSubmitted: () => void;
}

/**
 * State and actions of the paste flow, shared by the v1 and r2 modals: the parse preview, which other rooms the
 * paste also goes to, the /api/submit-multi call and the clipboard button. Each modal owns what happens after
 * success (v1 closes itself, r2 shows its success state).
 */
export function usePasteResult({ isOpen, players, activePlayerId, defaultDate, activeRoom = "", memberships = [], onSubmitted }: UsePasteResultOptions) {
  const [selectedPlayerId, setSelectedPlayerId] = useState(activePlayerId);
  const [leagueDate, setLeagueDate] = useState(defaultDate);
  const [rawText, setRawText] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Other rooms this device is in (with a player picked); all ticked by default. Only offered when the
  // selected player is this device's own player for the active room: pasting for someone else stays in this room.
  const isOwn = Boolean(activePlayerId) && selectedPlayerId === activePlayerId;
  const otherRooms = otherRoomsFor(memberships, activeRoom, isOwn);
  const [skipRooms, setSkipRooms] = useState<string[]>([]);
  // Games each room tracks (code -> slugs), fetched once per modal open. Missing = unknown, so nothing is flagged.
  const [roomGames, setRoomGames] = useState<Record<string, string[]>>({});
  const roomCodesKey = [activeRoom, ...memberships.map((m) => m.code)].join(",");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Re-sync whenever the modal opens so it reflects the current identity and date.
  useEffect(() => {
    if (isOpen) {
      setSelectedPlayerId(activePlayerId || players[0]?.id || "");
      setLeagueDate(defaultDate);
      setSkipRooms([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, activePlayerId, defaultDate]);
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setRoomGames({});
    const codes = [...new Set([activeRoom, ...memberships.filter((m) => m.playerId).map((m) => m.code)])].filter(Boolean);
    codes.forEach((code) =>
      fetchRoomInfo(code).then((info) => {
        if (!cancelled && info?.activeGames) setRoomGames((g) => ({ ...g, [code]: info.activeGames! }));
      })
    );
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, roomCodesKey]);

  const preview = useMemo(() => parseMultiGamePaste(rawText), [rawText]);

  const roomLabel = (code: string) => memberships.find((m) => m.code === code)?.roomName || "this room";
  const chosenRooms = [activeRoom, ...otherRooms.filter((m) => !skipRooms.includes(m.code)).map((m) => m.code)];
  const notTrackedIn = (slug: string) =>
    chosenRooms.filter((code) => roomGames[code] && !roomGames[code].includes(slug)).map(roomLabel);
  const toggleRoom = (code: string) =>
    setSkipRooms((arr) => (arr.includes(code) ? arr.filter((c) => c !== code) : [...arr, code]));

  /** POSTs the paste. Returns the outcome on success, or null after setting `errorMsg`. */
  const submit = async (): Promise<PasteOutcome | null> => {
    if (preview.parsed.length === 0) {
      setErrorMsg("Paste at least one recognisable game share text.");
      return null;
    }
    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      const targets = buildTargets(activeRoom, selectedPlayerId, otherRooms, skipRooms);
      const res = await apiFetch("/api/submit-multi", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rawText, targets, leagueDate }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Failed to save results.");
        return null;
      }
      const results = data.results as MultiResult[];
      const summary = summarise(results, targets.length > 1);
      if (summary.saved === 0 && (summary.gameOffEverywhere || summary.problems.length > 0)) {
        setErrorMsg(summary.text);
        return null;
      }
      onSubmitted();
      return { summary, results, rooms: targets.map((t) => t.room) };
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Network error");
      return null;
    } finally {
      setIsSubmitting(false);
    }
  };

  const pasteFromClipboard = async () => {
    setErrorMsg(null);
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        setErrorMsg("The clipboard is empty. Copy a result first.");
        return;
      }
      // Several games can be pasted one after another
      setRawText((prev) => (prev.trim() ? `${prev.trim()}\n\n${text.trim()}` : text.trim()));
    } catch {
      setErrorMsg("Couldn't read the clipboard. Tap and hold in the box below and choose Paste.");
    }
  };

  return {
    selectedPlayerId,
    setSelectedPlayerId,
    leagueDate,
    setLeagueDate,
    rawText,
    setRawText,
    isSubmitting,
    otherRooms,
    skipRooms,
    toggleRoom,
    chosenRooms,
    notTrackedIn,
    preview,
    errorMsg,
    setErrorMsg,
    submit,
    pasteFromClipboard,
    joinList,
  };
}
