import { NextRequest, NextResponse } from "next/server";
import { getAllPlayers, getRoomSettings, getSubmissionsInRange, getTodayDate } from "@/lib/db";
import { buildShareCard, ShareCardKind } from "@/lib/analytics/cards";
import { activeGamesFor, GAMES, isGameEnabled } from "@/lib/constants";
import { GameSlug } from "@/lib/types";
import { roomErrorResponse, roomFromRequest } from "@/lib/room";

export const dynamic = "force-dynamic";

const KINDS: ShareCardKind[] = ["today", "todayGroup", "week", "month", "all", "league", "game"];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * GET /api/share-card?kind=today|todayGroup|week|month|all|league|game
 *   &player=<id or slug>  &date=YYYY-MM-DD  &game=<slug>  &period=<today|week|month|all | start..end>
 * Returns the period-gated card model (see src/lib/analytics/cards.ts).
 */
export async function GET(req: NextRequest) {
  try {
    const room = await roomFromRequest(req);
    const sp = new URL(req.url).searchParams;
    const kind = (sp.get("kind") || "today") as ShareCardKind;
    if (!KINDS.includes(kind)) {
      return NextResponse.json({ error: `Unknown kind. Use one of: ${KINDS.join(", ")}` }, { status: 400 });
    }
    const date = sp.get("date") || undefined;
    if (date && !DATE_RE.test(date)) return NextResponse.json({ error: "date must be YYYY-MM-DD" }, { status: 400 });
    const period = sp.get("period") || undefined;
    if (period && !/^(today|week|month|all|custom|\d{4}-\d{2}-\d{2}\.\.\d{4}-\d{2}-\d{2})$/.test(period)) {
      return NextResponse.json({ error: "period must be a preset or start..end" }, { status: 400 });
    }
    const game = sp.get("game") || undefined;
    if (game && !GAMES[game as GameSlug]) return NextResponse.json({ error: "Unknown game" }, { status: 400 });

    const todayDate = getTodayDate();
    const players = await getAllPlayers(room);
    const settings = await getRoomSettings(room);
    const submissions = (await getSubmissionsInRange(room, "2000-01-01", todayDate)).filter((s) =>
      isGameEnabled(settings, s.gameSlug, s.leagueDate)
    );
    const card = buildShareCard(
      { submissions, players, todayDate, scope: (d: string) => activeGamesFor(settings, d) },
      { kind, playerId: sp.get("player") || undefined, date, game: game as GameSlug | undefined, period }
    );
    return NextResponse.json(card);
  } catch (err: unknown) {
    const mapped = roomErrorResponse(err);
    if (mapped) return mapped;
    console.error("Error in GET /api/share-card:", err);
    return NextResponse.json({ error: err instanceof Error ? err.message : "Internal server error" }, { status: 500 });
  }
}
