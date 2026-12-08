/**
 * Per-round scores of the round-based games, read from the saved metadata first and from the share text as a fallback.
 * Shared by the Cards (v1 and v2) and the Games page so a result without metadata still counts.
 */

const lines = (raw: string) => raw.split("\n").map((l) => l.trim()).filter(Boolean);

interface RoundSource {
  rawText: string;
  metadataJson: string;
}

function metaOf(s: RoundSource): Record<string, unknown> {
  try {
    const m = JSON.parse(s.metadataJson || "{}");
    return m && typeof m === "object" ? (m as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}
const asNum = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** GeoGuessr bar rows (10 cells, a coloured cell is worth 500 points) when the share has no per-round points. */
export function geoguessrBarRounds(raw: string): number[] {
  const out: number[] = [];
  for (const l of lines(raw)) {
    const cells = Array.from(l).slice(0, 10);
    if (cells.length < 10 || !cells.every((c) => /[🟨🟩🟦🟪🟧🟥⬛⬜]/u.test(c))) continue;
    out.push(cells.filter((c) => c !== "⬛" && c !== "⬜").length * 500);
  }
  return out.slice(0, 5);
}

/** Whenography rounds from the share text ("19 yrs off", "spot on") for results saved without round metadata. */
export function whenographyRawYears(raw: string): number[] {
  const out: number[] = [];
  const re = /(\d+)\s*yrs?\s*off|spot on/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(raw))) out.push(m[1] ? Number(m[1]) : 0);
  return out;
}

/** MapTap round scores (0-100), five of them: from the metadata, else the share text ("92🏆 80👏 83🌟 91👑 0🪿"). */
export function mapTapRounds(s: RoundSource): number[] | null {
  const r = metaOf(s).rounds;
  if (Array.isArray(r) && r.length >= 5) return (r as Array<{ score?: unknown }>).slice(0, 5).map((x) => asNum(x?.score) ?? 0);
  const tokens = s.rawText
    .split(/\s+/)
    .map((t) => t.match(/^(\d{1,3})[^\d\s]+$/u))
    .filter((m): m is RegExpMatchArray => !!m && +m[1] <= 100)
    .map((m) => +m[1]);
  return tokens.length === 5 ? tokens : null;
}

/** GeoGuessr points per round (five of them): from the metadata, else the bars in the share text. */
export function geoguessrRounds(s: RoundSource): number[] | null {
  const r = metaOf(s).rounds;
  if (Array.isArray(r) && r.length >= 5) return (r as Array<{ points?: unknown }>).slice(0, 5).map((x) => asNum(x?.points) ?? 0);
  const bars = geoguessrBarRounds(s.rawText);
  return bars.length === 5 ? bars : null;
}

/** Whenography years off per photo (five of them): from the metadata, else the share text. */
export function whenographyYears(s: RoundSource): number[] | null {
  const r = metaOf(s).rounds;
  if (Array.isArray(r) && r.length >= 5) return (r as Array<{ yearsOff?: unknown }>).slice(0, 5).map((x) => asNum(x?.yearsOff) ?? 0);
  const raw = whenographyRawYears(s.rawText);
  return raw.length === 5 ? raw : null;
}
