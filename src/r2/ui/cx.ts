/** Tiny classnames joiner. */
export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

/** Muted text on a coloured block is ink at 65% (never grey). */
export const INK_MUTED = "var(--r2-ink-muted)";
