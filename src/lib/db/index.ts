import { getStore } from "@netlify/blobs";
import { nodeFetch } from "./node-fetch";
import fs from "fs";
import path from "path";
import { DEFAULT_PLAYERS } from "../constants";
import { getLondonDateString } from "../analytics/dates";
import { randomBytes, randomInt, createHash, timingSafeEqual } from "crypto";
import { GameSlug, LeagueData, Player, RoomSettings, Submission } from "../types";
import { parseMultiGamePaste, parseFlagments } from "../parsers";
import { computeSyncId, syncIdOf } from "../sync";
import quizboisSeed from "../seed/quizbois-seed.json";
import newGamesBackfill from "../seed/backfill-newgames.json";
import nov16to22Backfill from "../seed/backfill-nov16-22.json";
import { repairLastYearMaptap, repairSwappedGeoguessrDates, repairSwappedImportDates } from "./repairs";

const GEOGUESSR_DATE_REPAIR = "geoguessr-mdy-2026-12-15";
const IMPORT_DATE_REPAIR = "import-mdy-2026-12-18";
const MAPTAP_YEAR_REPAIR = "maptap-year-2026-12-18";
/** Nobody logged results before late October 2026. */
const LEAGUE_START = "2026-10-15";

/**
 * Storage layer.
 *
 * League data (players + submissions) lives in one JSON document that is kept in memory
 * and persisted to:
 *   - Netlify Blobs when running on Netlify (survives deploys and cold starts)
 *   - data/league.json when running locally
 *
 * FATHERDLE_DEMO=1 seeds a fictional six-player league and pins "today" to 2026-11-14.
 * Without it the league starts empty and "today" is the real Europe/London date.
 */

export const DEMO_TODAY = "2026-11-14";

export function isDemoMode(): boolean {
  return process.env.FATHERDLE_DEMO === "1" || process.env.FATHERDLE_DEMO === "true";
}

export function getTodayDate(): string {
  // FATHERDLE_TODAY=YYYY-MM-DD pretends it is that day (handy for trying the Monday banner)
  const forced = process.env.FATHERDLE_TODAY;
  if (forced && /^\d{4}-\d{2}-\d{2}$/.test(forced)) return forced;
  return isDemoMode() ? DEMO_TODAY : getLondonDateString();
}

const BLOB_STORE = "fatherdle";
/** Key of the pre-rooms single league blob. Never modified or deleted; it is the migration source and backup. */
const LEGACY_BLOB_KEY = isDemoMode() ? "league-demo" : "league";

function dataDir(): string {
  return process.env.FATHERDLE_DATA_DIR || path.join(process.cwd(), "data");
}
const legacyLocalFile = () => path.join(dataDir(), isDemoMode() ? "league-demo.json" : "league.json");
const roomLocalFile = (room: string) => path.join(dataDir(), "rooms", `${room}.json`);
const roomBlobKey = (room: string) => `room/${room}`;

// ---------------------------------------------------------------------------------------------
// Rooms: codes, legacy room
// ---------------------------------------------------------------------------------------------

export const ROOM_CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const ROOM_CODE_LENGTH = 4;

export const normalizeRoomCode = (code: string) => String(code ?? "").trim().toUpperCase();
export const isValidRoomCodeFormat = (code: string) =>
  code.length === ROOM_CODE_LENGTH && [...code].every((c) => ROOM_CODE_ALPHABET.includes(c));

export function generateRoomCode(): string {
  let out = "";
  for (let i = 0; i < ROOM_CODE_LENGTH; i++) out += ROOM_CODE_ALPHABET[randomInt(ROOM_CODE_ALPHABET.length)];
  return out;
}

/** The room that holds the pre-rooms league. Demo mode uses "DEMO". */
export function legacyRoomCode(): string {
  if (isDemoMode()) return "DEMO";
  return normalizeRoomCode(process.env.FATHERDLE_LEGACY_ROOM || "DADS");
}
const isLegacyRoom = (room: string) => room === legacyRoomCode();

const hashPin = (pin: string, salt: string) => createHash("sha256").update(`${salt}:${pin}`).digest("hex");
const newPin = () => String(randomInt(0, 1_000_000)).padStart(6, "0");

function onNetlify(): boolean {
  // Serverless runtimes have a read-only filesystem, so anything that looks like Netlify/Lambda
  // must use Blobs. Only plain local Node falls back to a JSON file.
  return Boolean(
    process.env.NETLIFY ||
      process.env.NETLIFY_BLOBS_CONTEXT ||
      process.env.NETLIFY_DEV ||
      process.env.AWS_LAMBDA_FUNCTION_NAME ||
      process.env.LAMBDA_TASK_ROOT
  );
}

export function storageKind(): "netlify-blobs" | "local-file" {
  return onNetlify() ? "netlify-blobs" : "local-file";
}


/**
 * Next.js wraps the global fetch with its own caching layer; hand the Blobs client the original,
 * unwrapped fetch so requests behave like plain Node fetches.
 */
function rawFetch(): typeof fetch {
  // Node's own http/https client: the platform fetch hung on every Blobs request.
  return nodeFetch as typeof fetch;
}

interface BlobsContext {
  apiURL?: string;
  edgeURL?: string;
  uncachedEdgeURL?: string;
  primaryRegion?: string;
  siteID?: string;
  token?: string;
  deployID?: string;
}

function blobsContext(): BlobsContext {
  const raw =
    (globalThis as { netlifyBlobsContext?: string }).netlifyBlobsContext ||
    process.env.NETLIFY_BLOBS_CONTEXT;
  if (!raw) return {};
  try {
    return JSON.parse(Buffer.from(raw, "base64").toString("utf8")) as BlobsContext;
  } catch {
    return {};
  }
}

type StoreRoute = { label: string; open: () => ReturnType<typeof getStore>; timeoutMs: number };

/**
 * Ways of reaching the store, tried in order. Manual credentials win if set; otherwise the
 * automatic edge route, then the Netlify API using the same automatic credentials.
 */
function storeRoutes(): StoreRoute[] {
  // The automatic deploy credentials come first: a manual token can be revoked (e.g. a personal
  // access token after a plan change) and must never be the only way in. Manual credentials, if set,
  // are the last resort.
  const routes: StoreRoute[] = [
    // Strong reads: a stale edge-cached copy could otherwise be read, modified and written back, losing results.
    // If the context has no uncachedEdgeURL the client throws BlobsConsistencyError and the next route is tried.
    {
      label: "edge",
      open: () => getStore({ name: BLOB_STORE, consistency: "strong", fetch: rawFetch() }),
      timeoutMs: 3000,
    },
  ];
  if (blobsContext().siteID && blobsContext().token) {
    routes.push({
      label: "api",
      // Read the context on every open: its token is per deploy/invocation and must not be cached.
      open: () => {
        const ctx = blobsContext();
        return getStore({
          name: BLOB_STORE,
          siteID: ctx.siteID!,
          token: ctx.token!,
          apiURL: ctx.apiURL,
          consistency: "strong",
          fetch: rawFetch(),
        });
      },
      timeoutMs: 4000,
    });
  }
  const siteID = process.env.FATHERDLE_BLOBS_SITE_ID;
  const token = process.env.FATHERDLE_BLOBS_TOKEN;
  if (siteID && token) {
    routes.push({
      label: "manual credentials",
      open: () => getStore({ name: BLOB_STORE, siteID, token, consistency: "strong", fetch: rawFetch() }),
      timeoutMs: 7000,
    });
  }
  return routes;
}

