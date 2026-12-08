import { StatsPage } from "@/r2/pages/Stats";

export default async function Page({ searchParams }: { searchParams: Promise<{ period?: string; start?: string; end?: string }> }) {
  const { period, start, end } = await searchParams;
  return <StatsPage period={period} start={start} end={end} />;
}
