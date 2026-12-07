/** "now", "14m", "3h" for today's results; the local clock time ("9:41 pm") for older days. */
export function shortAgo(iso: string, now: number, sameDay: boolean): string {
  const t = new Date(iso).getTime();
  if (!sameDay) return new Date(t).toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit", hour12: true }).replace(/\s?([ap]m)/i, " $1");
  const min = Math.max(0, Math.floor((now - t) / 60000));
  if (min < 1) return "now";
  if (min < 60) return `${min}m`;
  const h = Math.floor(min / 60);
  return h < 24 ? `${h}h` : `${Math.floor(h / 24)}d`;
}
