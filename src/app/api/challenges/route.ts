import { NextResponse } from "next/server";
import { SUPABASE_URL, SUPABASE_KEY } from "@/server/env";

export const dynamic = "force-dynamic";

const rest = () => `${SUPABASE_URL.replace(/\/+$/, "")}/rest/v1`;
const H = {
  apikey: SUPABASE_KEY,
  Authorization: `Bearer ${SUPABASE_KEY}`,
  Accept: "application/json",
  "Content-Type": "application/json"
};

export async function GET() {
  try {
    const res = await fetch(`${rest()}/rpc/get_active_challenge`, {
      method: "POST", headers: H, body: "{}", cache: "no-store"
    });
    if (!res.ok) return NextResponse.json({ ok: true, challenge: null });
    const rows = await res.json();
    const active = Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
    if (!active) return NextResponse.json({ ok: true, challenge: null });

    const entriesRes = await fetch(`${rest()}/rpc/get_challenge_entries`, {
      method: "POST", headers: H,
      body: JSON.stringify({ p_challenge_id: active.id }),
      cache: "no-store"
    });
    const entries = entriesRes.ok ? await entriesRes.json() : [];

    return NextResponse.json({
      ok: true,
      challenge: {
        id: active.id,
        title: active.title,
        prompt: active.prompt,
        background: active.background,
        coverSeed: active.cover_seed,
        coverPalette: active.cover_palette,
        startsAt: active.starts_at,
        endsAt: active.ends_at,
        entries: (entries as any[]).map((e) => ({
          id: e.entry_id,
          trackId: e.track_id,
          title: e.title,
          coverSeed: e.cover_seed,
          coverPalette: e.cover_palette,
          artist: e.artist_name,
          handle: e.artist_handle,
          artistPalette: e.artist_palette,
          plays: Number(e.plays ?? 0),
          likes: Number(e.likes ?? 0),
          enteredAt: e.entered_at
        }))
      }
    });
  } catch (e: any) {
    return NextResponse.json({ ok: true, challenge: null });
  }
}