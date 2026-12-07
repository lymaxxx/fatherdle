"use client";

import React, { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useRooms } from "@/components/rooms-context";
import { RoomSwitcher } from "@/components/RoomSwitcher";
import { PasteResultModal } from "@/components/PasteResultModal";
import { copyText, inviteLink } from "@/lib/client/rooms";
import { Header } from "./Header";
import { PhoneBar } from "./PhoneBar";
import { Dock } from "./Dock";
import { activeNav } from "./nav";
import { useShellData } from "@/r2/hooks/useShellData";
import { invalidateLeague } from "@/r2/hooks/useLeague";
import { WrappedForce, wrappedCountdown, wrappedForceFromSearch, wrappedVisibility } from "@/r2/wrapped";
import type { WrappedPillState } from "./WrappedPill";

const SEEN_KEY = "puzzleague.wrappedSeen";

/**
 * The /test app frame: header (desktop), phone bar + dock (phone), content column, and the overlays the
 * shell owns. TODO(step 7): replace RoomSwitcher / PasteResultModal with r2-skinned versions.
 */
export function R2Frame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/test";
  const rooms = useRooms();
  const shell = useShellData();
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [inviteCopied, setInviteCopied] = useState(false);
  const [force, setForce] = useState<WrappedForce>(null);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    setForce(wrappedForceFromSearch(window.location.search));
    try {
      setSeen(window.localStorage.getItem(SEEN_KEY) === "1");
    } catch {
      /* ignore */
    }
  }, [pathname]);

  const onWrapped = pathname.startsWith("/test/wrapped");
  useEffect(() => {
    if (!onWrapped) return;
    try {
      window.localStorage.setItem(SEEN_KEY, "1");
    } catch {
      /* ignore */
    }
  }, [onWrapped]);

  const vis = wrappedVisibility(shell.todayDate, force);
  let wrapped: { state: WrappedPillState; countdown?: string } | undefined;
  if (vis === "locked") wrapped = { state: "locked", countdown: wrappedCountdown(shell.todayDate) };
  else if (vis === "open") wrapped = { state: onWrapped ? "active" : seen && !force ? "seen" : "open" };

  const active = activeNav(pathname);
  const meId = shell.me?.id ?? "";
  const meInitial = shell.me?.avatarInitials ?? "?";
  const openPaste = () => setPasteOpen(true);
  // Pages (the phone quick actions, empty states) ask the frame to open the paste sheet.
  useEffect(() => {
    const open = () => setPasteOpen(true);
    window.addEventListener("r2:paste", open);
    return () => window.removeEventListener("r2:paste", open);
  }, []);

  // The dev kit renders its own copies of the chrome.
  if (pathname.startsWith("/test/kit")) return <>{children}</>;

  return (
    <>
      <Header
        roomName={shell.roomName}
        active={active}
        firstGame={shell.firstGame}
        meId={meId}
        meInitial={meInitial}
        meColor={shell.meColor}
        meName={shell.me?.name}
        wrapped={wrapped}
        onRoomClick={() => setSwitcherOpen(true)}
        onPaste={openPaste}
      />
      <PhoneBar roomName={shell.roomName} meInitial={meInitial} meColor={shell.meColor} meName={shell.me?.name} onRoomClick={() => setSwitcherOpen(true)} />
      <main style={{ maxWidth: 1440, margin: "0 auto", padding: "var(--r2-section-gap) var(--r2-margin) 120px" }}>{children}</main>
      <Dock active={active} firstGame={shell.firstGame} meId={meId} onPaste={openPaste} />

      <div className="r2-v1-overlays">
      <RoomSwitcher
        open={switcherOpen}
        onClose={() => setSwitcherOpen(false)}
        onCopyInvite={async (code) => {
          if (await copyText(inviteLink(code, undefined, "/test/"))) {
            setInviteCopied(true);
            setTimeout(() => setInviteCopied(false), 1800);
          }
        }}
        copied={inviteCopied}
      />
      <PasteResultModal
        isOpen={pasteOpen}
        onClose={() => setPasteOpen(false)}
        players={shell.players}
        activePlayerId={meId}
        defaultDate={shell.todayDate}
        activeRoom={shell.roomCode}
        memberships={rooms?.memberships ?? []}
        onSubmitted={() => {
          invalidateLeague();
          void shell.reload();
        }}
      />
      </div>
    </>
  );
}