let workingRoute: StoreRoute | null = null;

/** Runs a Blobs call on the route that last worked, or tries each route until one does. */
async function onStore<T>(
  what: string,
  fn: (store: ReturnType<typeof getStore>) => Promise<T>
): Promise<T> {
  // The route that last worked goes first, but the others are still tried in this same request if it fails.
  const all = storeRoutes();
  const routes = workingRoute ? [workingRoute, ...all.filter((r) => r.label !== workingRoute!.label)] : all;
  const errors: string[] = [];
  for (const route of routes) {
    try {
      const result = await withTimeout(fn(route.open()), route.timeoutMs, `Netlify Blobs ${what} (${route.label})`);
      workingRoute = route;
      return result;
    } catch (e) {
      errors.push(e instanceof Error ? e.message : String(e));
    }
  }
  workingRoute = null;
  throw new Error(errors.join("; "));
}

/** What the server can see about its Blobs setup, for /api/health (no secrets). */
export function blobDiagnostics() {
  const f = globalThis.fetch as typeof fetch & { _nextOriginalFetch?: unknown; __nextPatched?: unknown };
  const ctx = blobsContext();
  const host = (u?: string) => {
    try {
      return u ? new URL(u).host : null;
    } catch {
      return "invalid";
    }
  };
  return {
    envContext: Boolean(process.env.NETLIFY_BLOBS_CONTEXT),
    globalContext: Boolean((globalThis as { netlifyBlobsContext?: unknown }).netlifyBlobsContext),
    contextKeys: Object.keys(ctx),
    apiHost: host(ctx.apiURL),
    edgeHost: host(ctx.edgeURL),
    uncachedEdgeHost: host(ctx.uncachedEdgeURL),
    primaryRegion: ctx.primaryRegion ?? null,
    manualCredentials: Boolean(process.env.FATHERDLE_BLOBS_SITE_ID && process.env.FATHERDLE_BLOBS_TOKEN),
    usingOriginalFetch: Boolean(f._nextOriginalFetch),
    workingRoute: workingRoute?.label ?? null,
  };
}

