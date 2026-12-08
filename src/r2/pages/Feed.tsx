"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { PageHeader } from "@/r2/ui/PageHeader";
import { Skeleton } from "@/r2/ui/Skeleton";
import { ErrorState } from "@/r2/ui/ErrorState";
import { useLeague, invalidateLeague } from "@/r2/hooks/useLeague";
import { useRooms } from "@/components/rooms-context";
import { apiFetch } from "@/lib/client/rooms";
import { DayRail, DayStrip, feedHref } from "@/r2/blocks/feed/DayRail";
import { FeedFilters, type FeedFilter } from "@/r2/blocks/feed/Filters";
import { LeaderCard, MiniStandings, PasteNudge } from "@/r2/blocks/feed/Side";
import { LeadStrip, ResultCard } from "@/r2/blocks/feed/ResultCard";
import type { R2Feed, R2FeedItem, R2FeedResult } from "@/lib/analytics/r2/types";

/** Items to show: filters applied, then the first `limit` results (lead strips ride along). */
export function paginate(items: R2FeedItem[], filter: FeedFilter, limit: number): { shown: R2FeedItem[]; resultCount: number; remaining: number } {
  const filtering = !!(filter.game || filter.player);
  const pool = items.filter((i) => {
    if (i.kind === "lead") return !filtering;
    return (!filter.game || i.game.slug === filter.game) && (!filter.player || i.player.id === filter.player);
  });
  const total = pool.filter((i) => i.kind === "result").length;
  const shown: R2FeedItem[] = [];
  let n = 0;
  for (const it of pool) {
    if (it.kind === "result") {
      if (n >= limit) break;
      n++;
    }
    shown.push(it);
  }
  // Drop a trailing lead strip whose result is cut off
  while (shown.length && shown[shown.length - 1].kind === "lead" && n >= limit && total > limit) shown.pop();
  return { shown, resultCount: n, remaining: total - n };
}

function EmptyDay({ feed }: { feed: R2Feed }) {
  const weekday = feed.subline.split(" ")[0];
  return (
    <div data-testid="r2-feed-empty" style={{ border: "1.5px dashed var(--r2-line)", borderRadius: 20, padding: "28px 32px" }}>
      <h2 style={{ margin: 0, fontSize: 24, fontWeight: 700, lineHeight: 1.2 }}>{feed.today ? "Nothing posted yet today." : `Nothing posted on ${weekday}.`}</h2>
      <p style={{ margin: "10px 0 0", maxWidth: 480, fontSize: 16, fontWeight: 500, lineHeight: 1.4, color: "var(--r2-muted)" }}>
        {feed.today
          ? "The first result takes the lead. Paste a share text and it lands here for everyone."
          : "Nobody posted a result, so the day doesn't count towards the league."}
      </p>
    </div>
  );
}

/** Removes the same result from the player's other rooms and says how it went, room by room. */
async function deleteElsewhere(syncId: string, rooms: Array<{ code: string; roomName: string; playerId?: string | null }>): Promise<string> {
  const names = new Map(rooms.map((m) => [m.code, m.roomName]));
  try {
    const res = await apiFetch("/api/submit-multi", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "delete-sync", syncId, targets: rooms.map((m) => ({ room: m.code, playerId: m.playerId })) }),
    });
    const json = (await res.json().catch(() => ({}))) as { error?: string; results?: Array<{ room: string; roomName?: string; status: string }> };
    if (!res.ok || !json.results) return `Deleted here. Couldn't reach the other ${rooms.length === 1 ? "room" : "rooms"}${json.error ? `: ${json.error}` : "."}`;
    const nameOf = (r: { room: string; roomName?: string }) => r.roomName ?? names.get(r.room) ?? r.room;
    const done = json.results.filter((r) => r.status === "deleted").map(nameOf);
    const missed = json.results.filter((r) => r.status !== "deleted").map(nameOf);
    const list = (xs: string[]) => xs.join(", ");
    if (!missed.length) return `Deleted here and in ${list(done)}.`;
    if (!done.length) return `Deleted here. Not found in ${list(missed)}.`;
    return `Deleted here and in ${list(done)}. Not found in ${list(missed)}.`;
  } catch {
    return `Deleted here. Couldn't reach the other ${rooms.length === 1 ? "room" : "rooms"}.`;
  }
}

