import type { GameSlug } from "@/lib/types";

/** Panel colours of the feed cards (design: Wordle lime, MapTap orange, GeoGuessr periwinkle, Connections pink). */
const PANEL: Partial<Record<GameSlug, string>> = {
  wordle: "#E6EB5E",
  maptap: "#FF8A3D",
  geoguessr: "#6F8FE0",
  connections: "#F2A7C3",
  strands: "#5CC8B0",
  catfishing: "#5CC8B0",
  krillion: "#E3CDBE",
  noillirk: "#8A8C45",
  huedle: "#6FA8DC",
  flagle: "#F2A7C3",
  metrodle: "#6FA8DC",
  poople: "#E3A77A",
  flagments: "#FF8A3D",
  flagcognito: "#B79CF5",
  wordishingrilliontapdle: "#FFD93D",
  whenography: "#EEF0F3",
  chainle: "#C9C3B4",
  geocrumble: "#D4A537",
  paintswirl: "#B79CF5",
  langle: "#8EC5F2",
};

export function panelColorOf(slug: string): string {
  return PANEL[slug as GameSlug] ?? "#E3CDBE";
}
