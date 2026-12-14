/**
 * Puzzleague v2 design tokens as TypeScript constants.
 * Source of truth: design/fatherdle.pen, page "4. Redesign v2" (variables `R/*`, "Spec · Game icon" SZ9EW).
 * CSS lives in tokens.css; use these only for data colours (player colours, game icons, place colours).
 */

export const R2_COLORS = {
  dark: {
    bg: "#121212",
    surface: "#1C1C1B",
    surface2: "#2A2A27",
    line: "#3A3935",
    text: "#F4F1EA",
    muted: "#948F84",
    place2: "#F6F3EA",
    place4: "#2A2A27",
  },
  light: {
    bg: "#F6F3EA",
    surface: "#FFFFFF",
    surface2: "#ECE8DC",
    line: "#DDD8CA",
    text: "#121212",
    muted: "#6F6A60",
    place2: "#D9D4C5",
    place4: "#ECE8DC",
  },
  ink: "#121212",
  paper: "#F6F3EA",
  cream: "#F6F3EA",
  lime: "#E6EB5E",
  orange: "#FF8A3D",
  hot: "#FF5A1F",
  violet: "#B79CF5",
  pink: "#F2A7C3",
  sky: "#6FA8DC",
  teal: "#5CC8B0",
  sand: "#E3CDBE",
  olive: "#8A8C45",
  place1: "#E6EB5E",
  place3: "#E3CDBE",
} as const;

/** Sizes, desktop | phone (breakpoint 768px). */
export const R2_SIZES = {
  breakpoint: 768,
  margin: { desktop: 48, phone: 20 },
  sectionGap: { desktop: 40, phone: 32 },
  fsDisplay: { desktop: 96, phone: 56 },
  fsHero: { desktop: 120, phone: 72 },
  fsH2: { desktop: 32, phone: 26 },
  fsSentence: { desktop: 24, phone: 19 },
  fsBody: { desktop: 16, phone: 15 },
  fsCaption: { desktop: 13, phone: 12 },
  fsLabel: { desktop: 12, phone: 12 },
} as const;

export const R2_MOTION = {
  easeOut: "cubic-bezier(.16,1,.3,1)",
  easeSpring: "cubic-bezier(.34,1.56,.64,1)",
  easeSheet: "cubic-bezier(.32,.72,0,1)",
  fast: 120,
  base: 200,
  slow: 320,
  data: 600,
} as const;

export const R2_FONTS = { display: "Anton", body: "Spline Sans" } as const;

export const R2_THEME_KEY = "puzzleague.theme";
export type R2Mode = "dark" | "light";

/**
 * Wrapped '26 visibility window (month-day, inclusive). Teaser (locked pill with countdown) from Dec 1,
 * decks open Dec 25 - Jan 31. `?wrapped=1` forces it visible (open).
 */
export const WRAPPED = {
  year: 2026,
  label: "WRAPPED '26",
  /** Pre-launch countdown shows from here (1 Dec), then the decks stay locked until `openFrom` (25 Dec). */
  teaserFrom: "2026-12-01",
  /** Decks become playable from here (25 Dec), live through `openUntil` (31 Jan 2027, inclusive), then nothing. */
  openFrom: "2026-12-25",
  openUntil: "2027-01-31",
} as const;

/** Fixed player colours (handover §2). Players beyond six cycle the remaining palette. */
export const R2_PLAYER_COLORS: Record<string, string> = {
  chris: R2_COLORS.lime,
  alex: R2_COLORS.orange,
  maya: R2_COLORS.sand,
  sam: R2_COLORS.sky,
  jo: R2_COLORS.olive,
  dan: R2_COLORS.violet,
};

/** Palette handed to players beyond the fixed six (admin can override). */
export const R2_EXTRA_PLAYER_COLORS = [
  R2_COLORS.pink,
  R2_COLORS.teal,
  R2_COLORS.hot,
  R2_COLORS.cream,
  R2_COLORS.lime,
  R2_COLORS.orange,
] as const;

