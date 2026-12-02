/** Share-card design tokens (handover §2). */
export const THEME = {
  bg: "#121212",
  surface: "#1C1C1B",
  surface2: "#2A2A27",
  line: "#3A3935",
  text: "#F4F1EA",
  muted: "#948F84",
  lime: "#E6EB5E",
  cream: "#F6F3EA",
  sand: "#E3CDBE",
  orange: "#FF8A3D",
  hot: "#FF5A1F",
  violet: "#B79CF5",
  pink: "#F2A7C3",
  sky: "#6FA8DC",
  teal: "#5CC8B0",
  olive: "#8A8C45",
} as const;

export type CardKind = "today" | "week" | "month" | "league" | "game";

/** Card background per kind. */
export const CARD_BG: Record<CardKind, string> = {
  today: THEME.lime,
  week: THEME.bg,
  month: THEME.violet,
  league: THEME.hot,
  game: THEME.sky,
};

/** Ink colour for a given card background: black on colour, off-white on black. */
export const inkOn = (bg: string): string => (bg.toUpperCase() === THEME.bg.toUpperCase() ? THEME.text : THEME.bg);

export const CARD_INK: Record<CardKind, string> = {
  today: inkOn(CARD_BG.today),
  week: inkOn(CARD_BG.week),
  month: inkOn(CARD_BG.month),
  league: inkOn(CARD_BG.league),
  game: inkOn(CARD_BG.game),
};

/** Place colours are global: 1st lime, 2nd cream, 3rd sand, 4th+ surface2. */
export function placeFill(place: number): string {
  return place === 1 ? THEME.lime : place === 2 ? THEME.cream : place === 3 ? THEME.sand : THEME.surface2;
}
export const PLACE_FILL: Record<number, string> = { 1: THEME.lime, 2: THEME.cream, 3: THEME.sand, 4: THEME.surface2 };