/** Fail with a readable message instead of hanging until the platform kills the request. */
function withTimeout<T>(work: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms / 1000}s`)), ms);
    work.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e) => {
        clearTimeout(timer);
        reject(e);
      }
    );
  });
}

async function readPersisted(room: string): Promise<LeagueData | null> {
  if (onNetlify()) {
    const value = await onStore("read", (store) => store.get(roomBlobKey(room), { type: "json" }));
    return (value as LeagueData | null) ?? null;
  }
  try {
    return JSON.parse(fs.readFileSync(roomLocalFile(room), "utf8")) as LeagueData;
  } catch {
    return null;
  }
}

async function readLegacySource(): Promise<LeagueData | null> {
  if (onNetlify()) {
    const value = await onStore("read legacy", (store) => store.get(LEGACY_BLOB_KEY, { type: "json" }));
    return (value as LeagueData | null) ?? null;
  }
  try {
    return JSON.parse(fs.readFileSync(legacyLocalFile(), "utf8")) as LeagueData;
  } catch {
    return null;
  }
}

async function writePersisted(room: string, data: LeagueData): Promise<void> {
  if (onNetlify()) {
    await onStore("write", (store) => store.setJSON(roomBlobKey(room), data));
    return;
  }
  const file = roomLocalFile(room);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data));
}

/** Writes only if the room does not exist yet. Returns false if someone else created it first. */
async function writePersistedIfNew(room: string, data: LeagueData): Promise<boolean> {
  if (onNetlify()) {
    const res = await onStore("create", (store) => store.setJSON(roomBlobKey(room), data, { onlyIfNew: true }));
    return Boolean((res as { modified?: boolean } | undefined)?.modified ?? true);
  }
  const file = roomLocalFile(room);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  try {
    fs.writeFileSync(file, JSON.stringify(data), { flag: "wx" });
    return true;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "EEXIST") return false;
    throw e;
  }
}

/**
 * Wordishingrilliontapdle and Noillirk used to store their unit in the result text ("10,857 pts",
 * "5,863m"). The unit is implied by the game, so keep just the number. Returns true if anything changed.
 */
function normalizeResults(data: LeagueData): boolean {
  let changed = false;
  for (const s of data.submissions) {
    let next = s.displayResult;
    if (s.gameSlug === "wordishingrilliontapdle") next = next.replace(/\s*pts$/i, "");
    else if (s.gameSlug === "noillirk") next = next.replace(/m$/i, "");
    if (next !== s.displayResult) {
      s.displayResult = next;
      changed = true;
    }
    // Flagments shares that say "Found it" were first stored as unsolved; read them again
    if (s.gameSlug === "flagments" && s.failed && /\bfound it\b/i.test(s.rawText)) {
      const fixed = parseFlagments(s.rawText);
      if (fixed && !fixed.failed) {
        s.primaryValue = fixed.primaryValue;
        s.secondaryValue = fixed.secondaryValue;
        s.tertiaryValue = fixed.tertiaryValue;
        s.displayResult = fixed.displayResult;
        s.failed = false;
        s.metadataJson = JSON.stringify(fixed.metadata ?? {});
        changed = true;
      }
    }
  }
  return changed;
}

const CACHE_TTL_MS = 2000;
const caches = new Map<string, { data: LeagueData; at: number }>();
const loadings = new Map<string, Promise<LeagueData>>();
const writeChains = new Map<string, Promise<void>>();

/** Forget everything held in memory (tests). */
export function resetRoomCaches(): void {
  caches.clear();
  loadings.clear();
  writeChains.clear();
}

function legacyRoomSettings(): RoomSettings {
  return {
    code: legacyRoomCode(),
    name: "Fatherdle",
    createdAt: new Date().toISOString(),
    adminPinHash: null, // null = use the global admin password
    pinSalt: "",
    disabledGames: [],
  };
}

/** Builds the first copy of the legacy room: the old blob if there is one, otherwise seed/demo data. */
async function buildLegacyInitial(): Promise<LeagueData> {
  const old = await readLegacySource();
  let data: LeagueData;
  if (old) data = JSON.parse(JSON.stringify(old)) as LeagueData;
  else if (isDemoMode()) data = buildDemoDataset();
  else if (onNetlify()) {
    // Never invent a league in production: a missing/unreadable legacy blob must not become a seeded room.
    if (process.env.FATHERDLE_ALLOW_EMPTY_LEGACY === "1") data = { players: [], submissions: [] };
    else {
      throw new Error(
        `The original league data ("${LEGACY_BLOB_KEY}") could not be found, so room ${legacyRoomCode()} was not created. ` +
          "Nothing was written. Check the Netlify Blobs store, or set FATHERDLE_ALLOW_EMPTY_LEGACY=1 to start empty."
      );
    }
  } else if (seedEnabled()) data = mergeQuizboisSeed({ players: [], submissions: [] });
  else data = { players: [], submissions: [] };
  data.room = data.room ?? legacyRoomSettings();
  return data;
}

/**
 * Several function instances can run at once, so the in-memory copy is only trusted for a
 * couple of seconds, and every write starts from a fresh read.
 */
async function load(room: string, forWrite = false): Promise<LeagueData> {
  const hit = caches.get(room);
  if (hit && !forWrite && Date.now() - hit.at < CACHE_TTL_MS) return hit.data;
  let loading = loadings.get(room);
  if (!loading) {
    loading = (async () => {
      let data = await readPersisted(room);
      if (!data && isLegacyRoom(room)) {
        // First load of the legacy room: copy the old single-league blob (left untouched) into room/<CODE>.
        const initial = await buildLegacyInitial();
        if (await writePersistedIfNew(room, initial)) data = initial;
        else data = await readPersisted(room); // lost a race with another instance
      }
      if (!data) throw new RoomNotFoundError(room);
      if (isLegacyRoom(room)) {
        const normalised = normalizeResults(data);
        const backfilled = applyBackfills(data);
        if (normalised || backfilled) await writePersisted(room, data);
      }
      const done = (data.appliedBackfills ??= []);
      if (!done.includes(GEOGUESSR_DATE_REPAIR)) {
        const moved = repairSwappedGeoguessrDates(data, getTodayDate());
        if (moved) console.log(`[repair] ${room}: ${moved} GeoGuessr result(s) moved to the month/day date`);
        done.push(GEOGUESSR_DATE_REPAIR);
        await writePersisted(room, data);
      }
      if (!done.includes(IMPORT_DATE_REPAIR)) {
        const moved = repairSwappedImportDates(data, LEAGUE_START, getTodayDate());
        if (moved) console.log(`[repair] ${room}: ${moved} imported result(s) moved to the month/day date`);
        done.push(IMPORT_DATE_REPAIR);
        await writePersisted(room, data);
      }
      if (!done.includes(MAPTAP_YEAR_REPAIR)) {
        const moved = repairLastYearMaptap(data, LEAGUE_START, getTodayDate());
        if (moved) console.log(`[repair] ${room}: ${moved} MapTap result(s) moved from last year`);
        done.push(MAPTAP_YEAR_REPAIR);
        await writePersisted(room, data);
      }
      caches.set(room, { data, at: Date.now() });
      return data;
    })().finally(() => {
      loadings.delete(room);
    });
    loadings.set(room, loading);
  }
  return loading;
}

/** Serialise writes so concurrent requests can't clobber each other. */
function persist(room: string, data: LeagueData): Promise<void> {
  const chain = (writeChains.get(room) ?? Promise.resolve()).then(async () => {
    await writePersisted(room, data);
    caches.set(room, { data, at: Date.now() });
  });
  writeChains.set(room, chain.catch(() => undefined));
  return chain;
}

export class RoomNotFoundError extends Error {
  constructor(public room: string) {
    super(`Unknown room ${room}`);
    this.name = "RoomNotFoundError";
  }
}

const SEED_PALETTE = ["#E6EB5E", "#FF8A3D", "#E3CDBE", "#6FA8DC", "#8A8C45", "#F2A7C3", "#5CC8B0", "#B79CF5", "#B8794F"];

function seedEnabled(): boolean {
  return process.env.FATHERDLE_SEED !== "none";
}

/**
 * Merges the Quizbois chat history (9-14 Nov 2026) into a league document: adds missing players by
 * first name and upserts every parsed result. Safe to run more than once.
 */
function makeSubmission(
  playerId: string,
  date: string,
  item: ReturnType<typeof parseMultiGamePaste>["parsed"][number]
): Submission {
  return {
    id: `sub_${date}_${item.gameSlug}_${playerId}`,
    playerId,
    gameSlug: item.gameSlug,
    leagueDate: date,
    puzzleId: item.puzzleId,
    rawText: item.rawText,
    primaryValue: item.primaryValue,
    secondaryValue: item.secondaryValue,
    tertiaryValue: item.tertiaryValue,
    displayResult: item.displayResult,
    failed: item.failed,
    metadataJson: JSON.stringify(item.metadata),
    submittedAt: `${date}T12:00:00.000Z`,
    isLate: false,
    isCorrected: false,
  };
}

const slugOfName = (name: string) =>
  name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Parses each entry's share text and adds the results for the matching player (by first name). */
function applySeedEntries(
  data: LeagueData,
  entries: Array<{ date: string; player: string; text: string }>,
  overwrite: boolean
): number {
  let added = 0;
  for (const entry of entries) {
    const player = data.players.find((p) => p.slug === slugOfName(entry.player));
    if (!player) continue;
    for (const item of parseMultiGamePaste(entry.text).parsed) {
      const exists = data.submissions.some(
        (x) => x.playerId === player.id && x.gameSlug === item.gameSlug && x.leagueDate === entry.date
      );
      if (exists && !overwrite) continue;
      const sub = makeSubmission(player.id, entry.date, item);
      const id = sub.id;
      const i = data.submissions.findIndex((x) => x.id === id);
      if (i >= 0) data.submissions[i] = sub;
      else data.submissions.push(sub);
      added++;
    }
  }
  return added;
}

/**
 * Adds history for games that were supported later (Metrodle, Connections, Strands) to leagues that
 * already exist. Runs once per league, never overwrites a result, and skips players that were
 * renamed or removed.
 */
function applyBackfills(data: LeagueData): boolean {
  const done = (data.appliedBackfills ??= []);
  let changed = false;
  for (const backfill of [newGamesBackfill, nov16to22Backfill]) {
    if (done.includes(backfill.id)) continue;
    if (!isDemoMode() && seedEnabled()) applySeedEntries(data, backfill.entries, false);
    done.push(backfill.id);
    changed = true;
  }
  return changed;
}

export function mergeQuizboisSeed(data: LeagueData): LeagueData {
  const slugOf = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  for (const sp of quizboisSeed.players) {
    if (!data.players.some((p) => p.slug === slugOf(sp.name))) {
      data.players.push({
        id: `p_${slugOf(sp.name)}`,
        slug: slugOf(sp.name),
        name: sp.name,
        color: SEED_PALETTE[data.players.length % SEED_PALETTE.length],
        avatarInitials: sp.name.slice(0, 1).toUpperCase(),
        joinedAt: sp.joinedAt,
      });
    }
  }
  applySeedEntries(data, quizboisSeed.entries, true);
  return data;
}

/**
 * Additively merges the original `league` blob into the legacy room, by player id and submission id.
 * Never deletes or overwrites anything already in the room. Returns what was added.
 */
export async function resyncFromLegacy(room: string): Promise<{ playersAdded: number; submissionsAdded: number }> {
  if (!isLegacyRoom(room)) throw new Error("Resync only applies to the original league's room.");
  const source = await readLegacySource();
  if (!source) throw new Error(`The original league data ("${LEGACY_BLOB_KEY}") could not be found.`);
  const data = await load(room, true);
  const playerIds = new Set(data.players.map((p) => p.id));
  const subIds = new Set(data.submissions.map((s) => s.id));
  let playersAdded = 0;
  let submissionsAdded = 0;
  for (const p of source.players ?? []) {
    if (playerIds.has(p.id)) continue;
    data.players.push(JSON.parse(JSON.stringify(p)) as Player);
    playerIds.add(p.id);
    playersAdded++;
  }
  for (const sub of source.submissions ?? []) {
    if (subIds.has(sub.id) || !playerIds.has(sub.playerId)) continue;
    data.submissions.push(JSON.parse(JSON.stringify(sub)) as Submission);
    subIds.add(sub.id);
    submissionsAdded++;
  }
  if (playersAdded || submissionsAdded) await persist(room, data);
  return { playersAdded, submissionsAdded };
}

/** Read-only counts of the original league blob and the legacy room, for /api/health. */
export async function legacyCounts() {
  const source = await readLegacySource();
  const code = legacyRoomCode();
  const data = await load(code);
  return {
    legacyLeague: source ? { players: source.players.length, submissions: source.submissions.length } : null,
    legacyRoom: { code, players: data.players.length, submissions: data.submissions.length },
  };
}

export async function importQuizboisSeed(room: string): Promise<{ players: number; submissions: number }> {
  if (!isLegacyRoom(room)) throw new Error("The Quizbois import only applies to the original league.");
  const data = mergeQuizboisSeed(await load(room, true));
  await persist(room, data);
  return { players: data.players.length, submissions: data.submissions.length };
}

function buildDemoDataset(): LeagueData {
  const players: Player[] = [];
  const submissions: Submission[] = [];
  {
    players.push(...DEFAULT_PLAYERS);

    // Generate dates from 2026-10-12 to 2026-11-14 (34 days)
    const start = new Date("2026-10-12T12:00:00Z");
    const end = new Date("2026-11-14T12:00:00Z");

    let dayIdx = 0;
    for (let d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
      const dateStr = d.toISOString().slice(0, 10);
      const isToday = dateStr === "2026-11-14";

      // Core daily games played by the group
      const dailyGames: GameSlug[] = [
        "wordle",
        "maptap",
        "krillion",
        "noillirk",
        "huedle",
        "flagle",
        "catfishing",
        "poople",
        "wordishingrilliontapdle",
      ];

      for (const gameSlug of dailyGames) {
        // Determine participating players for this game on this date
        const activePlayers = DEFAULT_PLAYERS.filter((p, pIdx) => {
          if (p.joinedAt > dateStr) return false;
          if (isToday) {
            // Today (Sat 14 Nov): some games are Qualified (4-6 submitted), some Pending (1-3 submitted)
            if (gameSlug === "wordle") return true; // 6 of 6
            if (gameSlug === "maptap") return pIdx < 5; // 5 of 6
            if (gameSlug === "flagle") return pIdx < 4; // 4 of 6
            if (gameSlug === "wordishingrilliontapdle") return pIdx < 5; // 5 of 6
            if (gameSlug === "catfishing") return pIdx < 4; // 4 of 6
            if (gameSlug === "krillion") return pIdx < 2; // 2 of 6 (Pending)
            if (gameSlug === "huedle") return pIdx < 3; // 3 of 6 (Pending)
            if (gameSlug === "noillirk") return pIdx < 2; // 2 of 6 (Pending)
            if (gameSlug === "poople") return pIdx < 1; // 1 of 6 (Pending)
          }

          // Historical days: vary participation so most games qualify (4-6) and occasional ones are excluded (<4)
          const hash = (dayIdx * 17 + pIdx * 31 + gameSlug.length * 13) % 20;
          if (gameSlug === "poople" && dayIdx % 4 === 0) {
            return pIdx < 2; // Excluded (<4) on some days
          }
          if (pIdx === 5) return hash < 13; // Dan plays ~65%
          if (pIdx === 4) return hash < 15; // Jo plays ~75%
          if (pIdx === 3) return hash < 17; // Sam plays ~85%
          if (pIdx === 2) return hash < 18; // Maya plays ~90%
          return hash < 19; // Chris & Alex play ~95%
        });

        for (let i = 0; i < activePlayers.length; i++) {
          const player = activePlayers[i];
          const pIdx = DEFAULT_PLAYERS.findIndex((x) => x.id === player.id);
          const seedVal = (dayIdx * 23 + pIdx * 7 + gameSlug.charCodeAt(0) * 11) % 100;

          // Make Alex strong early in the week (8-12 Nov) and Chris overtake on 13-14 Nov
          const isChrisPeak = pIdx === 0 && dateStr >= "2026-11-12";
          const isAlexStrong = pIdx === 1 && dateStr >= "2026-11-08" && dateStr <= "2026-11-12";
          const isMayaClimb = pIdx === 2 && dateStr >= "2026-11-08";

          const perfBoost = isChrisPeak ? 2 : isAlexStrong ? 2 : isMayaClimb ? 1 : 0;
          const skillTier = Math.max(0, 5 - pIdx + perfBoost); // 0..7

          const generated = buildDeterministicSubmission(
            player.id,
            gameSlug,
            dateStr,
            dayIdx,
            pIdx,
            skillTier,
            seedVal
          );

          submissions.push(generated);
        }
      }

      dayIdx++;
    }
  }
  return { players, submissions };
}

function buildDeterministicSubmission(
  playerId: string,
  gameSlug: GameSlug,
  dateStr: string,
  dayIdx: number,
  pIdx: number,
  skillTier: number,
  seedVal: number
): Submission {
  const id = `sub_${dateStr}_${gameSlug}_${playerId}`;
  const submittedAt = `${dateStr}T${String(9 + (pIdx % 8)).padStart(2, "0")}:${String(
    (seedVal * 3) % 60
  ).padStart(2, "0")}:00.000Z`;

  switch (gameSlug) {
    case "wordle": {
      const puzzleNum = 1940 + dayIdx;
      const baseAttempts = 6 - Math.min(4, Math.floor((skillTier + (seedVal % 4)) / 2));
      const attempts = Math.max(2, Math.min(6, baseAttempts));
      const hardMode = pIdx <= 1;
      const disp = `${attempts}/6${hardMode ? "*" : ""}`;
      return {
        id,
        playerId,
        gameSlug,
        leagueDate: dateStr,
        puzzleId: `#${puzzleNum}`,
        rawText: `Wordle ${puzzleNum.toLocaleString("en-GB")} ${disp}\n\n⬜🟨⬜⬜⬜\n🟩🟩🟩🟩🟩`,
        primaryValue: attempts,
        secondaryValue: hardMode ? 1 : 0,
        tertiaryValue: 5 + attempts,
        displayResult: disp,
        failed: false,
        metadataJson: JSON.stringify({
          attempts,
          attemptStr: `${attempts}/6`,
          hardMode,
          gridRows: attempts,
          greenTiles: 5 + attempts,
          yellowTiles: 3,
        }),
        submittedAt,
        isLate: false,
        isCorrected: false,
      };
    }

    case "maptap": {
      // On 2026-11-14 match the exact design screen scores for MapTap if today
      let finalScore = 840 + skillTier * 18 + (seedVal % 35);
      if (dateStr === "2026-11-14") {
        const todayScores = [962, 934, 901, 876, 842, 820];
        finalScore = todayScores[pIdx] ?? finalScore;
      } else if (pIdx === 1 && dateStr >= "2026-11-08") {
        // Alex's strong MapTap week
        const alexWeek = [918, 895, 942, 928, 948, 922, 934];
        const offset = Math.max(0, Math.min(6, dayIdx - 27));
        finalScore = alexWeek[offset] ?? finalScore;
      } else if (pIdx === 0 && dateStr >= "2026-11-08") {
        const chrisWeek = [922, 948, 902, 960, 932, 970, 962];
        const offset = Math.max(0, Math.min(6, dayIdx - 27));
        finalScore = chrisWeek[offset] ?? finalScore;
      }
      finalScore = Math.min(996, Math.max(780, finalScore));
      const bullseyes = finalScore >= 950 ? 2 : finalScore >= 910 ? 1 : 0;
      const rounds = [
        { score: bullseyes >= 1 ? 100 : 94, badge: bullseyes >= 1 ? "🎯" : "🔥" },
        { score: Math.min(99, Math.round(finalScore / 5)), badge: "🔥" },
        { score: Math.min(99, Math.round(finalScore / 5) - 1), badge: "🔥" },
        { score: Math.min(98, Math.round(finalScore / 5) - 2), badge: "🔥" },
        { score: bullseyes >= 2 ? 100 : 93, badge: bullseyes >= 2 ? "🎯" : "🔥" },
      ];
      return {
        id,
        playerId,
        gameSlug,
        leagueDate: dateStr,
        puzzleId: dateStr,
        rawText: `www.maptap.gg ${dateStr}\n100🎯 98🔥 97🔥 96🔥 99🔥\nFinal score: ${finalScore}`,
        primaryValue: finalScore,
        secondaryValue: bullseyes,
        tertiaryValue: finalScore,
        displayResult: `${finalScore}`,
        failed: false,
        metadataJson: JSON.stringify({
          finalScore,
          rounds,
          bullseyes,
          roundAverage: Math.round(finalScore / 5),
        }),
        submittedAt,
        isLate: false,
        isCorrected: false,
      };
    }

    case "krillion": {
      const puzzleNum = 88 + dayIdx;
      const score = 260 + skillTier * 16 + (seedVal % 45);
      const fishCount = 2 + (seedVal % 4);
      const squidCount = 7 - fishCount;
      const emojiStrip = "🐟".repeat(fishCount) + "🦑".repeat(squidCount);
      return {
        id,
        playerId,
        gameSlug,
        leagueDate: dateStr,
        puzzleId: `#${puzzleNum}`,
        rawText: `Krillion #${puzzleNum} 🦐\n${score}\n\n${emojiStrip}`,
        primaryValue: score,
        secondaryValue: fishCount,
        tertiaryValue: squidCount,
        displayResult: `${score}`,
        failed: false,
        metadataJson: JSON.stringify({
          score,
          fishCount,
          squidCount,
          shrimpCount: 1,
          emojiStrip,
        }),
        submittedAt,
        isLate: false,
        isCorrected: false,
      };
    }

    case "noillirk": {
      const puzzleNum = 15 + dayIdx;
      const altitude = 4200 + skillTier * 260 + ((seedVal * 19) % 650);
      const blueTiles = 2 + (skillTier % 3);
      const yellowTiles = 3;
      const redTiles = Math.max(0, 7 - blueTiles - yellowTiles);
      const promptStrip = "🟦".repeat(blueTiles) + "🟨".repeat(yellowTiles) + "🟥".repeat(redTiles);
      return {
        id,
        playerId,
        gameSlug,
        leagueDate: dateStr,
        puzzleId: `#${puzzleNum}`,
        rawText: `Noillirk 🎈 The Daily Climb · No. ${puzzleNum} · ${altitude.toLocaleString(
          "en-GB"
        )}m\n\n${promptStrip}\n\nClimb today's prompts: https://playdaily.org/noillirk`,
        primaryValue: altitude,
        secondaryValue: blueTiles,
        tertiaryValue: yellowTiles,
        displayResult: `${altitude.toLocaleString("en-GB")}`,
        failed: false,
        metadataJson: JSON.stringify({
          altitude,
          blueTiles,
          yellowTiles,
          redTiles,
          greenTiles: 0,
          promptStrip,
        }),
        submittedAt,
        isLate: false,
        isCorrected: false,
      };
    }

    case "huedle": {
      const puzzleNum = 284 + dayIdx;
      const moves = Math.max(24, 68 - skillTier * 5 - (seedVal % 12));
      const starScore = Math.min(1000, Math.max(60, 1000 - (moves - 22) * 18));
      const timeSeconds = 65 + moves * 2;
      const mins = Math.floor(timeSeconds / 60);
      const secs = String(timeSeconds % 60).padStart(2, "0");
      return {
        id,
        playerId,
        gameSlug,
        leagueDate: dateStr,
        puzzleId: `#${puzzleNum}`,
        rawText: `🎨 Huedle #${puzzleNum}\n📅 ${dateStr}\n⭐ ${starScore} / 1000\n⏱️ ${mins}:${secs}\n🔀 ${moves} moves\n\nhttps://www.huedle.uk?ref=share`,
        primaryValue: moves,
        secondaryValue: starScore,
        tertiaryValue: timeSeconds,
        displayResult: `${moves} moves`,
        failed: false,
        metadataJson: JSON.stringify({
          moves,
          starScore,
          maxScore: 1000,
          timeSeconds,
          timeFormatted: `${mins}:${secs}`,
        }),
        submittedAt,
        isLate: false,
        isCorrected: false,
      };
    }

    case "flagle": {
      const puzzleNum = 1693 + dayIdx;
      const attempts = Math.max(1, Math.min(6, 5 - Math.floor((skillTier + (seedVal % 3)) / 2)));
      return {
        id,
        playerId,
        gameSlug,
        leagueDate: dateStr,
        puzzleId: `#${puzzleNum}`,
        rawText: `#Flagle #${puzzleNum} (${dateStr}) ${attempts}/6\n🟩🟩🟩\n🟥🟩🟩\n\nhttps://www.flagle.io`,
        primaryValue: attempts,
        secondaryValue: 6 - attempts,
        tertiaryValue: null,
        displayResult: `${attempts}/6`,
        failed: false,
        metadataJson: JSON.stringify({
          attempts,
          attemptStr: `${attempts}/6`,
          greenCount: 6 - attempts + 1,
          redCount: attempts - 1,
        }),
        submittedAt,
        isLate: false,
        isCorrected: false,
      };
    }

    case "catfishing": {
      const puzzleNum = 840 + dayIdx;
      const score = Math.min(10, Math.max(2, 4 + Math.floor((skillTier + (seedVal % 4)) / 2)));
      const questionResults = Array.from({ length: 10 }, (_, idx) =>
        (idx + dayIdx + pIdx) % 10 < score ? 1 : 0
      );
      const row1 = questionResults
        .slice(0, 5)
        .map((v) => (v ? "🐟" : "🐈"))
        .join("");
      const row2 = questionResults
        .slice(5, 10)
        .map((v) => (v ? "🐟" : "🐈"))
        .join("");
      return {
        id,
        playerId,
        gameSlug,
        leagueDate: dateStr,
        puzzleId: `#${puzzleNum}`,
        rawText: `catfishing.net\n#${puzzleNum} - ${score}/10\n${row1}\n${row2}`,
        primaryValue: score,
        secondaryValue: score,
        tertiaryValue: null,
        displayResult: `${score}/10`,
        failed: false,
        metadataJson: JSON.stringify({
          score,
          maxScore: 10,
          fishCount: score,
          catCount: 10 - score,
          questionResults,
        }),
        submittedAt,
        isLate: false,
        isCorrected: false,
      };
    }

    case "poople": {
      const puzzleNum = 423 + dayIdx;
      const par = 5;
      const guesses = Math.max(4, 9 - Math.floor((skillTier + (seedVal % 3)) / 2));
      const relativeToPar = guesses - par;
      return {
        id,
        playerId,
        gameSlug,
        leagueDate: dateStr,
        puzzleId: `#${puzzleNum}`,
        rawText: `Poople #${puzzleNum} ${guesses}/${par}\n⬜⬜⬜⬜\n🟫🟫🟫🟫\n\nhttps://poople.io/`,
        primaryValue: guesses,
        secondaryValue: -relativeToPar,
        tertiaryValue: null,
        displayResult: `${guesses}/${par}`,
        failed: false,
        metadataJson: JSON.stringify({
          guesses,
          par,
          relativeToPar,
          gridRowCount: guesses,
        }),
        submittedAt,
        isLate: false,
        isCorrected: false,
      };
    }

    case "wordishingrilliontapdle":
    default: {
      const puzzleNum = Math.max(1, dayIdx - 28);
      const attempts = Math.max(2, Math.min(6, 5 - Math.floor(skillTier / 2)));
      const points = 7800 + skillTier * 480 + ((seedVal * 37) % 950);
      const multiplier = attempts <= 2 ? 1.25 : attempts <= 3 ? 1.1 : 1.0;
      const bullseyes = points > 10200 ? 1 : 0;
      const fishTotal = 1 + (seedVal % 3);
      return {
        id,
        playerId,
        gameSlug: "wordishingrilliontapdle",
        leagueDate: dateStr,
        puzzleId: `#${puzzleNum}`,
        rawText: `WORDISHINGRILLIONTAPDLE #${puzzleNum}\n${attempts}/6 · ${points.toLocaleString(
          "en-GB"
        )} pts ×${multiplier.toFixed(
          2
        )}\n\n🟩⬛🟨🟨🟩⬛⬜⬜⬜⬜\n⚪ 🐟${fishTotal} 📍500–1k\n\n🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩\n🟣 ${
          bullseyes ? "🎯" : "🔥"
        } 📍250–500`,
        primaryValue: points,
        secondaryValue: -attempts,
        tertiaryValue: multiplier,
        displayResult: `${points.toLocaleString("en-GB")}`,
        failed: false,
        metadataJson: JSON.stringify({
          points,
          attempts,
          maxAttempts: 6,
          attemptStr: `${attempts}/6`,
          multiplier,
          bullseyes,
          fishTotal,
          distanceBands: ["500–1k", "250–500"],
        }),
        submittedAt,
        isLate: false,
        isCorrected: false,
      };
    }
  }
}

