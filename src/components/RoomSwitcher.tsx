"use client";

import React from "react";
import { Check, Link2, LogOut, Plus, X } from "lucide-react";
import { useRooms } from "@/components/rooms-context";

/** Bottom sheet (centered card on desktop) listing this device's rooms. */
export function RoomSwitcher({
  open,
  onClose,
  onCopyInvite,
  copied,
}: {
  open: boolean;
  onClose: () => void;
  onCopyInvite: (code: string) => void;
  copied: boolean;
}) {
  const rooms = useRooms();
  if (!open || !rooms) return null;
  const { memberships, active } = rooms;
  const current = memberships.find((m) => m.code === active);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80" onClick={onClose}>
      <div
        role="dialog"
        aria-label="Your rooms"
        data-testid="room-switcher"
        onClick={(e) => e.stopPropagation()}
        className="bg-surface border border-line w-full sm:max-w-md rounded-t-[28px] sm:rounded-[24px] max-h-[88vh] overflow-y-auto p-5 pb-8 sm:pb-5 space-y-4 shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-[20px] font-extrabold tracking-tight">Your rooms</h2>
          <button type="button" aria-label="Close" onClick={onClose} className="tap w-9 h-9 rounded-full hover:bg-surface2 text-muted flex items-center justify-center">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-2">
          {memberships.map((m) => {
            const on = m.code === active;
            return (
              <button
                key={m.code}
                type="button"
                data-testid={`switch-${m.code}`}
                onClick={() => {
                  if (!on) rooms.switchRoom(m.code);
                  onClose();
                }}
                className={`tap w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-left border-[1.5px] ${
                  on ? "bg-surface2 border-lime" : "border-line hover:bg-surface2"
                }`}
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-[16px] font-bold truncate">{m.roomName}</span>
                  <span className="block text-[12px] text-muted truncate">
                    {m.playerName ? `You are ${m.playerName}` : "Pick your player"}
                  </span>
                </span>
                <span className="text-[12px] font-bold tracking-[0.12em] text-muted">{m.code}</span>
                {on && <Check className="w-4 h-4 text-lime shrink-0" />}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 gap-2 pt-1">
          {current && (
            <button
              type="button"
              onClick={() => onCopyInvite(current.code)}
              className="tap h-12 rounded-full border-[1.5px] border-line text-[14px] font-semibold inline-flex items-center justify-center gap-2 hover:bg-surface2"
            >
              {copied ? <Check className="w-4 h-4 text-lime" /> : <Link2 className="w-4 h-4" />}
              {copied ? "Invite link copied" : `Copy invite link for ${current.roomName}`}
            </button>
          )}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              data-testid="join-another"
              onClick={() => {
                onClose();
                rooms.openGate("join");
              }}
              className="tap h-12 rounded-full bg-lime text-[#121212] text-[14px] font-bold inline-flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              Join another
            </button>
            <button
              type="button"
              data-testid="create-another"
              onClick={() => {
                onClose();
                rooms.openGate("create");
              }}
              className="tap h-12 rounded-full border-[1.5px] border-line text-[14px] font-semibold hover:bg-surface2"
            >
              Create a room
            </button>
          </div>
          {current && (
            <button
              type="button"
              data-testid="leave-room"
              onClick={() => {
                if (window.confirm(`Leave ${current.roomName}? You can rejoin later with the code ${current.code}.`)) {
                  onClose();
                  rooms.leaveRoom(current.code);
                }
              }}
              className="tap h-11 rounded-full text-[14px] font-semibold text-orange inline-flex items-center justify-center gap-2 hover:bg-surface2"
            >
              <LogOut className="w-4 h-4" />
              Leave this room
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
