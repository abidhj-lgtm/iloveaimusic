import { NextRequest } from "next/server";
import { SUPABASE_URL, SUPABASE_KEY } from "@/server/env";
import { rpc } from "@/server/analytics";
import { viewShouldBeRecorded } from "@/server/bot-filter";

export async function POST(req: NextRequest) {
  try {
    if (req.headers.get("dnt") === "1") {
      return new Response(null, { status: 200 });
    }

    // Bot filter: don't record views from crawlers
    if (!viewShouldBeRecorded(req)) {
      return new Response(null, { status: 200 });
    }

    const body = await req.json();
    const { event, trackId, profileId, query, platform, context } = body;

    if (event === "play" && trackId) {
      // 1. Record the view (bot filter already applied above)
      const ua = req.headers.get("user-agent") ?? "";
      const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
      const referer = req.headers.get("referer");
      
      await rpc("record_track_view", {
        p_track_id: trackId,
        p_viewer_id: null,
        p_ip: ip,
        p_ua: ua,
        p_referer: referer,
        p_landing_path: `/track/${trackId}`,
        p_country: "unknown"
      });

      // 2. Atomically increment plays
      await rpc("increment_track_plays", { p_track_id: trackId });
      
      return new Response(null, { status: 200 });
    }

    // Other events
    const payload: any = {
      event_type: event,
      created_at: new Date().toISOString()
    };

    if (trackId) payload.track_id = trackId;
    if (profileId) payload.profile_id = profileId;
    if (query) payload.search_query = query;
    if (platform) payload.metadata = { platform };

    await fetch(`${SUPABASE_URL}/rest/v1/user_events`, {
      method: "POST",
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal"
      },
      body: JSON.stringify(payload),
      cache: "no-store"
    });

    return new Response(null, { status: 200 });
  } catch {
    return new Response(null, { status: 200 });
  }
}