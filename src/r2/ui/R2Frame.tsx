"use client";

import React, { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useRooms } from "@/components/rooms-context";
import { RoomSwitcher } from "@/r2/overlays/RoomSwitcher";
import { PasteModal } from "@/r2/overlays/PasteModal";
import { WrappedAnnounce } from "@/r2/overlays/WrappedAnnounce";
import { R2PickPlayer } from "@/r2/overlays/RoomGate";
import { copyText, inviteLink, setMembershipPlayer } from "@/lib/client/rooms";
import { Header } from "./Header";
import { PhoneBar } from "./PhoneBar";
import { Dock } from "./Dock";
import { activeNav } from "./nav";
import { useShellData } from "@/r2/hooks/useShellData";
import { invalidateLeague } from "@/r2/hooks/useLeague";
import { useWrapped } from "@/r2/hooks/useWrapped";
import type { WrappedPillState } from "./WrappedPill";

/**
 * The / app frame: header (desktop), phone bar + dock (phone), content column, and the overlays the
 * shell owns (room switcher, paste modal, pick-player).
 */
export function R2Frame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/";
  const rooms = useRooms();
  const shell = useShellData();
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [pickDismissed, setPickDismissed] = useState(false);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [inviteCopied, setInviteCopied] = useState(false);

  const w = useWrapped(shell.todayDate);
  const { onWrapped, seen, force } = w;
  const vis = w.visibility;
  let wrapped: { state: WrappedPillState; countdown?: string } | undefined;
  if (vis === "locked") wrapped = { state: "locked", countdown: w.countdown };
  else if (vis === "open") wrapped = { state: onWrapped ? "active" : seen && !force ? "seen" : "open" };

  // Phone dock pill: live or pre-launch, never on the Wrapped page itself.
  const dockWrapped = onWrapped || vis === "hidden" ? undefined : { state: vis, countdown: w.opensIn };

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

  // Just joined a room (or the admin removed the player this device was using): ask who you are.
  const code = rooms?.active ?? "";
  const membership = rooms?.memberships.find((m) => m.code === code);
  const playersLoaded = shell.players.length > 0;
  const stale = Boolean(membership?.playerId) && playersLoaded && !shell.players.some((p) => p.id === membership?.playerId);
  useEffect(() => {
    if (stale && code) setMembershipPlayer(code, "", "");
  }, [stale, code]);
  useEffect(() => {
    setPickDismissed(false);
  }, [code]);
  const needPick = Boolean(rooms) && playersLoaded && !shell.me && (rooms?.pendingPick || stale) && !pickDismissed;

  // The dev kit renders its own copies of the chrome.
  if (pathname.startsWith("/kit")) return <>{children}</>;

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
        onRoomClick={(el) => { setAnchor(el); setSwitcherOpen(true); }}
        onPaste={openPaste}
      />
      <PhoneBar roomName={shell.roomName} meInitial={meInitial} meColor={shell.meColor} meName={shell.me?.name} onRoomClick={(el) => { setAnchor(el); setSwitcherOpen(true); }} />
      <main style={{ maxWidth: 1440, margin: "0 auto", padding: "var(--r2-body-pad)" }}>
        {children}
        <div className="md:hidden" aria-hidden style={{ height: "calc(var(--r2-page-bottom) - 24px)" }} />
      </main>
      <Dock active={active} firstGame={shell.firstGame} meId={meId} onPaste={openPaste} wrapped={dockWrapped} />

      <RoomSwitcher
        open={switcherOpen}
        onClose={() => setSwitcherOpen(false)}
        anchor={anchor}
        onCopyInvite={async (code) => {
          if (await copyText(inviteLink(code, undefined, "/"))) {
            setInviteCopied(true);
            setTimeout(() => setInviteCopied(false), 1800);
          }
        }}
        copied={inviteCopied}
      />
      <PasteModal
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
      <WrappedAnnounce ready={vis === "open" && !force && Boolean(shell.me) && !needPick && !pasteOpen && !switcherOpen} onWrapped={onWrapped} />
      {needPick ? (
        <div style={{ position: "fixed", inset: 0, zIndex: 70, overflowY: "auto", background: "var(--r2-bg)" }}>
          <R2PickPlayer
            roomName={`${shell.roomName} · ${code}`}
            players={shell.players.map((p) => ({ id: p.id, name: p.name, color: p.color, avatarInitials: p.avatarInitials }))}
            onPick={(id) => {
              const who = shell.players.find((p) => p.id === id);
              setMembershipPlayer(code, id, who?.name ?? "");
              rooms?.clearPendingPick();
              invalidateLeague();
              void shell.reload();
            }}
            onClose={() => {
              rooms?.clearPendingPick();
              setPickDismissed(true);
            }}
          />
        </div>
      ) : null}
    </>
  );
}
