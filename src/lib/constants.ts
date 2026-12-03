import { GameConfig, GameSlug, Player, RoomSettings } from "./types";

export const APP_NAME = "Fatherdle";
export const APP_WORDMARK = "FATHERDLE";
export const TIMEZONE = "Europe/London";
// A game counts towards the league once this many players have submitted it that day.
// The demo league was built around 4; a real group of ~6 casual players works better with 3.
export const DEFAULT_MIN_SUBMISSIONS =
  process.env.FATHERDLE_DEMO === "1" || process.env.FATHERDLE_DEMO === "true" ? 4 : 3;

export const TOKENS = {
  bg: "#121212",
  surface: "#1C1C1B",
  surface2: "#2A2A27",
  line: "#3A3935",
  text: "#F4F1EA",
  muted: "#948F84",
  cream: "#EFECE3",
  lime: "#E6EB5E",
  orange: "#FF8A3D",
  olive: "#8A8C45",
  sand: "#E3CDBE",
  sky: "#6FA8DC",
  pink: "#F2A7C3",
  teal: "#5CC8B0",
  brown: "#B8794F",
  violet: "#B79CF5",
} as const;

export const DEFAULT_PLAYERS: Player[] = [
  {
    id: "p_chris",
    slug: "chris",
    name: "Chris",
    color: TOKENS.lime,
    avatarInitials: "C",
    joinedAt: "2026-10-01",
  },
  {
    id: "p_alex",
    slug: "alex",
    name: "Alex",
    color: TOKENS.orange,
    avatarInitials: "A",
    joinedAt: "2026-10-03",
  },
  {
    id: "p_maya",
    slug: "maya",
    name: "Maya",
    color: TOKENS.sand,
    avatarInitials: "M",
    joinedAt: "2026-10-02",
  },
  {
    id: "p_sam",
    slug: "sam",
    name: "Sam",
    color: TOKENS.sky,
    avatarInitials: "S",
    joinedAt: "2026-10-05",
  },
  {
    id: "p_jo",
    slug: "jo",
    name: "Jo",
    color: TOKENS.olive,
    avatarInitials: "J",
    joinedAt: "2026-10-07",
  },
  {
    id: "p_dan",
    slug: "dan",
    name: "Dan",
    color: TOKENS.pink,
    avatarInitials: "D",
    joinedAt: "2026-10-10",
  },
];

