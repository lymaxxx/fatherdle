import { addDays, mondayOf } from "../dates";

/** ISO week-numbering year and week of a YYYY-MM-DD date (weeks run Monday to Sunday). */
export function isoWeekParts(dateStr: string): { year: number; week: number } {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() - ((dt.getUTCDay() + 6) % 7) + 3); // Thursday of this week
  const year = dt.getUTCFullYear();
  const firstThu = new Date(Date.UTC(year, 0, 4));
  const week = 1 + Math.round(((dt.getTime() - firstThu.getTime()) / 86400000 - 3 + ((firstThu.getUTCDay() + 6) % 7)) / 7);
  return { year, week };
}

/** Year-safe week id: "2026-W47". */
export function weekIdOf(dateStr: string): string {
  const { year, week } = isoWeekParts(dateStr);
  return `${year}-W${String(week).padStart(2, "0")}`;
}

/** Monday of a week id ("2026-W47") or of any date ("2026-11-19"). null when unparseable. */
export function mondayOfWeekId(id: string): string | null {
  const w = /^(\d{4})-W(\d{1,2})$/i.exec(id.trim());
  if (w) {
    const year = Number(w[1]);
    const week = Number(w[2]);
    if (week < 1 || week > 53) return null;
    const jan4 = `${year}-01-04`;
    const monday = addDays(mondayOf(jan4), (week - 1) * 7);
    return isoWeekParts(monday).year === year ? monday : null;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(id.trim())) return mondayOf(id.trim());
  return null;
}
