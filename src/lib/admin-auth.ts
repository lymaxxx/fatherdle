import { createHash, createHmac, timingSafeEqual } from "crypto";

import { legacyRoomCode } from "./db";

/** Pre-rooms cookie name. Still read for the legacy room for one release. */
export const ADMIN_COOKIE = "fatherdle_admin";
/** One cookie per room, so being admin of two rooms at once works. */
export const adminCookieName = (room: string) => `${ADMIN_COOKIE}_${room}`;

type CookieJar = { get(name: string): { value: string } | undefined };

/** True when the request carries a valid admin session for this room. */
export function hasAdminSession(cookies: CookieJar, room: string): boolean {
  if (isValidAdminToken(cookies.get(adminCookieName(room))?.value, room)) return true;
  return room === legacyRoomCode() && isValidAdminToken(cookies.get(ADMIN_COOKIE)?.value, room);
}
const SESSION_DAYS = 30;

// Fallback so the panel works out of the box. Set FATHERDLE_ADMIN_PASSWORD in Netlify to use
// your own password instead (it then takes precedence and this hash is ignored).
const DEFAULT_PASSWORD_HASH = "66032773a9f88ca749420b05ebd332f49186137636c3627ae2ec738011dd9766";

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function checkAdminPassword(input: string): boolean {
  const envPassword = process.env.FATHERDLE_ADMIN_PASSWORD;
  if (envPassword) return safeEqual(sha256(input), sha256(envPassword));
  return safeEqual(sha256(`fatherdle-admin:${input}`), DEFAULT_PASSWORD_HASH);
}

function sessionSecret(): string {
  return (
    process.env.FATHERDLE_ADMIN_SECRET ||
    sha256(`session:${process.env.FATHERDLE_ADMIN_PASSWORD || DEFAULT_PASSWORD_HASH}`)
  );
}

const sign = (payload: string) => createHmac("sha256", sessionSecret()).update(payload).digest("hex");

/** Token payload is `${room}.${expires}`, so a session for one room is useless in another. */
export function createAdminToken(room: string): { value: string; maxAgeSeconds: number } {
  const maxAgeSeconds = SESSION_DAYS * 24 * 60 * 60;
  const expires = Date.now() + maxAgeSeconds * 1000;
  const payload = `${room}.${expires}`;
  return { value: `${payload}.${sign(payload)}`, maxAgeSeconds };
}

export function isValidAdminToken(token: string | undefined, room: string): boolean {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [tokenRoom, expires, signature] = parts;
  if (tokenRoom !== room) return false;
  if (!safeEqual(signature, sign(`${tokenRoom}.${expires}`))) return false;
  return Number(expires) > Date.now();
}

/** True when a site-owner password is configured via FATHERDLE_ADMIN_PASSWORD. */
export const hasOwnerOverride = () => Boolean(process.env.FATHERDLE_ADMIN_PASSWORD);