export const GAMES: Record<GameSlug, GameConfig> = {
  wordle: {
    slug: "wordle",
    name: "Wordle",
    shortName: "Wordle",
    color: TOKENS.lime,
    textColor: "#121212",
    url: "https://www.nytimes.com/games/wordle/index.html",
    description: "Daily 5-letter word puzzle. Fewer attempts is better.",
    rankingDirection: "lower",
    unit: "attempts",
    minSubmissions: DEFAULT_MIN_SUBMISSIONS,
    axisStart: 1,
  },
  maptap: {
    slug: "maptap",
    name: "MapTap",
    shortName: "MapTap",
    color: TOKENS.orange,
    textColor: "#121212",
    url: "https://www.maptap.gg",
    description: "Daily map game across 5 rounds. Higher score is better.",
    rankingDirection: "higher",
    unit: "pts",
    minSubmissions: DEFAULT_MIN_SUBMISSIONS,
    axisStart: 850,
  },
  krillion: {
    slug: "krillion",
    name: "Krillion",
    shortName: "Krillion",
    color: TOKENS.sand,
    textColor: "#121212",
    url: "https://krillion.io",
    description: "Daily marine counting challenge. Higher score is better.",
    rankingDirection: "higher",
    unit: "pts",
    minSubmissions: DEFAULT_MIN_SUBMISSIONS,
    axisStart: 200,
  },
  noillirk: {
    slug: "noillirk",
    name: "Noillirk",
    shortName: "Noillirk",
    color: TOKENS.olive,
    textColor: "#121212",
    url: "https://playdaily.org/noillirk",
    description: "The Daily Climb across 7 prompts. Higher altitude is better.",
    rankingDirection: "higher",
    unit: "m",
    minSubmissions: DEFAULT_MIN_SUBMISSIONS,
    axisStart: 3000,
  },
  huedle: {
    slug: "huedle",
    name: "Huedle",
    shortName: "Huedle",
    color: TOKENS.sky,
    textColor: "#121212",
    url: "https://www.huedle.uk",
    description: "Daily colour gradient sorting puzzle. Fewer moves is better.",
    rankingDirection: "lower",
    unit: "moves",
    minSubmissions: DEFAULT_MIN_SUBMISSIONS,
    axisStart: 20,
  },
  flagle: {
    slug: "flagle",
    name: "Flagle",
    shortName: "Flagle",
    color: TOKENS.pink,
    textColor: "#121212",
    url: "https://www.flagle.io",
    description: "Guess the country flag in up to 6 tile reveals. Fewer attempts is better.",
    rankingDirection: "lower",
    unit: "attempts",
    minSubmissions: DEFAULT_MIN_SUBMISSIONS,
    axisStart: 1,
  },
  catfishing: {
    slug: "catfishing",
    name: "Catfishing",
    shortName: "Catfishing",
    color: TOKENS.teal,
    textColor: "#121212",
    url: "https://catfishing.net",
    description: "Identify 10 Wikipedia articles from their categories. Higher score is better.",
    rankingDirection: "higher",
    unit: "/10",
    minSubmissions: DEFAULT_MIN_SUBMISSIONS,
    axisStart: 0,
  },
  poople: {
    slug: "poople",
    name: "Poople",
    shortName: "Poople",
    color: TOKENS.brown,
    textColor: "#121212",
    url: "https://poople.io",
    description: "Daily connection puzzle scored against par. Fewer guesses is better.",
    rankingDirection: "lower",
    unit: "guesses",
    minSubmissions: DEFAULT_MIN_SUBMISSIONS,
    axisStart: 3,
  },
  wordishingrilliontapdle: {
    slug: "wordishingrilliontapdle",
    name: "Wordishingrilliontapdle",
    shortName: "Wordish",
    color: TOKENS.violet,
    textColor: "#121212",
    url: "https://wordishingrilliontapdle.netlify.app",
    description: "Combined 10-letter word, fish & map mashup. More points is better.",
    rankingDirection: "higher",
    unit: "pts",
    minSubmissions: DEFAULT_MIN_SUBMISSIONS,
    axisStart: 5000,
  },
  metrodle: {
    slug: "metrodle",
    name: "Metrodle",
    shortName: "Metrodle",
    color: "#E5736A",
    textColor: "#121212",
    url: "https://metrodle.com",
    description: "Guess the metro station in up to 6 tries. Fewer attempts is better.",
    rankingDirection: "lower",
    unit: "attempts",
    minSubmissions: DEFAULT_MIN_SUBMISSIONS,
    axisStart: 1,
  },
  connections: {
    slug: "connections",
    name: "Connections",
    shortName: "Connections",
    color: "#F2C14E",
    textColor: "#121212",
    url: "https://www.nytimes.com/games/connections",
    description: "Group sixteen words into four sets. Fewer mistakes is better.",
    rankingDirection: "lower",
    unit: "mistakes",
    minSubmissions: DEFAULT_MIN_SUBMISSIONS,
    axisStart: 0,
  },
  strands: {
    slug: "strands",
    name: "Strands",
    shortName: "Strands",
    color: "#8EA2F0",
    textColor: "#121212",
    url: "https://www.nytimes.com/games/strands",
    description: "Find the hidden words and the spangram. Fewer hints is better.",
    rankingDirection: "lower",
    unit: "hints",
    minSubmissions: DEFAULT_MIN_SUBMISSIONS,
    axisStart: 0,
  },
  geoguessr: {
    slug: "geoguessr",
    name: "GeoGuessr",
    shortName: "GeoGuessr",
    color: "#8BD36B",
    textColor: "#121212",
    url: "https://www.geoguessr.com/daily-challenges",
    description: "The daily challenge: five rounds, up to 5,000 points each. Higher total is better.",
    rankingDirection: "higher",
    unit: "pts",
    minSubmissions: DEFAULT_MIN_SUBMISSIONS,
    axisStart: 10000,
  },
  flagcognito: {
    slug: "flagcognito",
    name: "Flagcognito",
    shortName: "Flagcognito",
    color: "#6FD3E8",
    textColor: "#121212",
    url: "https://guessdash.com/flagcognito",
    description: "Identify three flags with as few taps as possible. Higher score is better.",
    rankingDirection: "higher",
    unit: "pts",
    minSubmissions: DEFAULT_MIN_SUBMISSIONS,
    axisStart: 0,
  },
  flagments: {
    slug: "flagments",
    name: "Flagments",
    shortName: "Flagments",
    color: "#E58BD0",
    textColor: "#121212",
    url: "https://guessdash.com/flagments",
    description: "Name the flag from its pieces. Fewer peeks and misses means more points.",
    rankingDirection: "higher",
    unit: "pts",
    minSubmissions: DEFAULT_MIN_SUBMISSIONS,
    axisStart: 0,
  },
  whenography: {
    slug: "whenography",
    name: "Whenography",
    shortName: "Whenography",
    color: "#C9CCD1",
    textColor: "#121212",
    url: "https://guessdash.com/whenography",
    description: "Guess the year of five photos. Fewer years off means more points, out of 5,000.",
    rankingDirection: "higher",
    unit: "pts",
    minSubmissions: DEFAULT_MIN_SUBMISSIONS,
    axisStart: 0,
  },
  custom: {
    slug: "custom",
    name: "Custom Game",
    shortName: "Custom",
    color: "#A3A096",
    textColor: "#121212",
    url: "https://fatherdle.local",
    description: "Custom friend-group daily challenge.",
    rankingDirection: "higher",
    unit: "pts",
    minSubmissions: DEFAULT_MIN_SUBMISSIONS,
    axisStart: 0,
  },
};

