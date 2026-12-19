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

    // If this is a play event, record it and increment the play count
    if (event === "play" && trackId) {
      const visitorInfo = getVisitorInfo(req, `/track/${trackId}`);
      
      // 1. Record in track_views table
      await rpc("record_track_view", {
        p_track_id: trackId,
        p_viewer_id: null,
        p_ip: visitorInfo.ip,
        p_ua: visitorInfo.ua,
        p_referer: visitorInfo.referer,
        p_landing_path: visitorInfo.landingPath,
        p_country: visitorInfo.country
      });

      // 2. INCREMENT the 'plays' column using Supabase RPC for atomic operation
      try {
        await rpc("increment_track_plays", { p_track_id: trackId });
      } catch (err) {
        console.error("[Analytics] Failed to increment plays via RPC:", err);
        // Fallback: manual increment
        try {
          const { resolveTrackId } = await import("@/server/store");
          const realTrackId = await resolveTrackId(trackId);
          
          if (realTrackId) {
            const fetchRes = await fetch(`${SUPABASE_URL}/rest/v1/tracks?id=eq.${realTrackId}&select=plays`, {
              headers: { 
                apikey: SUPABASE_KEY, 
                Authorization: `Bearer ${SUPABASE_KEY}`, 
                Accept: "application/json" 
              },
              cache: "no-store"
            });
            
            if (fetchRes.ok) {
              const rows = await fetchRes.json();
              if (rows && rows.length > 0) {
                const currentPlays = Number(rows[0].plays ?? 0);
                
                await fetch(`${SUPABASE_URL}/rest/v1/tracks?id=eq.${realTrackId}`, {
                  method: "PATCH",
                  headers: {
                    apikey: SUPABASE_KEY,
                    Authorization: `Bearer ${SUPABASE_KEY}`,
                    "Content-Type": "application/json",
                    Prefer: "return=minimal"
                  },
                  body: JSON.stringify({ plays: currentPlays + 1 }),
                  cache: "no-store"
                });
              }
            }
          }
        } catch (fallbackErr) {
          console.error("[Analytics] Fallback increment also failed:", fallbackErr);
        }
      }
      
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