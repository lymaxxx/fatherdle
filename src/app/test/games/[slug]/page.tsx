import { notFound } from "next/navigation";
import { Placeholder } from "@/r2/pages/Placeholder";
import { ACTIVE_GAME_SLUGS, GAMES } from "@/lib/constants";
import type { GameSlug } from "@/lib/types";

export function generateStaticParams() {
  return ACTIVE_GAME_SLUGS.map((slug) => ({ slug }));
}

export default async function GamePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!ACTIVE_GAME_SLUGS.includes(slug as GameSlug)) notFound();
  return <Placeholder title={GAMES[slug as GameSlug].name} subline="Game page arrives in step 5." gameSlug={slug} />;
}
