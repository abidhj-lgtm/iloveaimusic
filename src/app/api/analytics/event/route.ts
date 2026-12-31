import { NextRequest } from "next/server";
import { SUPABASE_URL, SUPABASE_KEY } from "@/server/env";
import { rpc } from "@/server/analytics";
import { viewShouldBeRecorded } from "@/server/bot-filter";

export const dynamic = "force-dynamic";

const H = {
  apikey: SUPABASE_KEY,
  Authorization: `Bearer ${SUPABASE_KEY}`,
  Accept: "application/json",
  "Content-Type": "application/json"
};

export async function POST(req: NextRequest) {
  try {
    if (req.headers.get("dnt") === "1") return new Response(null, { status: 200 });

    // Bots never register a view, a play, or an event.
    if (!viewShouldBeRecorded(req)) return new Response(null, { status: 200 });

    const body = await req.json().catch(() => ({} as any));
    const { event, trackId, profileId, query, platform } = body ?? {};

    // Resolve the real viewer. Without this, p_viewer_id is null and the
    // SQL owner/staff guards can never fire.
    let viewerId: string | null = null;
    try {
      const { resolveSession } = await import("@/server/session");
      const { readSessionToken } = await import("@/server/http");
      const viewer = await resolveSession(readSessionToken(req));
      viewerId = viewer?.id ?? null;
    } catch { viewerId = null; }

    if (event === "play" && trackId) {
      const rawId = String(trackId);
      const { getRepo, resolveTrackId } = await import("@/server/store");
      const repo = getRepo();
      const realId = await resolveTrackId(rawId);

      if (viewerId) {
        const profile = await repo.findProfileById(viewerId);
        const role = String((profile as any)?.role ?? "");

        // Staff activity is excluded from every metric.
        if (role === "admin" || role === "moderator") {
          return new Response(null, { status: 200 });
        }

        // Creator playing their own track is excluded too.
        // This is what catches role='creator' (bionca), which the staff
        // check does not match.
        if (realId) {
          const track = await repo.findTrackById(realId);
          if (track && String(track.user_id) === viewerId) {
            return new Response(null, { status: 200 });
          }
        }
      }

      const ua = req.headers.get("user-agent") ?? "";
      const ip =
        req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
        req.headers.get("x-real-ip") ??
        req.headers.get("cf-connecting-ip") ??
        "unknown";
      const country =
        req.headers.get("x-vercel-ip-country") ??
        req.headers.get("cf-ipcountry") ??
        "unknown";

      // 1. View row — play events are intentionally counted here.
      //    Real viewer id passed so the SQL guards apply as a second layer.
      await rpc("record_track_view", {
        p_track_id: realId ?? rawId,
        p_viewer_id: viewerId,
        p_ip: ip,
        p_ua: ua,
        p_referer: req.headers.get("referer"),
        p_landing_path: `/track/${rawId}`,
        p_country: country
      });

      // 2. Atomic play increment.
      await rpc("increment_track_plays", { p_track_id: realId ?? rawId });

      return new Response(null, { status: 200 });
    }

    const payload: Record<string, unknown> = {
      event_type: event,
      created_at: new Date().toISOString()
    };
    if (trackId) payload.track_id = trackId;
    if (profileId) payload.profile_id = profileId;
    if (query) payload.search_query = query;
    if (platform) payload.metadata = { platform };

    await fetch(`${SUPABASE_URL.replace(/\/+$/, "")}/rest/v1/user_events`, {
      method: "POST",
      headers: { ...H, Prefer: "return=minimal" },
      body: JSON.stringify(payload),
      cache: "no-store"
    });

    return new Response(null, { status: 200 });
  } catch {
    return new Response(null, { status: 200 });
  }
}