export async function getAllPlayers(room: string): Promise<Player[]> {
  return (await load(room)).players;
}

export async function getSubmissionsInRange(
  room: string,
  startDate: string,
  endDate: string
): Promise<Submission[]> {
  const { submissions } = await load(room);
  return submissions
    .filter((s) => s.leagueDate >= startDate && s.leagueDate <= endDate)
    .sort(
      (a, b) =>
        a.leagueDate.localeCompare(b.leagueDate) || a.submittedAt.localeCompare(b.submittedAt)
    );
}

export async function upsertSubmission(
  room: string,
  sub: Omit<Submission, "id" | "submittedAt"> & { id?: string; submittedAt?: string }
): Promise<Submission> {
  const data = await load(room, true);
  const existing = data.submissions.find(
    (s) =>
      s.playerId === sub.playerId && s.gameSlug === sub.gameSlug && s.leagueDate === sub.leagueDate
  );
  const saved: Submission = {
    ...sub,
    syncId: sub.syncId || computeSyncId(sub.rawText, sub.leagueDate, sub.gameSlug),
    id: existing?.id || sub.id || `sub_${sub.leagueDate}_${sub.gameSlug}_${sub.playerId}`,
    submittedAt: sub.submittedAt || new Date().toISOString(),
    isCorrected: existing ? true : sub.isCorrected,
  };
  if (existing) Object.assign(existing, saved);
  else data.submissions.push(saved);
  await persist(room, data);
  return saved;
}

