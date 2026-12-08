import { NextRequest, NextResponse } from "next/server";
import { roomErrorResponse, roomFromRequest } from "@/lib/room";
import { hasAdminSession } from "@/lib/admin-auth";
import {
  createPlayer,
  deleteSubmission,
  findSubmission,
  getAllPlayers,
  getRoomSettings,
  getSubmissionsInRange,
  getTodayDate,
  importQuizboisSeed,
  reassignSubmission,
  upsertSubmissions,
} from "@/lib/db";
import { addDays, resolveDatePeriod } from "@/lib/analytics/dates";
import {
  calculateActivityCalendar,
  calculateAllDailyStandings,
  calculateDailyGameStanding,
  calculateLeagueStandings,
  calculatePlayerProfileAnalytics,
  calculateTimeSeries,
} from "@/lib/analytics/engine";
import { generateAutomaticInsights } from "@/lib/analytics/insights";
import { buildFeed, buildFeedDays, buildLeagues } from "@/lib/analytics/feed";
import { buildGameStats } from "@/lib/analytics/game-stats";
import { buildGroupStats } from "@/lib/analytics/group-stats";
import { createGameAnalyticsModule } from "@/lib/analytics/game-modules";
import { parseMultiGamePaste } from "@/lib/parsers";
import { activeGamesFor, GAMES, isGameEnabled } from "@/lib/constants";
import { submissionInputFrom } from "@/lib/sync";
import { buildR2 } from "@/lib/analytics/r2";
import { GameSlug, PeriodPreset } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const room = await roomFromRequest(req);
    const { searchParams } = new URL(req.url);

    const preset = (searchParams.get("preset") as PeriodPreset) || "week";
    const customStart = searchParams.get("start") || undefined;
    const customEnd = searchParams.get("end") || undefined;
    const activePlayerId = searchParams.get("playerId") || "";
    const selectedGameSlug = (searchParams.get("gameSlug") as GameSlug) || "maptap";
    const todayDate = getTodayDate();

    const players = await getAllPlayers(room);
    // Load all submissions from earliest date to todayDate for complete calculations
    const settings = await getRoomSettings(room);
    const todayGameList = activeGamesFor(settings, todayDate);
    // Scoring respects each game's disabled-from date: results from then on are dropped, earlier ones stay.
    const scope = (date: string) => activeGamesFor(settings, date);
    const allSubmissions = (await getSubmissionsInRange(room, "2000-01-01", todayDate)).filter((s) =>
      isGameEnabled(settings, s.gameSlug, s.leagueDate)
    );

    // v2 feed view: the page reads only r2.feed, the shell reads players, today and the room. Skip the (large) v1 payload.
    if (searchParams.get("v") === "2" && searchParams.get("view") === "feed") {
      return NextResponse.json({
        r2: {
          feed: buildR2({
            todayDate,
            players,
            submissions: allSubmissions,
            period: resolveDatePeriod("week", todayDate),
            scope,
            activeGames: todayGameList,
            meId: players.find((p) => p.id === searchParams.get("me"))?.id,
            view: "feed",
            feed: { date: searchParams.get("feedDate") || undefined },
            room: { name: settings.name, code: settings.code },
          }).feed,
        },
        todayDate,
        room: {
          name: settings.name,
          code: settings.code,
          disabledGames: settings.disabledGames,
          activeGames: todayGameList,
        },
        players,
      });
    }

    // v2 statistics view: only r2.stats plus what the shell reads. Skips the v1 payload and the league block.
    if (searchParams.get("v") === "2" && searchParams.get("view") === "stats") {
      const first = allSubmissions.length > 0 ? allSubmissions[0].leagueDate : todayDate;
      return NextResponse.json({
        r2: {
          stats: buildR2({
            todayDate,
            players,
            submissions: allSubmissions,
            period: resolveDatePeriod(preset, todayDate, customStart, customEnd, first),
            scope,
            activeGames: todayGameList,
            meId: players.find((p) => p.id === searchParams.get("me"))?.id,
            view: "stats",
            room: { name: settings.name, code: settings.code },
          }).stats,
        },
        todayDate,
        room: {
          name: settings.name,
          code: settings.code,
          disabledGames: settings.disabledGames,
          activeGames: todayGameList,
        },
        players,
      });
    }

    // v2 game view: the page reads only r2.game (plus the shell basics). `game` (or the v1 `gameSlug`) names the game.
    if (searchParams.get("v") === "2" && searchParams.get("view") === "game") {
      return NextResponse.json({
        r2: {
          game: buildR2({
            todayDate,
            players,
            submissions: allSubmissions,
            period: resolveDatePeriod("month", todayDate),
            scope,
            activeGames: todayGameList,
            meId: players.find((p) => p.id === searchParams.get("me"))?.id,
            view: "game",
            gameSlug: (searchParams.get("game") || searchParams.get("gameSlug") || "") as GameSlug,
            room: { name: settings.name, code: settings.code },
          }).game,
        },
        todayDate,
        room: {
          name: settings.name,
          code: settings.code,
          disabledGames: settings.disabledGames,
          activeGames: todayGameList,
        },
        players,
      });
    }

    // v2 player view: the page reads only r2.player (plus the shell basics). `player` (or the v1 `playerId`) names the player.
    if (searchParams.get("v") === "2" && searchParams.get("view") === "player") {
      return NextResponse.json({
        r2: {
          player: buildR2({
            todayDate,
            players,
            submissions: allSubmissions,
            period: resolveDatePeriod("month", todayDate),
            scope,
            activeGames: todayGameList,
            meId: players.find((p) => p.id === searchParams.get("me"))?.id,
            view: "player",
            playerId: searchParams.get("player") || activePlayerId,
            room: { name: settings.name, code: settings.code },
          }).player,
        },
        todayDate,
        room: {
          name: settings.name,
          code: settings.code,
          disabledGames: settings.disabledGames,
          activeGames: todayGameList,
        },
        players,
      });
    }

    const earliestDate =
      allSubmissions.length > 0 ? allSubmissions[0].leagueDate : todayDate;

    const period = resolveDatePeriod(
      preset,
      todayDate,
      customStart,
      customEnd,
      earliestDate
    );

    // 1. Today's games & standings
    const todayPeriod = resolveDatePeriod("today", todayDate);
    const todayStandings = calculateLeagueStandings(
      todayPeriod,
      allSubmissions,
      players,
      todayDate,
      scope
    );
    const todayGames = calculateAllDailyStandings(
      todayDate,
      todayDate,
      allSubmissions,
      players,
      todayDate,
      todayGameList
    );

    // 2. Period standings & time series
    const standings = calculateLeagueStandings(
      period,
      allSubmissions,
      players,
      todayDate,
      scope
    );
    const timeSeries = calculateTimeSeries(
      period,
      allSubmissions,
      players,
      todayDate,
      scope
    );
    const insights = generateAutomaticInsights(
      period,
      allSubmissions,
      players,
      todayDate,
      5,
      scope
    );

    // 3. Activity calendar (always show 35 days ending on todayDate so the 7x5 / 12-col grid is rich)
    const calendarStart = addDays(todayDate, -34);
    const activityCalendar = calculateActivityCalendar(
      calendarStart,
      todayDate,
      allSubmissions,
      players,
      todayDate,
      scope
    );

    // 4. Active player profile analytics
    const targetPlayer = players.find((p) => p.id === activePlayerId || p.slug === activePlayerId) ||
      players[0] || {
        id: "none",
        slug: "none",
        name: "Player",
        color: "#948F84",
        avatarInitials: "?",
        joinedAt: todayDate,
      };

    const playerProfile = calculatePlayerProfileAnalytics(
      targetPlayer.id,
      period,
      allSubmissions,
      players,
      todayDate,
      scope
    );

    // Player's own daily activity for the 35-day calendar
    const playerDailySubCounts: Record<string, number> = {};
    for (const s of allSubmissions) {
      if (s.playerId === targetPlayer.id) {
        playerDailySubCounts[s.leagueDate] =
          (playerDailySubCounts[s.leagueDate] || 0) + 1;
      }
    }

    // 5. Game analytics for selected game
    const validGameSlug = GAMES[selectedGameSlug] ? selectedGameSlug : "maptap";
    const gameModule = createGameAnalyticsModule(validGameSlug);
    const gameVisualisation = gameModule.buildVisualisationData(
      period.startDate,
      period.endDate,
      allSubmissions,
      players
    );
    // The game page can show any past day's leaderboard (default: today).
    const requestedGameDate = searchParams.get("gameDate") || "";
    const gameDate =
      /^\d{4}-\d{2}-\d{2}$/.test(requestedGameDate) && requestedGameDate <= todayDate
        ? requestedGameDate
        : todayDate;
    // A day with no results still needs a (empty) standing, otherwise the page has nothing to show
    const selectedGameToday =
      (gameDate === todayDate
        ? todayGames.find((g) => g.gameSlug === validGameSlug)
        : undefined) ||
      calculateDailyGameStanding(
        validGameSlug,
        gameDate,
        allSubmissions.filter((s) => s.gameSlug === validGameSlug && s.leagueDate === gameDate),
        players,
        todayDate,
        allSubmissions.filter((s) => s.leagueDate === gameDate)
      );
    const gameEnabledOnDate = isGameEnabled(settings, validGameSlug, gameDate);

    const feedLimit = Math.min(200, Math.max(10, Number(searchParams.get("feedLimit")) || 20));
    const feedDate = searchParams.get("feedDate") || "";
    const feedByDate = /^\d{4}-\d{2}-\d{2}$/.test(feedDate);
    const feed = {
      ...buildFeed(
        todayDate,
        allSubmissions,
        players,
        feedByDate ? 500 : feedLimit,
        feedByDate ? feedDate : undefined,
        scope
      ),
      days: buildFeedDays(todayDate, allSubmissions, players, scope),
    };
    const leagues = buildLeagues(todayDate, allSubmissions, players, scope);

    // v2 (Puzzleague redesign): extra blocks under `r2`. v1 responses carry no such key.
    const r2 =
      searchParams.get("v") === "2"
        ? {
            r2: buildR2({
              todayDate,
              players,
              submissions: allSubmissions,
              period,
              scope,
              activeGames: todayGameList,
              playerId: targetPlayer.id,
              meId: players.find((p) => p.id === searchParams.get("me"))?.id,
              week: searchParams.get("week") || undefined,
              view: searchParams.get("view") || undefined,
              todayStandings,
              todayGames,
              room: { name: settings.name, code: settings.code },
              leagues,
              gameSlug: validGameSlug,
            }),
          }
        : {};

    return NextResponse.json({
      ...r2,
      todayDate,
      room: {
        name: settings.name,
        code: settings.code,
        disabledGames: settings.disabledGames,
        activeGames: todayGameList,
      },
      leagues,
      feed,
      groupStats: buildGroupStats(period.startDate, period.endDate, allSubmissions, players, leagues, period.preset === "all" ? "All time" : period.label, todayDate, scope),
      period,
      players,
      games: Object.values(GAMES).filter((g) => g.slug !== "custom" && todayGameList.includes(g.slug)),
      today: {
        standings: todayStandings,
        games: todayGames,
      },
      stats: {
        standings,
        timeSeries,
        insights,
        activityCalendar,
      },
      playerPage: {
        player: targetPlayer,
        standingRow: standings.find((r) => r.player.id === targetPlayer.id) || null,
        strengths: playerProfile.strengths,
        extra: (() => {
          // Streak: consecutive calendar days with a result, ending today (or yesterday if today is still open)
          const mine = new Set(allSubmissions.filter((x) => x.playerId === targetPlayer.id).map((x) => x.leagueDate));
          let day = mine.has(todayDate) ? todayDate : addDays(todayDate, -1);
          let streak = 0;
          while (mine.has(day)) {
            streak++;
            day = addDays(day, -1);
          }
          // Submission rate: results posted over games anyone played on the days in the period
          const inPeriod = allSubmissions.filter((x) => x.leagueDate >= period.startDate && x.leagueDate <= period.endDate);
          const gamesByDay = new Map<string, Set<string>>();
          for (const x of inPeriod) {
            const g = gamesByDay.get(x.leagueDate) ?? new Set<string>();
            g.add(x.gameSlug);
            gamesByDay.set(x.leagueDate, g);
          }
          let possible = 0;
          for (const g of gamesByDay.values()) possible += g.size;
          const posted = inPeriod.filter((x) => x.playerId === targetPlayer.id).length;
          const joined = new Date(`${targetPlayer.joinedAt}T12:00:00Z`).getTime();
          const weeksIn = Number.isNaN(joined)
            ? 0
            : Math.max(1, Math.ceil((new Date(`${todayDate}T12:00:00Z`).getTime() - joined) / (7 * 86400000)));
          return { streak, submittedRate: possible ? posted / possible : null, weeksIn };
        })(),
        gameStats: Object.fromEntries(
          todayGameList.map((slug) => [
            slug,
            buildGameStats(
              slug,
              allSubmissions.filter(
                (s) =>
                  s.playerId === targetPlayer.id &&
                  s.gameSlug === slug &&
                  s.leagueDate >= period.startDate &&
                  s.leagueDate <= period.endDate
              )
            ),
          ])
        ),
        records: playerProfile.records,
        dailySubCounts: playerDailySubCounts,
      },
      gamePage: {
        game: GAMES[validGameSlug],
        gameEnabled: gameEnabledOnDate,
        todayStanding: selectedGameToday,
        visualisation: gameVisualisation,
        columns: gameModule.getLeaderboardColumns(),
        stats: buildGameStats(
          validGameSlug,
          allSubmissions.filter(
            (s) => s.gameSlug === validGameSlug && s.leagueDate >= period.startDate && s.leagueDate <= period.endDate
          ),
          players
        ),
      },
    });
  } catch (err: unknown) {
    const mapped = roomErrorResponse(err);
    if (mapped) return mapped;
    console.error("Error in GET /api/league:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const room = await roomFromRequest(req);
    const body = await req.json();

    const isAdmin = hasAdminSession(req.cookies, room);

    if (body.action === "join") {
      // Only the admin can add players; the very first player can bootstrap an empty league.
      if (!isAdmin && (await getAllPlayers(room)).length > 0) {
        return NextResponse.json(
          { error: "Only the admin can add players. Choose your name from the list." },
          { status: 403 }
        );
      }
      const name = String(body.name || "").trim();
      if (!name) {
        return NextResponse.json({ error: "Name is required." }, { status: 400 });
      }
      const player = await createPlayer(room, name, body.color, body.joinedAt || getTodayDate());
      return NextResponse.json({ player });
    }

    if (body.action === "delete-result" || body.action === "reassign-result") {
      const sub = await findSubmission(room, String(body.submissionId || ""));
      if (!sub) return NextResponse.json({ error: "That result no longer exists." }, { status: 404 });
      // No logins here: the browser says who it is. Players can manage their own results, the admin anyone's.
      if (!isAdmin && String(body.actingPlayerId || "") !== sub.playerId) {
        return NextResponse.json(
          { error: "You can only change your own results." },
          { status: 403 }
        );
      }
      if (body.action === "delete-result") {
        await deleteSubmission(room, sub.id);
        return NextResponse.json({ ok: true });
      }
      const moved = await reassignSubmission(room, sub.id, String(body.toPlayerId || ""));
      return NextResponse.json({ ok: true, submission: moved });
    }

    if (body.action === "import-quizbois") {
      if (!isAdmin) return NextResponse.json({ error: "Admin login required." }, { status: 401 });
      return NextResponse.json(await importQuizboisSeed(room));
    }

    if (body.action === "paste") {
      const playerId = String(body.playerId || "");
      if (!playerId) {
        return NextResponse.json({ error: "Choose who is submitting." }, { status: 400 });
      }
      if (!(await getAllPlayers(room)).some((p) => p.id === playerId)) {
        return NextResponse.json({ error: "That player doesn't belong to this room." }, { status: 400 });
      }
      const rawPaste = String(body.rawPaste || "");
      const targetDate = String(body.leagueDate || getTodayDate());
      const isLate = Boolean(body.isLate);

      const { parsed, unrecognisedBlocks } = parseMultiGamePaste(rawPaste);
      if (parsed.length === 0) {
        return NextResponse.json(
          {
            error:
              "Could not recognise any supported game results. Paste share text from Wordle, MapTap, Krillion, Noillirk, Huedle, Flagle, Catfishing, Poople, Wordishingrilliontapdle, Metrodle, Connections, Strands, GeoGuessr, Flagcognito, Flagments, or Whenography.",
            unrecognisedBlocks,
          },
          { status: 400 }
        );
      }

      const settings = await getRoomSettings(room);
      const dateFor = (item: (typeof parsed)[number]) => targetDate || item.extractedDate || getTodayDate();
      const allowed = parsed.filter((item) => isGameEnabled(settings, item.gameSlug, dateFor(item)));
      const skippedGames = parsed.filter((item) => !allowed.includes(item)).map((item) => item.gameName);
      if (allowed.length === 0) {
        return NextResponse.json(
          { error: `This room doesn't track ${skippedGames[0]}`, skippedGames },
          { status: 400 }
        );
      }

      const saved = await upsertSubmissions(
        room,
        allowed.map((item) => submissionInputFrom(playerId, item, dateFor(item), isLate))
      );

      return NextResponse.json({
        savedCount: saved.length,
        saved,
        unrecognisedBlocks,
        ...(skippedGames.length ? { skippedGames } : {}),
      });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (err: unknown) {
    const mapped = roomErrorResponse(err);
    if (mapped) return mapped;
    console.error("Error in POST /api/league:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    );
  }
}
