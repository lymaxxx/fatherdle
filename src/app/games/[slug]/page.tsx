import { notFound } from "next/navigation";
import { RoomShell } from "@/components/RoomShell";
import { ACTIVE_GAME_SLUGS } from "@/lib/constants";
import type { GameSlug } from "@/lib/types";

export function generateStaticParams() {
  return ACTIVE_GAME_SLUGS.map((slug) => ({ slug }));
}

export default async function GamePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!ACTIVE_GAME_SLUGS.includes(slug as GameSlug)) notFound();
  return <RoomShell initialTab="games" initialGameSlug={slug as GameSlug} />;
}