/** Place colour tokens for the place strip (1st..4th+). Resolved through CSS variables. */
export const R2_PLACE_VARS = ["var(--r2-place-1)", "var(--r2-place-2)", "var(--r2-place-3)", "var(--r2-place-4)"] as const;

export interface R2GameIcon {
  /** Letters shown in the icon. Two-line codes use "\n". */
  code: string;
  /** Flat core colour (inner 2x2 of the mesh). */
  base: string;
  /** Edge glow colour (outer ring of the mesh). */
  edge: string;
  /** Letter colour; ink everywhere except GeoGuessr. */
  fg: string;
}

const INK = R2_COLORS.ink;

/**
 * Per-game icon colours, extracted from the mesh_gradient fills in "Spec · Game icon" (SZ9EW):
 * edge = colors[0] (outer ring), base = colors[5] (inner 2x2). Whenography is not in the spec sheet;
 * its colours are carried over from v1 (src/lib/game-icons.ts) and `custom` is a neutral grey.
 */
export const R2_GAME_ICONS: Record<string, R2GameIcon> = {
  maptap: { code: "MT", base: "#FF8A3D", edge: "#F2A7C3", fg: INK },
  wordle: { code: "WD", base: "#E6EB5E", edge: "#5CC8B0", fg: INK },
  connections: { code: "C", base: "#E6EB5E", edge: "#5CC8B0", fg: INK },
  krillion: { code: "K", base: "#F6F3EA", edge: "#F2A7C3", fg: INK },
  geoguessr: { code: "G", base: "#1E3A8A", edge: "#6FA8DC", fg: "#F4F1EA" },
  strands: { code: "S", base: "#5CC8B0", edge: "#E6EB5E", fg: INK },
  catfishing: { code: "C", base: "#5CC8B0", edge: "#E6EB5E", fg: INK },
  huedle: { code: "H", base: "#6FA8DC", edge: "#B79CF5", fg: INK },
  flagle: { code: "F", base: "#F2A7C3", edge: "#B79CF5", fg: INK },
  metrodle: { code: "MR", base: "#6FA8DC", edge: "#B79CF5", fg: INK },
  poople: { code: "P", base: "#E3A77A", edge: "#F2A7C3", fg: INK },
  flagments: { code: "FM", base: "#FF8A3D", edge: "#F2A7C3", fg: INK },
  noillirk: { code: "N", base: "#C9CC6A", edge: "#5CC8B0", fg: INK },
  flagcognito: { code: "FC", base: "#F2A7C3", edge: "#B79CF5", fg: INK },
  wordishingrilliontapdle: { code: "WD\nGT", base: "#FFD93D", edge: "#FF8A3D", fg: INK },
  whenography: { code: "WH", base: "#EEF0F3", edge: "#7D828A", fg: INK },
  chainle: { code: "CH", base: "#A9A69E", edge: "#E0B84C", fg: INK },
  geocrumble: { code: "GC", base: "#D4A537", edge: "#8B5E2B", fg: INK },
  paintswirl: { code: "PS", base: "#B79CF5", edge: "#F2A7C3", fg: INK },
  langle: { code: "LG", base: "#1F3F7A", edge: "#8EC5F2", fg: "#F6F3EA" },
  custom: { code: "?", base: "#2A2A27", edge: "#3A3935", fg: "#F4F1EA" },
};

export function gameIconOf(slug: string): R2GameIcon {
  return R2_GAME_ICONS[slug] ?? R2_GAME_ICONS.custom;
}

/**
 * Colour for a player. Uses the API colour; the one v1 default that changed in v2 (Dan: pink -> violet)
 * is mapped so default rooms match the design.
 */
export function playerColorOf(p: { slug?: string; color?: string }): string {
  if (p.slug === "dan" && p.color?.toUpperCase() === R2_COLORS.pink) return R2_COLORS.violet;
  return p.color || R2_COLORS.sand;
}
