// Client-side room memberships (this device) and the fetch wrapper that names the active room.

export const ROOM_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const ROOM_CODE_LENGTH = 4;
export const MEMBERSHIPS_KEY = "fatherdle.memberships";
export const ACTIVE_ROOM_KEY = "fatherdle.activeRoom";
export const LEGACY_IDENTITY_KEY = "fatherdle.playerId";
export const MAX_MEMBERSHIPS = 10;
export const ROOM_HEADER = "x-fatherdle-room";
export const GATE_EVENT = "fatherdle:room-gate";
export const MEMBERSHIPS_EVENT = "fatherdle:memberships";

export interface Membership {
  code: string;
  roomName: string;
  playerId: string; // "" until a player is picked
  playerName: string;
  joinedAt: string;
}

/** Uppercases, drops anything outside the room alphabet (look-alikes like 0 O 1 I L included), caps at 4. */
export function sanitizeCodeInput(raw: string): string {
  let out = "";
  for (const ch of String(raw ?? "").toUpperCase()) {
    if (ROOM_ALPHABET.includes(ch)) out += ch;
    if (out.length >= ROOM_CODE_LENGTH) break;
  }
  return out;
}

export function isCompleteCode(code: string): boolean {
  return code.length === ROOM_CODE_LENGTH && [...code].every((c) => ROOM_ALPHABET.includes(c));
}

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

function isMembership(m: unknown): m is Membership {
  const x = m as Membership;
  return !!x && typeof x.code === "string" && x.code.length > 0 && typeof x.roomName === "string";
}

export function getMemberships(): Membership[] {
  const s = storage();
  if (!s) return [];
  try {
    const parsed = JSON.parse(s.getItem(MEMBERSHIPS_KEY) || "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isMembership).map((m) => ({
      code: m.code,
      roomName: m.roomName,
      playerId: m.playerId || "",
      playerName: m.playerName || "",
      joinedAt: m.joinedAt || "",
    }));
  } catch {
    return [];
  }
}

function save(list: Membership[]): Membership[] {
  const trimmed = list.slice(0, MAX_MEMBERSHIPS);
  const s = storage();
  if (s) {
    s.setItem(MEMBERSHIPS_KEY, JSON.stringify(trimmed));
    window.dispatchEvent(new Event(MEMBERSHIPS_EVENT));
  }
  return trimmed;
}

export function getMembership(code: string): Membership | undefined {
  return getMemberships().find((m) => m.code === code);
}

/** Adds or updates a membership (keeping an already chosen player unless a new one is given). Newest first; oldest drop past 10. */
export function upsertMembership(input: Partial<Membership> & { code: string; roomName: string }): Membership[] {
  const list = getMemberships();
  const prev = list.find((m) => m.code === input.code);
  const next: Membership = {
    code: input.code,
    roomName: input.roomName,
    playerId: input.playerId ?? prev?.playerId ?? "",
    playerName: input.playerName ?? prev?.playerName ?? "",
    joinedAt: prev?.joinedAt || input.joinedAt || new Date().toISOString(),
  };
  const rest = list.filter((m) => m.code !== input.code);
  return save(prev ? list.map((m) => (m.code === input.code ? next : m)) : [next, ...rest]);
}

export function setMembershipPlayer(code: string, playerId: string, playerName: string): Membership[] {
  return save(getMemberships().map((m) => (m.code === code ? { ...m, playerId, playerName } : m)));
}

export function setMembershipRoomName(code: string, roomName: string): Membership[] {
  const list = getMemberships();
  if (!list.some((m) => m.code === code && m.roomName !== roomName)) return list;
  return save(list.map((m) => (m.code === code ? { ...m, roomName } : m)));
}

export function removeMembership(code: string): Membership[] {
  const list = save(getMemberships().filter((m) => m.code !== code));
  if (getActiveRoom() === code) {
    const s = storage();
    if (list[0]) s?.setItem(ACTIVE_ROOM_KEY, list[0].code);
    else s?.removeItem(ACTIVE_ROOM_KEY);
  }
  return list;
}

export function getActiveRoom(): string {
  return storage()?.getItem(ACTIVE_ROOM_KEY) || "";
}

export function setActiveRoom(code: string): void {
  const s = storage();
  if (!s) return;
  if (code) s.setItem(ACTIVE_ROOM_KEY, code);
  else s.removeItem(ACTIVE_ROOM_KEY);
  window.dispatchEvent(new Event(MEMBERSHIPS_EVENT));
}

export function inviteLink(code: string, origin?: string, path = "/"): string {
  const base = origin ?? (typeof window !== "undefined" ? window.location.origin : "");
  return `${base}${path}?room=${code}`;
}

export type GateReason = "no-room" | "unknown-room";

/** fetch() that names the active room on every call, and raises the gate event when the server rejects it. */
export async function apiFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  if (!headers.has(ROOM_HEADER)) {
    const active = getActiveRoom();
    if (active) headers.set(ROOM_HEADER, active);
  }
  // The room this request actually named, which may differ from the active one by the time it fails.
  const room = headers.get(ROOM_HEADER) || "";
  const res = await fetch(input, { ...init, headers });
  if ((res.status === 401 || res.status === 404) && typeof window !== "undefined") {
    try {
      const body = await res.clone().json();
      if (body?.error === "no-room" || body?.error === "unknown-room") {
        window.dispatchEvent(new CustomEvent(GATE_EVENT, { detail: { reason: body.error as GateReason, room } }));
      }
    } catch {
      /* not JSON */
    }
  }
  return res;
}

export interface RoomPreview {
  code: string;
  name: string;
  players: Array<{ id: string; name: string; color: string }>;
  /** Games the room tracks today. */
  activeGames?: string[];
}

export class RoomRequestError extends Error {
  constructor(public kind: "unknown" | "limited" | "invalid" | "network", message: string) {
    super(message);
  }
}

/** POST /api/rooms {action:"join"}. Throws RoomRequestError with a user-facing message. */
export async function joinRoomRequest(code: string): Promise<RoomPreview> {
  let res: Response;
  try {
    res = await fetch("/api/rooms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "join", code }),
    });
  } catch {
    throw new RoomRequestError("network", "Couldn't reach the server. Check your connection.");
  }
  if (res.status === 429) throw new RoomRequestError("limited", "Too many tries. Wait a few minutes and try again.");
  if (res.status === 404) throw new RoomRequestError("unknown", "No room with that code. Check it and try again.");
  if (!res.ok) throw new RoomRequestError("invalid", "Something went wrong. Try again.");
  return (await res.json()) as RoomPreview;
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

/** GET /api/rooms?code=: lightweight room info (name, players, activeGames). null if it can't be read. */
export async function fetchRoomInfo(code: string): Promise<RoomPreview | null> {
  try {
    const res = await fetch(`/api/rooms?code=${encodeURIComponent(code)}`);
    return res.ok ? ((await res.json()) as RoomPreview) : null;
  } catch {
    return null;
  }
}

/** The original league's room code, as the server knows it. */
export async function fetchLegacyCode(): Promise<string | null> {
  try {
    const res = await fetch("/api/rooms?legacy=1");
    if (!res.ok) return null;
    const body = await res.json();
    return typeof body?.code === "string" ? body.code : null;
  } catch {
    return null;
  }
}
