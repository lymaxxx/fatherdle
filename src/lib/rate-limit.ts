/** Small in-memory sliding-window counter. Per server instance, which is fine for abuse damping. */
export interface Limiter {
  /** Records one event for the key. */
  record(key: string): void;
  /** Number of events for the key inside the window. */
  count(key: string): number;
  /** True when the key has more than `max` events in the window. */
  isLimited(key: string): boolean;
  reset(key?: string): void;
}

export function createLimiter(opts: { max: number; windowMs: number; now?: () => number }): Limiter {
  const hits = new Map<string, number[]>();
  const now = opts.now ?? Date.now;
  const fresh = (key: string) => {
    const cutoff = now() - opts.windowMs;
    const list = (hits.get(key) ?? []).filter((t) => t > cutoff);
    if (list.length) hits.set(key, list);
    else hits.delete(key);
    return list;
  };
  return {
    record(key) {
      const list = fresh(key);
      list.push(now());
      hits.set(key, list);
      if (hits.size > 5000) for (const k of hits.keys()) fresh(k); // keep memory bounded
    },
    count: (key) => fresh(key).length,
    isLimited: (key) => fresh(key).length > opts.max,
    reset(key) {
      if (key === undefined) hits.clear();
      else hits.delete(key);
    },
  };
}

export function clientIp(req: Request): string {
  const h = req.headers;
  return (
    h.get("x-nf-client-connection-ip") ||
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    h.get("x-real-ip") ||
    "unknown"
  );
}

/** Shared across every route that looks up a room by code, so guessing codes anywhere counts. */
export const failedRoomLookups: Limiter = createLimiter({ max: 10, windowMs: 10 * 60 * 1000 });
