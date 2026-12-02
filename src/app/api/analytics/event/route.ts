// src/app/api/analytics/event/route.ts
import { NextRequest } from "next/server";
import { SUPABASE_URL, SUPABASE_KEY } from "@/server/env";
import { getVisitorInfo, rpc } from "@/server/analytics";

export async function POST(req: NextRequest) {
  try {
    // Rule: Opt-out respected
    if (req.headers.get("dnt") === "1") {
      return new Response(null, { status: 200 });
    }

    const body = await req.json();
    const { event, trackId, profileId, query, platform, context } = body;

    // If this is a play event, record it in track_views with context
    if (event === "play" && trackId) {
      const visitorInfo = getVisitorInfo(req, `/track/${trackId}`);
      
      // Record in track_views table (same as server-side tracking)
      await rpc("record_track_view", {
        p_track_id: trackId,
        p_viewer_id: null, // Client-side doesn't have session
        p_visitor_hash: visitorInfo.hash,
        p_referrer: visitorInfo.referrer,
        p_country: visitorInfo.country,
        p_is_new: visitorInfo.isNew,
        p_play_context: context || "unknown"
      });
      
      return new Response(null, { status: 200 });
    }

    // For other events (like, comment, search, share), store in user_events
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

    return new Response(null, { status: 200 });
  } catch {
    return new Response(null, { status: 200 });
  }
}