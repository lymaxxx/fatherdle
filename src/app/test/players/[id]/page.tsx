import { PlayerPage } from "@/r2/pages/Player";

/** Any id renders: the server decides between the full page, the new-player state and "not found". */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PlayerPage id={decodeURIComponent(id)} />;
}