export async function upsertSubmissions(
  room: string,
  subs: Array<Omit<Submission, "id" | "submittedAt">>
): Promise<Submission[]> {
  const data = await load(room, true);
  const out: Submission[] = [];
  for (const sub of subs) {
    const existing = data.submissions.find(
      (s) =>
        s.playerId === sub.playerId &&
        s.gameSlug === sub.gameSlug &&
        s.leagueDate === sub.leagueDate
    );
    const saved: Submission = {
      ...sub,
      syncId: sub.syncId || computeSyncId(sub.rawText, sub.leagueDate, sub.gameSlug),
      id: existing?.id || `sub_${sub.leagueDate}_${sub.gameSlug}_${sub.playerId}`,
      submittedAt: new Date().toISOString(),
      isCorrected: existing ? true : sub.isCorrected,
    };
    if (existing) Object.assign(existing, saved);
    else data.submissions.push(saved);
    out.push(saved);
  }
  await persist(room, data);
  return out;
}

/**
 * Saves a result unless this player already has the identical pasted result (same syncId) for that
 * game and day, in which case nothing is written ("duplicate"). A different result replaces the old.
 */
export async function upsertSubmissionIfNew(
  room: string,
  sub: Omit<Submission, "id" | "submittedAt">
): Promise<{ status: "saved" | "duplicate"; submission: Submission }> {
  const data = await load(room, true);
  const syncId = sub.syncId || computeSyncId(sub.rawText, sub.leagueDate, sub.gameSlug);
  const existing = data.submissions.find(
    (s) => s.playerId === sub.playerId && s.gameSlug === sub.gameSlug && s.leagueDate === sub.leagueDate
  );
  if (existing && syncIdOf(existing) === syncId) return { status: "duplicate", submission: existing };
  const saved: Submission = {
    ...sub,
    syncId,
    id: existing?.id || `sub_${sub.leagueDate}_${sub.gameSlug}_${sub.playerId}`,
    submittedAt: new Date().toISOString(),
    isCorrected: existing ? true : sub.isCorrected,
  };
  if (existing) Object.assign(existing, saved);
  else data.submissions.push(saved);
  await persist(room, data);
  return { status: "saved", submission: saved };
}