function FeedBody({ feed, roomCode, meId, loading }: { feed: R2Feed; roomCode: string; meId: string; loading: boolean }) {
  const rooms = useRooms();
  const [filter, setFilter] = useState<FeedFilter>({ game: null, player: null });
  const [limit, setLimit] = useState(feed.pageSize);
  const [now, setNow] = useState(() => Date.now());
  const [message, setMessage] = useState<{ text: string; tone: "error" | "info" } | null>(null);
  const date = feed.date;

  // Messages clear on their own, and as soon as the day or the filters change.
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(null), message.tone === "error" ? 8000 : 5000);
    return () => clearTimeout(t);
  }, [message]);

  useEffect(() => {
    setFilter({ game: null, player: null });
    setLimit(feed.pageSize);
    setMessage(null);
  }, [date, feed.pageSize]);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);

  const otherRooms = useMemo(() => (rooms?.memberships ?? []).filter((m) => m.code !== roomCode && m.playerId), [rooms?.memberships, roomCode]);
  const today = feed.days.find((d) => d.today)?.date ?? feed.date;
  const { shown, remaining } = paginate(feed.items, filter, limit);
  const filtering = !!(filter.game || filter.player);
  const restGames = feed.games.slice(3);

  const onDelete = async (item: R2FeedResult, everywhere: boolean) => {
    setMessage(null);
    try {
      const res = await apiFetch("/api/league", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete-result", actingPlayerId: meId, submissionId: item.id }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || `Request failed (${res.status})`);
      // Only touch the other rooms once the delete in this room really went through.
      let info = "Result deleted.";
      if (everywhere && item.syncId && otherRooms.length) {
        info = await deleteElsewhere(item.syncId, otherRooms);
      }
      setMessage({ text: info, tone: "info" });
      invalidateLeague();
    } catch (e) {
      setMessage({ text: e instanceof Error ? e.message : "Something went wrong.", tone: "error" });
    }
  };

  const filters = feed.total > 0 ? <FeedFilters feed={feed} value={filter} onChange={(f) => { setFilter(f); setLimit(feed.pageSize); }} /> : null;

  return (
    <div data-testid="r2-feed" style={{ opacity: loading ? 0.6 : 1, transition: "opacity var(--r2-t-base) var(--r2-ease-out)" }}>
      <PageHeader title="Feed" subline={feed.subline} right={filters ? <span className="max-md:hidden">{filters}</span> : undefined} />
      <div className="r2-feed-grid">
        <div style={{ display: "flex", flexDirection: "column", gap: 16, minWidth: 0 }} className="md:hidden">
          <DayStrip days={feed.days} selected={date} today={today} />
          {filters ? (
            <div className="md:hidden r2-hscroll" style={{ margin: "0 calc(var(--r2-margin) * -1)", padding: "0 var(--r2-margin)" }}>
              {filters}
            </div>
          ) : null}
        </div>
        <DayRail days={feed.days} selected={date} today={today} />
        <section aria-label="Results" style={{ gridColumn: undefined, minWidth: 0, display: "flex", flexDirection: "column", gap: 12 }} className="r2-feed-main">
          <h2 className="r2-display max-md:hidden" style={{ margin: 0, fontSize: 40, lineHeight: 1, textTransform: "uppercase", fontWeight: 400 }}>
            {feed.heading}
          </h2>
          {feed.leader && !filtering ? <LeaderCard leader={feed.leader} /> : null}
          {message ? (
            <div
              role={message.tone === "error" ? "alert" : "status"}
              style={{ border: `1.5px solid ${message.tone === "error" ? "var(--r2-hot)" : "var(--r2-line)"}`, borderRadius: 14, padding: "10px 14px", fontSize: 14, fontWeight: 600 }}
            >
              {message.text}
            </div>
          ) : null}
          {feed.total === 0 ? <EmptyDay feed={feed} /> : null}
          {feed.total > 0 && shown.length === 0 ? (
            <div style={{ border: "1.5px dashed var(--r2-line)", borderRadius: 20, padding: "24px 28px", fontWeight: 600, color: "var(--r2-muted)" }}>No results match these filters.</div>
          ) : null}
          {shown.map((it, i) =>
            it.kind === "result" ? (
              <ResultCard key={it.id} item={it} index={i} now={now} sameDay={feed.today} otherRooms={otherRooms.map((m) => m.roomName)} onDelete={onDelete} />
            ) : (
              <LeadStrip key={it.id} item={it} now={now} sameDay={feed.today} />
            )
          )}
          {restGames.length > 0 && !filtering && remaining > 0 ? (
            <div style={{ background: "var(--r2-surface)", borderRadius: 16, padding: "12px 18px", display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <span style={{ fontSize: 14, fontWeight: 700, display: "inline-flex", alignItems: "center", gap: 4 }}>
                +{restGames.length} more games <ChevronDown size={14} aria-hidden />
              </span>
              {restGames.map((g) => (
                <button key={g.slug} type="button" onClick={() => setFilter({ game: g.slug, player: null })} style={{ height: 24, padding: "0 10px", borderRadius: 99, border: 0, background: "var(--r2-surface2)", color: "var(--r2-text)", fontFamily: "var(--r2-font-body)", fontSize: 11, fontWeight: 700, cursor: "pointer" }}>
                  {g.name}
                </button>
              ))}
            </div>
          ) : null}
          {remaining > 0 ? (
            <button
              type="button"
              onClick={() => setLimit((l) => l + feed.pageSize)}
              style={{ alignSelf: "flex-start", height: 44, padding: "0 20px", borderRadius: 99, border: "1.5px solid var(--r2-line)", background: "transparent", color: "var(--r2-text)", fontFamily: "var(--r2-font-body)", fontSize: 14, fontWeight: 700, cursor: "pointer" }}
            >
              Show {Math.min(remaining, feed.pageSize)} more {Math.min(remaining, feed.pageSize) === 1 ? "result" : "results"}
            </button>
          ) : null}
        </section>
        <aside className="r2-feed-side max-md:hidden" style={{ display: "flex", flexDirection: "column", gap: 16, minWidth: 0, alignSelf: "start" }}>
          <MiniStandings title={feed.standingsTitle} rows={feed.standings} />
          <PasteNudge />
        </aside>
      </div>
    </div>
  );
}

function FeedSkeleton() {
  return (
    <div aria-busy data-testid="r2-feed-loading">
      <PageHeader title="Feed" subline={<Skeleton width={280} height={20} />} />
      <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 28, maxWidth: 640 }}>
        <Skeleton height={64} radius={20} />
        <Skeleton height={190} radius={20} />
        <Skeleton height={190} radius={20} />
      </div>
    </div>
  );
}

/** The Feed page: day rail, one column of result cards, today's mini standings and the paste nudge. */
export function FeedPage({ date }: { date?: string }) {
  const valid = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : undefined;
  const rooms = useRooms();
  const { data, error, loading, reload } = useLeague({ view: "feed", feedDate: valid });
  // Keep showing the previous day while the next one loads.
  const last = useRef<{ feed: R2Feed; me: string } | null>(null);
  const feed = data?.r2?.feed as R2Feed | undefined;
  const me = (rooms?.memberships ?? []).find((m) => m.code === rooms?.active)?.playerId ?? "";
  if (feed) last.current = { feed, me };
  if (error && !data) return <ErrorState title="Couldn't load the feed" message={error} onRetry={() => void reload()} />;
  const shownFeed = feed ?? last.current?.feed;
  if (!shownFeed) return <FeedSkeleton />;
  return <FeedBody feed={shownFeed} roomCode={rooms?.active ?? ""} meId={me} loading={loading && !feed} />;
}

export { feedHref };
