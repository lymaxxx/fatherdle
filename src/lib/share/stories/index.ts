import type { Op } from "../render";
import type { GroupId, GroupWrapped, PersonalStoryId, PersonalWrapped, WrappedModel } from "@/lib/analytics/wrapped";
import { chrome, footer, themeOf, SW, SH, type StoryDef, type StoryEnv } from "./kit";
import { p01, p02, p03, p04a, p04b, p05, p06, p07, p08, p09 } from "./personal-a";
import { p10, p11, p12, p13, p14, p15, p16, p17, p18 } from "./personal-b";
import { g01, g02, g03, g04, g05, g06, g07, g08, g09 } from "./group";

export { SW as STORY_W, SH as STORY_H };
export type { StoryEnv } from "./kit";

export type StoryId = PersonalStoryId | GroupId;
export type DeckKind = "you" | "group";

/** One playable story: which def, its data and the resolved background. */
export interface DeckStory {
  id: StoryId;
  bg: string;
  /** Render with this env + the story data. */
  ops: (env: StoryEnv) => Op[];
  /** Tap target (p18 "see the group's"). */
  hit?: { x: number; y: number; w: number; h: number; action: "group" };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const DEFS: Record<StoryId, StoryDef<any>> = {
  p01, p02, p03, p04a, p04b, p05, p06, p07, p08, p09, p10, p11, p12, p13, p14, p15, p16, p17, p18,
  g01, g02, g03, g04, g05, g06, g07, g08, g09,
};

/** The data a story id reads out of the model. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function dataOf(id: StoryId, personal: PersonalWrapped, group: GroupWrapped): any {
  if (id === "p04a" || id === "p04b") return personal.p04;
  if (id.startsWith("p")) return personal[id as "p01"];
  return group[id as "g01"];
}

/**
 * Picks a background per story: the story's own colour, or the first alternative that differs from the
 * previous story's, so neighbouring stories never share a colour.
 */
export function assignThemes(ids: StoryId[]): string[] {
  const out: string[] = [];
  for (const id of ids) {
    const def = DEFS[id];
    const prev = out[out.length - 1]?.toLowerCase();
    const options = [def.bg, ...def.alts];
    out.push(options.find((c) => c.toLowerCase() !== prev) ?? def.bg);
  }
  return out;
}

export function buildDeck(ids: StoryId[], personal: PersonalWrapped, group: GroupWrapped): DeckStory[] {
  const bgs = assignThemes(ids);
  return ids.map((id, i) => {
    const def = DEFS[id];
    const data = dataOf(id, personal, group);
    const bg = bgs[i];
    return {
      id,
      bg,
      hit: def.hit,
      ops: (env) => {
        const t = themeOf(bg);
        return [{ t: "rect", x: 0, y: 0, w: SW, h: SH, fill: bg } as Op, ...def.build(data, env, t), ...chrome(env, t), ...footer(env, t)];
      },
    };
  });
}

export const personalDeck = (m: WrappedModel): DeckStory[] => buildDeck(m.personal.deck, m.personal, m.group);
export const groupDeck = (m: WrappedModel): DeckStory[] => buildDeck(m.group.deck, m.personal, m.group);
export const deckOf = (m: WrappedModel, kind: DeckKind): DeckStory[] => (kind === "you" ? personalDeck(m) : groupDeck(m));
