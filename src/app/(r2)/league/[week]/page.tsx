import { WeekOverviewPage } from "@/r2/pages/WeekOverview";

/** `week` is a year-safe id ("2026-W46") or the Monday date ("2026-11-16"). */
export default async function WeekPage({ params }: { params: Promise<{ week: string }> }) {
  const { week } = await params;
  return <WeekOverviewPage weekId={week} />;
}
