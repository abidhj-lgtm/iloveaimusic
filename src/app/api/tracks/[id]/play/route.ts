// src/app/api/tracks/[id]/play/route.ts

import { NextRequest } from "next/server";
import { SUPABASE_URL, SUPABASE_KEY } from "@/server/env";
import { ok, fail } from "@/server/http";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  
  if (!SUPABASE_URL || !SUPABASE_KEY) {
    return fail("Database not configured", 500);
  }

  try {
    // First, fetch the current play count
    const fetchRes = await fetch(
      `${SUPABASE_URL}/rest/v1/tracks?id=eq.${encodeURIComponent(id)}&select=plays`,
      {
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`,
          Accept: "application/json"
        },
        cache: "no-store"
      }
    );

    if (!fetchRes.ok) {
      console.error("[Play API] Failed to fetch track:", await fetchRes.text());
      return fail("Track not found", 404);
    }

    const tracks = await fetchRes.json();
    if (!tracks || tracks.length === 0) {
      return fail("Track not found", 404);
    }

    const currentPlays = Number(tracks[0].plays ?? 0);
    const newPlays = currentPlays + 1;

    // Now update with the incremented value
    const updateRes = await fetch(
      `${SUPABASE_URL}/rest/v1/tracks?id=eq.${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`,
          "Content-Type": "application/json",
          Prefer: "return=minimal"
        },
        body: JSON.stringify({ plays: newPlays }),
        cache: "no-store"
      }
    );

    if (!updateRes.ok) {
      console.error("[Play API] Failed to update plays:", await updateRes.text());
      return fail("Failed to record play", 500);
    }

    return ok({ success: true, plays: newPlays });
  } catch (err) {
    console.error("[Play API] Error:", err);
    return fail("Internal error", 500);
  }
}