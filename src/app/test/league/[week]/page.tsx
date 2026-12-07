import { Placeholder } from "@/r2/pages/Placeholder";

export default async function WeekPage({ params }: { params: Promise<{ week: string }> }) {
  const { week } = await params;
  const label = /^\d+$/.test(week) ? `Week ${week}` : "Week";
  return <Placeholder title={label} subline="Week overview arrives in step 2." />;
}
