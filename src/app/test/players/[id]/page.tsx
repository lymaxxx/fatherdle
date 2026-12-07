import { PlayerPlaceholder } from "@/r2/pages/Placeholder";

export default async function PlayerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PlayerPlaceholder id={id} />;
}