/** Removes the player's result with this syncId from a room. Returns whether one was found. */
export async function deleteSubmissionBySyncId(room: string, syncId: string, playerId: string): Promise<boolean> {
  const data = await load(room, true);
  const before = data.submissions.length;
  data.submissions = data.submissions.filter((s) => !(s.playerId === playerId && syncIdOf(s) === syncId));
  if (data.submissions.length === before) return false;
  await persist(room, data);
  return true;
}

const PALETTE = [
  "#E6EB5E",
  "#FF8A3D",
  "#E3CDBE",
  "#6FA8DC",
  "#8A8C45",
  "#F2A7C3",
  "#5CC8B0",
  "#B79CF5",
  "#B8794F",
];

export async function createPlayer(
  room: string,
  name: string,
  color?: string,
  joinedAt: string = getTodayDate()
): Promise<Player> {
  const data = await load(room, true);
  const cleanName = name.trim();
  const slug = cleanName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const existing = data.players.find((p) => p.slug === slug);
  if (existing) return existing;

  const player: Player = {
    id: `p_${slug}_${Date.now().toString(36)}`,
    slug,
    name: cleanName,
    color: color || PALETTE[data.players.length % PALETTE.length],
    avatarInitials: cleanName.slice(0, 1).toUpperCase(),
    joinedAt,
  };
  data.players.push(player);
  await persist(room, data);
  return player;
}

// ---------------------------------------------------------------------------------------------
// Admin operations on the players list
// ---------------------------------------------------------------------------------------------

const slugify = (name: string) =>
  name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export async function playerSubmissionCounts(room: string): Promise<Record<string, number>> {
  const { submissions } = await load(room, true);
  const counts: Record<string, number> = {};
  for (const s of submissions) counts[s.playerId] = (counts[s.playerId] || 0) + 1;
  return counts;
}

