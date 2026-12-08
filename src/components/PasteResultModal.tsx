"use client";

import type { Membership } from "@/lib/client/rooms";
import React, { useState } from "react";
import { ClipboardPaste, CheckCircle2, AlertCircle, X } from "lucide-react";
import { gameOf } from "@/lib/constants";
import { usePasteResult } from "@/lib/client/usePasteResult";
import { joinList as join } from "@/lib/client/paste";
import { Player } from "@/lib/types";

export function PasteResultModal({
  isOpen,
  onClose,
  players,
  activePlayerId,
  defaultDate,
  activeRoom = "",
  memberships = [],
  onSubmitted,
}: {
  isOpen: boolean;
  onClose: () => void;
  players: Player[];
  activePlayerId: string;
  defaultDate: string;
  activeRoom?: string;
  memberships?: Membership[];
  onSubmitted: () => void;
}) {
  const {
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
    submit,
    pasteFromClipboard,
  } = usePasteResult({ isOpen, players, activePlayerId, defaultDate, activeRoom, memberships, onSubmitted });
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const outcome = await submit();
    if (!outcome) return;
    const { summary } = outcome;
    setSuccessMsg(summary.text);
    setTimeout(() => {
      setSuccessMsg(null);
      setRawText("");
      onClose();
    }, summary.problems.length || summary.notes.length ? 2600 : 700);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4">
      <div className="bg-surface border border-line rounded-[24px] w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-line/60">
          <div className="flex items-center gap-2.5">
            <div className="w-3 h-3 rounded-full bg-lime" />
            <h2 className="text-[19px] font-extrabold tracking-tight text-text">
              Paste results
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-muted hover:text-text p-1.5 rounded-full transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5">
          {/* Multi-game textarea */}
          <div>
            <div className="flex items-center justify-between gap-3 mb-2">
              <label className="text-[12px] font-bold text-text">Share text</label>
              <div className="flex items-center gap-2">
                {rawText && (
                  <button
                    type="button"
                    onClick={() => setRawText("")}
                    className="text-[12px] font-bold text-muted hover:text-text px-2 py-1"
                  >
                    Clear
                  </button>
                )}
                <button
                  type="button"
                  onClick={pasteFromClipboard}
                  className="inline-flex items-center gap-1.5 rounded-full bg-lime text-[#121212] px-4 py-2 text-[13px] font-extrabold"
                >
                  <ClipboardPaste className="w-4 h-4" />
                  <span>Paste</span>
                </button>
              </div>
            </div>
            <textarea
              rows={5}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={`Paste your copied share text from Wordle, MapTap, Krillion, Noillirk, Huedle, Flagle, Catfishing, Poople, Wordishingrilliontapdle, Metrodle, Connections, Strands, GeoGuessr, Flagcognito, Flagments, or Whenography...\n\nYou can paste several games in this box at once — Fatherdle splits and identifies them automatically.`}
              className="w-full bg-bg border border-line rounded-2xl p-4 text-[13px] font-mono text-text placeholder:text-muted/60 focus:outline-none focus:border-lime resize-y min-h-[7.5rem] sm:min-h-[11rem]"
            />
          </div>

          {/* Player & Date selector */}
          <div className="grid grid-cols-2 gap-3">
            <div className="min-w-0">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-muted mb-1.5">
                Player
              </label>
              <select
                value={selectedPlayerId}
                onChange={(e) => setSelectedPlayerId(e.target.value)}
                className="w-full bg-surface2 border border-line rounded-xl px-3.5 py-2.5 text-sm font-bold text-text focus:outline-none focus:border-lime"
              >
                {players.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="min-w-0">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-muted mb-1.5">
                Date (London)
              </label>
              <input
                type="date"
                value={leagueDate}
                max={defaultDate}
                onChange={(e) => setLeagueDate(e.target.value)}
                className="block w-full min-w-0 max-w-full bg-surface2 border border-line rounded-xl px-3.5 py-2.5 text-sm font-bold text-text focus:outline-none focus:border-lime"
              />
            </div>
          </div>

          {/* Live Detection Preview */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
                Detected games ({preview.parsed.length})
              </span>
              {preview.unrecognisedBlocks.length > 0 && (
                <span className="text-[11px] text-orange font-semibold">
                  {preview.unrecognisedBlocks.length} unrecognised block(s)
                </span>
              )}
            </div>

            {preview.parsed.length === 0 ? (
              <div className="bg-bg/60 border border-line/50 rounded-xl p-4 text-[12px] text-muted">
                Supports: <strong className="text-text">Wordle</strong>,{" "}
                <strong className="text-text">MapTap</strong>,{" "}
                <strong className="text-text">Krillion</strong>,{" "}
                <strong className="text-text">Noillirk</strong>,{" "}
                <strong className="text-text">Huedle</strong>,{" "}
                <strong className="text-text">Flagle</strong>,{" "}
                <strong className="text-text">Catfishing</strong>,{" "}
                <strong className="text-text">Poople</strong>,{" "}
                <strong className="text-text">Wordishingrilliontapdle</strong>,{" "}
                <strong className="text-text">Metrodle</strong>,{" "}
                <strong className="text-text">Connections</strong>,{" "}
                <strong className="text-text">Strands</strong>,{" "}
                <strong className="text-text">GeoGuessr</strong>,{" "}
                <strong className="text-text">Flagcognito</strong>, and{" "}
                <strong className="text-text">Flagments</strong>.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {preview.parsed.map((item, idx) => {
                  const g = gameOf(item.gameSlug);
                  return (
                    <div
                      key={`${item.gameSlug}_${idx}`}
                      className="bg-surface2 border border-line/70 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-2.5 h-6 rounded-full shrink-0"
                          style={{ backgroundColor: g.color }}
                        />
                        <div className="truncate">
                          <div className="text-[13px] font-bold text-text flex items-center gap-1.5">
                            <span>{g.name}</span>
                            {item.puzzleId && (
                              <span className="text-[11px] font-medium text-muted">
                                {item.puzzleId}
                              </span>
                            )}
                          </div>
                          {notTrackedIn(item.gameSlug).length > 0 ? (
                            <div data-testid="not-tracked" className="text-[11px] font-semibold text-orange truncate">
                              not tracked in {join(notTrackedIn(item.gameSlug))}
                            </div>
                          ) : (
                            <div className="text-[11px] text-muted">
                              {g.rankingDirection === "lower" ? "Lower is better" : "Higher is better"}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-serif text-[22px] leading-none text-lime">
                          {item.displayResult}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {errorMsg && (
            <div className="bg-orange/15 border border-orange text-orange rounded-xl px-4 py-2.5 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="bg-lime/15 border border-lime text-lime rounded-xl px-4 py-2.5 text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Footer actions */}
          <div className="sticky bottom-0 -mx-6 -mb-6 px-6 py-3 sm:py-4 bg-surface border-t border-line/60 space-y-2.5">
            {otherRooms.length > 0 && (
              <div data-testid="room-targets" className="flex flex-wrap items-center gap-x-1.5 gap-y-1.5 text-[12px]">
                <span className="font-bold text-muted">Also saving to:</span>
                {otherRooms.map((m) => {
                  const on = !skipRooms.includes(m.code);
                  return (
                    <button
                      key={m.code}
                      type="button"
                      aria-pressed={on}
                      data-testid={`target-${m.code}`}
                      onClick={() => toggleRoom(m.code)}
                      className={`inline-flex items-center gap-1 px-2.5 h-7 rounded-full border-[1.5px] font-semibold ${
                        on ? "border-lime bg-lime/10 text-text" : "border-line text-muted line-through"
                      }`}
                    >
                      {m.roomName}
                      {on && <CheckCircle2 className="w-3.5 h-3.5 text-lime" strokeWidth={3} />}
                    </button>
                  );
                })}
              </div>
            )}
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-full border border-line text-sm font-bold text-text hover:bg-surface2"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting || preview.parsed.length === 0}
                className="px-6 py-2.5 rounded-full bg-lime text-[#121212] text-sm font-bold flex items-center gap-2 hover:brightness-95 disabled:opacity-40 transition-all"
              >
                <ClipboardPaste className="w-4 h-4" />
                <span>
                  {isSubmitting
                    ? "Saving..."
                    : chosenRooms.length > 1
                      ? `Submit to ${chosenRooms.length} rooms`
                      : `Submit ${preview.parsed.length || ""} ${preview.parsed.length === 1 ? "result" : "results"}`}
                </span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
