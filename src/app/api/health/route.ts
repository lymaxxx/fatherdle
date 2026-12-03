import { NextResponse } from "next/server";
import { blobDiagnostics, getAllPlayers, legacyCounts, legacyRoomCode, storageKind } from "@/lib/db";
import { probeNetwork } from "@/lib/db/node-fetch";

export const dynamic = "force-dynamic";

/** Open /api/health on the live site to see whether the server and storage work. */
export async function GET() {
  const storage = storageKind();
  const blobs = blobDiagnostics();
  const network = storage === "netlify-blobs" ? await probeNetwork() : null;
  const started = Date.now();
  try {
    const players = await getAllPlayers(legacyRoomCode());
    const counts = await legacyCounts().catch(() => null);
    return NextResponse.json({ ok: true, storage, players: players.length, ms: Date.now() - started, blobs, network, ...(counts ?? {}) });
  } catch (err) {
    return NextResponse.json(
      { ok: false, storage, ms: Date.now() - started, blobs, network, error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}
