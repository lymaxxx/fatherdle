import { GamePage } from "@/r2/pages/Game";

/** Any slug renders: the server decides between the full page, the low-data state, "not tracked" and "no such game". */
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <GamePage slug={slug} />;
}
