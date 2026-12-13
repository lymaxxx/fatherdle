import { notFound } from "next/navigation";
import { RoomShell } from "@/components/RoomShell";
import { v1Games } from "@/lib/constants";
import type { GameSlug } from "@/lib/types";

export function generateStaticParams() {
  return v1Games().map((slug) => ({ slug }));
}

export default async function GamePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!v1Games().includes(slug as GameSlug)) notFound();
  return <RoomShell initialTab="games" initialGameSlug={slug as GameSlug} />;
}