export async function updatePlayer(
  room: string,
  id: string,
  changes: { name?: string; color?: string }
): Promise<Player> {
  const data = await load(room, true);
  const player = data.players.find((p) => p.id === id);
  if (!player) throw new Error("Player not found.");
  if (changes.name !== undefined) {
    const name = changes.name.trim().slice(0, 24);
    if (!name) throw new Error("Name can't be empty.");
    const slug = slugify(name);
    if (!slug) throw new Error("Name needs at least one letter or number.");
    if (data.players.some((p) => p.id !== id && p.slug === slug)) {
      throw new Error(`There is already a player called ${name}. Use Merge to combine them.`);
    }
    player.name = name;
    player.slug = slug;
    player.avatarInitials = name.slice(0, 1).toUpperCase();
  }
  if (changes.color !== undefined) {
    if (!/^#[0-9a-fA-F]{6}$/.test(changes.color)) throw new Error("Colour must look like #E6EB5E.");
    player.color = changes.color;
  }
  await persist(room, data);
  return player;
}

export async function removePlayer(room: string, id: string): Promise<{ removedSubmissions: number }> {
  const data = await load(room, true);
  if (!data.players.some((p) => p.id === id)) throw new Error("Player not found.");
  const before = data.submissions.length;
  data.submissions = data.submissions.filter((s) => s.playerId !== id);
  data.players = data.players.filter((p) => p.id !== id);
  await persist(room, data);
  return { removedSubmissions: before - data.submissions.length };
}

/**
 * Moves all of `sourceId`'s results to `targetId` and deletes the source player. If both players
 * have a result for the same game on the same day, the target's result is kept.
 */
export async function mergePlayers(
  room: string,
  sourceId: string,
  targetId: string
): Promise<{ moved: number; dropped: number }> {
  if (sourceId === targetId) throw new Error("Pick two different players.");
  const data = await load(room, true);
  const source = data.players.find((p) => p.id === sourceId);
  const target = data.players.find((p) => p.id === targetId);
  if (!source || !target) throw new Error("Player not found.");

  const taken = new Set(
    data.submissions
      .filter((s) => s.playerId === targetId)
      .map((s) => `${s.leagueDate}|${s.gameSlug}`)
  );
  let moved = 0;
  let dropped = 0;
  const kept: Submission[] = [];
  for (const s of data.submissions) {
    if (s.playerId !== sourceId) {
      kept.push(s);
      continue;
    }
    const key = `${s.leagueDate}|${s.gameSlug}`;
    if (taken.has(key)) {
      dropped++;
      continue;
    }
    taken.add(key);
    moved++;
    kept.push({ ...s, playerId: targetId, id: `sub_${s.leagueDate}_${s.gameSlug}_${targetId}` });
  }
  data.submissions = kept;
  if (source.joinedAt < target.joinedAt) target.joinedAt = source.joinedAt;
  data.players = data.players.filter((p) => p.id !== sourceId);
  await persist(room, data);
  return { moved, dropped };
}

// ---------------------------------------------------------------------------------------------
// Managing individual results
// ---------------------------------------------------------------------------------------------

export async function findSubmission(room: string, id: string): Promise<Submission | null> {
  return (await load(room, true)).submissions.find((s) => s.id === id) ?? null;
}

export async function deleteSubmission(room: string, id: string): Promise<void> {
  const data = await load(room, true);
  const before = data.submissions.length;
  data.submissions = data.submissions.filter((s) => s.id !== id);
  if (data.submissions.length === before) throw new Error("That result no longer exists.");
  await persist(room, data);
}

/** Moves a result to another player. Refuses if they already have that game for that day. */
export async function reassignSubmission(room: string, id: string, toPlayerId: string): Promise<Submission> {
  const data = await load(room, true);
  const sub = data.submissions.find((s) => s.id === id);
  if (!sub) throw new Error("That result no longer exists.");
  const target = data.players.find((p) => p.id === toPlayerId);
  if (!target) throw new Error("Player not found.");
  if (sub.playerId === toPlayerId) throw new Error("That result already belongs to this player.");
  if (
    data.submissions.some(
      (s) => s.playerId === toPlayerId && s.gameSlug === sub.gameSlug && s.leagueDate === sub.leagueDate
    )
  ) {
    throw new Error(`${target.name} already has a result for that game on that day.`);
  }
  sub.playerId = toPlayerId;
  sub.id = `sub_${sub.leagueDate}_${sub.gameSlug}_${toPlayerId}`;
  await persist(room, data);
  return sub;
}

// ---------------------------------------------------------------------------------------------
// Bulk import (admin: pasted WhatsApp chat)
// ---------------------------------------------------------------------------------------------

export interface ChatImportEntry {
  /** An existing player id, or "new:Name" to create one. */
  player: string;
  date: string;
  /** The share text of one result; it is parsed again here, nothing from the browser is trusted. */
  text: string;
  /** When the chat message was sent (ISO); used as the result's time if it is near the result's day. */
  sentAt?: string;
}

export interface ChatImportSummary {
  added: number;
  replaced: number;
  skippedExisting: number;
  unreadable: number;
  createdPlayers: string[];
  joinDatesMoved: number;
  /** Results already there that only had the placeholder time and now have the message's time. */
  timesAdded: number;
  /** Results stored on the wrong day (e.g. day and month swapped) moved to the day the chat says. */
  moved: number;
}

const PLACEHOLDER_TIME = "T12:00:00.000Z";

/** The message time, if it is a real ISO time within a week of the result's day. */
function validSentAt(sentAt: string | undefined, date: string): string | null {
  if (!sentAt) return null;
  const t = new Date(sentAt).getTime();
  if (Number.isNaN(t)) return null;
  const day = new Date(`${date}T12:00:00Z`).getTime();
  return Math.abs(t - day) <= 7 * 86400000 ? new Date(t).toISOString() : null;
}

export async function importChatResults(
  room: string,
  entries: ChatImportEntry[],
  overwrite: boolean
): Promise<ChatImportSummary> {
  if (entries.length > 5000) throw new Error("That is too many results at once (limit 5,000). Narrow the dates.");
  const data = await load(room, true);
  const summary: ChatImportSummary = {
    added: 0,
    replaced: 0,
    skippedExisting: 0,
    unreadable: 0,
    createdPlayers: [],
    joinDatesMoved: 0,
    timesAdded: 0,
    moved: 0,
  };

  const earliest = new Map<string, string>();
  for (const e of entries) {
    if (!earliest.has(e.player) || e.date < earliest.get(e.player)!) earliest.set(e.player, e.date);
  }

  const idFor = new Map<string, string>();
  for (const ref of earliest.keys()) {
    if (ref.startsWith("new:")) {
      const name = ref.slice(4).trim().slice(0, 24);
      const slug = slugOfName(name);
      if (!slug) continue;
      let player = data.players.find((p) => p.slug === slug);
      if (!player) {
        player = {
          id: `p_${slug}_${Date.now().toString(36)}`,
          slug,
          name,
          color: SEED_PALETTE[data.players.length % SEED_PALETTE.length],
          avatarInitials: name.slice(0, 1).toUpperCase(),
          joinedAt: earliest.get(ref)!,
        };
        data.players.push(player);
        summary.createdPlayers.push(name);
      }
      idFor.set(ref, player.id);
    } else if (data.players.some((p) => p.id === ref)) {
      idFor.set(ref, ref);
    }
  }

  // How often each share text occurs per player and game in this import: only unique ones are moved.
  const textCount = new Map<string, number>();
  for (const e of entries) {
    const pid = idFor.get(e.player);
    const first = pid && e.text.length < 6000 ? parseMultiGamePaste(e.text).parsed[0] : undefined;
    if (!first) continue;
    const k = `${pid}|${first.gameSlug}|${first.rawText.trim()}`;
    textCount.set(k, (textCount.get(k) ?? 0) + 1);
  }

  for (const e of entries) {
    const playerId = idFor.get(e.player);
    const parsed = /^\d{4}-\d{2}-\d{2}$/.test(e.date) && e.text.length < 6000 ? parseMultiGamePaste(e.text).parsed : [];
    if (!playerId || parsed.length === 0) {
      summary.unreadable++;
      continue;
    }
    const player = data.players.find((p) => p.id === playerId)!;
    if (e.date < player.joinedAt) {
      player.joinedAt = e.date;
      summary.joinDatesMoved++;
    }
    const sub = makeSubmission(playerId, e.date, parsed[0]);
    const sentAt = validSentAt(e.sentAt, e.date);
    if (sentAt) sub.submittedAt = sentAt;

    // The same share already stored on another day (an earlier import read the dates the wrong way
    // round): move it to the day the chat says, or drop it if that day already has this game.
    const text = sub.rawText.trim();
    if (textCount.get(`${playerId}|${sub.gameSlug}|${text}`) === 1) {
      const elsewhere = data.submissions.filter(
        (x) => x.playerId === playerId && x.gameSlug === sub.gameSlug && x.leagueDate !== e.date && x.rawText.trim() === text
      );
      if (elsewhere.length === 1) {
        const stray = elsewhere[0];
        const taken = data.submissions.some((x) => x !== stray && x.playerId === playerId && x.gameSlug === sub.gameSlug && x.leagueDate === e.date);
        if (taken) data.submissions = data.submissions.filter((x) => x !== stray);
        else {
          stray.leagueDate = e.date;
          if (sentAt) stray.submittedAt = sentAt;
          else if (/T12:00:00\.000Z$/.test(stray.submittedAt)) stray.submittedAt = `${e.date}T12:00:00.000Z`;
          if (!data.submissions.some((x) => x.id === sub.id)) stray.id = sub.id;
          delete stray.syncId;
        }
        summary.moved++;
        if (!taken) continue;
      }
    }
    const i = data.submissions.findIndex(
      (x) => x.playerId === playerId && x.gameSlug === sub.gameSlug && x.leagueDate === e.date
    );
    if (i >= 0) {
      if (!overwrite) {
        // Re-importing the same chat fills in times on results that were imported without one.
        if (sentAt && data.submissions[i].submittedAt.endsWith(PLACEHOLDER_TIME)) {
          data.submissions[i].submittedAt = sentAt;
          summary.timesAdded++;
        } else summary.skippedExisting++;
        continue;
      }
      sub.id = data.submissions[i].id;
      sub.isCorrected = true;
      data.submissions[i] = sub;
      summary.replaced++;
    } else {
      data.submissions.push(sub);
      summary.added++;
    }
  }

  await persist(room, data);
  return summary;
}

/** "player|game|date" for every stored result, so the import preview can tell new from existing. */
export async function resultKeys(room: string): Promise<string[]> {
  const { submissions } = await load(room, true);
  return submissions.map((s) => `${s.playerId}|${s.gameSlug}|${s.leagueDate}`);
}

// ---------------------------------------------------------------------------------------------
// Rooms
// ---------------------------------------------------------------------------------------------

/** Room settings safe to send to a browser: never the PIN hash or salt. */
export function publicRoomSettings(settings: RoomSettings): Omit<RoomSettings, "adminPinHash" | "pinSalt"> {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { adminPinHash, pinSalt, ...rest } = settings;
  return rest;
}

export async function roomExists(code: string): Promise<boolean> {
  const room = normalizeRoomCode(code);
  if (isLegacyRoom(room)) return true; // created on first load
  if (!isValidRoomCodeFormat(room)) return false;
  try {
    return (await load(room)).room != null;
  } catch (e) {
    if (e instanceof RoomNotFoundError) return false;
    throw e;
  }
}

export async function getRoomSettings(code: string): Promise<RoomSettings> {
  const room = normalizeRoomCode(code);
  const data = await load(room);
  if (!data.room) {
    data.room = legacyRoomSettings();
    await persist(room, data);
  }
  return data.room;
}

export async function updateRoomSettings(
  code: string,
  patch: Partial<Pick<RoomSettings, "name" | "disabledGames">>
): Promise<RoomSettings> {
  const room = normalizeRoomCode(code);
  const data = await load(room, true);
  const current = data.room ?? legacyRoomSettings();
  data.room = {
    ...current,
    ...(patch.name !== undefined ? { name: String(patch.name).trim().slice(0, 40) || current.name } : {}),
    ...(patch.disabledGames !== undefined ? { disabledGames: patch.disabledGames } : {}),
  };
  await persist(room, data);
  return data.room;
}

/** Replaces the room admin PIN with a fresh random one and returns it (shown once). */
export async function resetRoomPin(code: string): Promise<string> {
  const room = normalizeRoomCode(code);
  const data = await load(room, true);
  const current = data.room ?? legacyRoomSettings();
  const pin = newPin();
  const pinSalt = randomBytes(8).toString("hex");
  data.room = { ...current, pinSalt, adminPinHash: hashPin(pin, pinSalt) };
  await persist(room, data);
  return pin;
}

/**
 * true/false for the room's own PIN. For a room with no PIN (the legacy room) this is always false:
 * callers fall back to the global admin password.
 */
export async function checkRoomPin(code: string, pin: string): Promise<boolean> {
  const room = normalizeRoomCode(code);
  let settings: RoomSettings;
  try {
    settings = await getRoomSettings(room);
  } catch (e) {
    if (e instanceof RoomNotFoundError) return false;
    throw e;
  }
  if (!settings.adminPinHash) return false;
  const a = Buffer.from(hashPin(String(pin ?? "").trim(), settings.pinSalt));
  const b = Buffer.from(settings.adminPinHash);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function createRoom(
  name: string,
  playerNames: string[],
  disabledSlugs: GameSlug[] = []
): Promise<{ code: string; pin: string }> {
  const pin = newPin();
  const pinSalt = randomBytes(8).toString("hex");
  const today = getTodayDate();
  const seen = new Set<string>();
  const players: Player[] = [];
  for (const raw of playerNames) {
    const cleanName = raw.trim();
    const slug = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    if (!cleanName || seen.has(slug)) continue;
    seen.add(slug);
    players.push({
      id: `p_${slug || "player"}_${Date.now().toString(36)}${players.length}`,
      slug: slug || `player-${players.length + 1}`,
      name: cleanName,
      color: PALETTE[players.length % PALETTE.length],
      avatarInitials: cleanName.slice(0, 1).toUpperCase(),
      joinedAt: today,
    });
  }
  for (let attempt = 0; attempt < 30; attempt++) {
    const code = generateRoomCode();
    if (isLegacyRoom(code)) continue;
    const data: LeagueData = {
      players,
      submissions: [],
      room: {
        code,
        name: name.trim().slice(0, 40) || "Room",
        createdAt: new Date().toISOString(),
        adminPinHash: hashPin(pin, pinSalt),
        pinSalt,
        // Off from the creation date: nothing has been played yet, so nothing is lost.
        disabledGames: [...new Set(disabledSlugs)].map((slug) => ({ slug, from: today })),
      },
    };
    if (await writePersistedIfNew(code, data)) {
      caches.set(code, { data, at: Date.now() });
      return { code, pin };
    }
  }
  throw new Error("Could not allocate a room code. Try again.");
}