export const ACTIVE_GAME_SLUGS: GameSlug[] = [
  "wordle",
  "maptap",
  "krillion",
  "noillirk",
  "huedle",
  "flagle",
  "catfishing",
  "poople",
  "wordishingrilliontapdle",
  "metrodle",
  "connections",
  "strands",
  "geoguessr",
  "flagcognito",
  "flagments",
  "whenography",
];

/** Games a room tracks on `date` (default today): the catalogue minus games disabled on or before that date. */
export function activeGamesFor(settings: RoomSettings | undefined | null, date?: string): GameSlug[] {
  const disabled = settings?.disabledGames;
  if (!disabled || disabled.length === 0) return ACTIVE_GAME_SLUGS;
  const d = date ?? todayIso();
  return ACTIVE_GAME_SLUGS.filter((slug) => !disabled.some((x) => x.slug === slug && x.from <= d));
}

export function isGameEnabled(settings: RoomSettings | undefined | null, slug: GameSlug, date?: string): boolean {
  const disabled = settings?.disabledGames;
  if (!disabled || disabled.length === 0) return true;
  const d = date ?? todayIso();
  return !disabled.some((x) => x.slug === slug && x.from <= d);
}

function todayIso(): string {
  const forced = process.env.FATHERDLE_TODAY;
  if (forced && /^\d{4}-\d{2}-\d{2}$/.test(forced)) return forced;
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(new Date());
}

/** Safe lookup: an unknown slug (e.g. a game added after this page loaded) never crashes the UI. */
export function gameOf(slug: string): GameConfig {
  return (
    (GAMES as Record<string, GameConfig>)[slug] ?? {
      ...GAMES.custom,
      slug: slug as GameSlug,
      name: slug ? slug[0].toUpperCase() + slug.slice(1) : "Game",
      shortName: slug,
    }
  );
}
