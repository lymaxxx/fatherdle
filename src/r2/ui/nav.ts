/** Primary navigation for /test. Used by Header (desktop) and Dock (phone). */
export interface NavTarget {
  id: "league" | "feed" | "stats" | "games" | "players";
  label: string;
  /** Short label for the phone dock. */
  short: string;
  href: string;
}

export function navTargets(opts: { firstGame: string; meId: string }): NavTarget[] {
  return [
    { id: "league", label: "League", short: "League", href: "/test" },
    { id: "feed", label: "Feed", short: "Feed", href: "/test/feed" },
    { id: "stats", label: "Statistics", short: "Stats", href: "/test/stats" },
    { id: "games", label: "Games", short: "Games", href: `/test/games/${opts.firstGame}` },
    { id: "players", label: "Players", short: "Players", href: `/test/players/${opts.meId || "me"}` },
  ];
}

/** Which tab a pathname belongs to (null on /test/wrapped, /test/admin ...). */
export function activeNav(pathname: string): NavTarget["id"] | null {
  const p = pathname.replace(/\/+$/, "");
  if (p === "/test" || p.startsWith("/test/league")) return "league";
  if (p.startsWith("/test/feed")) return "feed";
  if (p.startsWith("/test/stats")) return "stats";
  if (p.startsWith("/test/games")) return "games";
  if (p.startsWith("/test/players")) return "players";
  return null;
}

/** Phone dock order: League · Feed · Games · Stats · Players (the desktop header keeps Statistics before Games). */
export function dockTargets(opts: { firstGame: string; meId: string }): NavTarget[] {
  const all = navTargets(opts);
  return (["league", "feed", "games", "stats", "players"] as const).map((id) => all.find((t) => t.id === id)!);
}
