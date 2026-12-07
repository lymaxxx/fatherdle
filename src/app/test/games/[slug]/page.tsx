import { Placeholder } from "@/r2/pages/Placeholder";
import { GAMES } from "@/lib/constants";
import type { GameSlug } from "@/lib/types";

/** Any slug the Games tab can point to renders; unknown ones get the "not tracked" state (step 5 builds the real page). */
export default async function GamePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const game = GAMES[slug as GameSlug];
  if (!game || slug === "custom") return <Placeholder title="Not tracked" subline="This room doesn't track that game." />;
  return <Placeholder title={game.name} subline="Game page arrives in step 5." gameSlug={slug} />;
}
