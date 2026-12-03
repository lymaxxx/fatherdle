import { createHash } from "crypto";
import type { GameSlug, Submission } from "./types";
import type { ParsedGameSubmission } from "./parsers";

/** Whitespace-insensitive form of a pasted result, so the same share text always hashes the same. */
export function normaliseRawText(raw: string): string {
  return String(raw ?? "").replace(/\r\n/g, "\n").replace(/\s+/g, " ").trim().toLowerCase();
}

/** sha256(normalised raw text | date | game): identifies one pasted result across rooms. */
export function computeSyncId(rawText: string, date: string, gameSlug: GameSlug): string {
  return createHash("sha256").update(`${normaliseRawText(rawText)}|${date}|${gameSlug}`).digest("hex");
}

/** The stored syncId, or one computed on the fly for results saved before syncId existed. */
export function syncIdOf(sub: Pick<Submission, "syncId" | "rawText" | "leagueDate" | "gameSlug">): string {
  return sub.syncId || computeSyncId(sub.rawText, sub.leagueDate, sub.gameSlug);
}

/** Maps a parsed paste result to the shape the db stores. */
export function submissionInputFrom(
  playerId: string,
  item: ParsedGameSubmission,
  leagueDate: string,
  isLate = false
): Omit<Submission, "id" | "submittedAt"> {
  return {
    playerId,
    gameSlug: item.gameSlug,
    leagueDate,
    puzzleId: item.puzzleId,
    rawText: item.rawText,
    primaryValue: item.primaryValue,
    secondaryValue: item.secondaryValue,
    tertiaryValue: item.tertiaryValue,
    displayResult: item.displayResult,
    failed: item.failed,
    metadataJson: JSON.stringify(item.metadata),
    isLate,
    isCorrected: false,
    syncId: computeSyncId(item.rawText, leagueDate, item.gameSlug),
  };
}
