// src/app/api/analytics/event/route.ts
import { NextRequest } from "next/server";
import { SUPABASE_URL, SUPABASE_KEY } from "@/server/env";

export async function POST(req: NextRequest) {
  try {
    // Rule: Opt-out respected
    if (req.headers.get("dnt") === "1") {
      return new Response(null, { status: 200 });
    }

    const body = await req.json();
    const { event, trackId, profileId, query, platform } = body;

    // Rule: Privacy-safe (we don't log IP/UA here, just the event context)
    const payload: any = {
      event_type: event,
      created_at: new Date().toISOString()
    };

    if (trackId) payload.track_id = trackId;
    if (profileId) payload.profile_id = profileId;
    if (query) payload.search_query = query;
    if (platform) payload.metadata = { platform };

    const res = await fetch(`${SUPABASE_URL}/rest/v1/user_events`, {
      method: "POST",
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal"
      },
      body: JSON.stringify(payload)
    });

    // Always return 200 so the user's action (play, like, etc.) is never blocked by analytics
    return new Response(null, { status: 200 });
  } catch {
    return new Response(null, { status: 200 });
  }
}