import { ChatResult, ParsedChat, firstName } from "@/lib/chat-import";

export interface PlanItem {
  ref: string;
  label: string;
  r: ChatResult;
}

export interface ImportPlan {
  items: PlanItem[];
  already: number;
  fresh: number;
  perGame: Record<string, number>;
  people: number;
  days: number;
}

/** Results in the chosen dates for people who aren't skipped; a later duplicate replaces an earlier one. */
export function planChatImport(
  parsed: ParsedChat,
  mapping: Record<string, string>,
  from: string,
  to: string,
  existing: Set<string>
): ImportPlan {
  const byKey = new Map<string, PlanItem>();
  for (const r of parsed.results) {
    if (from && r.date < from) continue;
    if (to && r.date > to) continue;
    const target = mapping[r.sender] ?? "skip";
    if (target === "skip") continue;
    const ref = target === "new" ? `new:${firstName(r.sender)}` : target;
    byKey.set(`${ref}|${r.game}|${r.date}`, { ref, label: ref, r });
  }
  const items = [...byKey.values()];
  const already = items.filter((i) => existing.has(`${i.ref}|${i.r.game}|${i.r.date}`)).length;
  const perGame: Record<string, number> = {};
  for (const i of items) perGame[i.r.game] = (perGame[i.r.game] ?? 0) + 1;
  const people = new Set(items.map((i) => i.ref)).size;
  const days = new Set(items.map((i) => i.r.date)).size;
  return { items, already, fresh: items.length - already, perGame, people, days };
}

export interface ImportOutcome {
  added?: number;
  replaced?: number;
  skippedExisting?: number;
  timesAdded?: number;
  moved?: number;
  unreadable?: number;
  createdPlayers?: string[];
}

export function describeImportResult(out: ImportOutcome): string {
  const bits = [
    `Added ${out.added}`,
    out.replaced ? `replaced ${out.replaced}` : "",
    out.moved ? `moved ${out.moved} to the right day` : "",
    out.timesAdded ? `added the message time to ${out.timesAdded} already there` : "",
    out.skippedExisting ? `skipped ${out.skippedExisting} already there` : "",
    out.unreadable ? `${out.unreadable} unreadable` : "",
    out.createdPlayers?.length ? `new players: ${out.createdPlayers.join(", ")}` : "",
  ].filter(Boolean);
  return `${bits.join(" · ")}.`;
}
