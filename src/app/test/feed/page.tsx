import { FeedPage } from "@/r2/pages/Feed";

export default async function Page({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const { date } = await searchParams;
  return <FeedPage date={date} />;
}
