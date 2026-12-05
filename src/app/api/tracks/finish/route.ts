import { NextRequest, NextResponse } from "next/server";
import { SUPABASE_URL, SUPABASE_KEY } from "@/server/env";

export const dynamic = "force-dynamic";

const rest = () => `${SUPABASE_URL.replace(/\/+$/, "")}/rest/v1`;
const H = {
  apikey: SUPABASE_KEY,
  Authorization: `Bearer ${SUPABASE_KEY}`,
  Accept: "application/json",
  "Content-Type": "application/json"
};

const VALID_MILESTONES = new Set([25, 50, 75, 100]);

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ ok: false, error: "bad body" }, { status: 400 });
    }

    const { trackId, visitorHash, milestone, duration, listened } = body as {
      trackId?: string;
      visitorHash?: string;
      milestone?: number;
      duration?: number;
      listened?: number;
    };

    if (!trackId || !visitorHash || !VALID_MILESTONES.has(milestone as number)) {
      return NextResponse.json({ ok: false, error: "missing fields" }, { status: 400 });
    }
    if (typeof duration !== "number" || duration < 1 || duration > 7200) {
      return NextResponse.json({ ok: false, error: "bad duration" }, { status: 400 });
    }
    if (typeof listened !== "number" || listened < 0 || listened > duration) {
      return NextResponse.json({ ok: false, error: "bad listened" }, { status: 400 });
    }

    // Resolve legacy track id → real uuid
    const trackRes = await fetch(
      `${rest()}/tracks?or=(legacy_id.eq.${encodeURIComponent(trackId)},id.eq.${encodeURIComponent(trackId)})&select=id&limit=1`,
      { headers: H, cache: "no-store" }
    );
    const trackRows = await trackRes.json();
    const realId = Array.isArray(trackRows) && trackRows[0]?.id ? trackRows[0].id : null;
    if (!realId) {
      return NextResponse.json({ ok: false, error: "track not found" }, { status: 404 });
    }

    // Insert (unique constraint silently dedupes same-day repeats)
    const insertRes = await fetch(`${rest()}/track_finish_events`, {
      method: "POST",
      headers: { ...H, Prefer: "resolution=ignore-duplicates,return=minimal" },
      body: JSON.stringify({
        track_id: realId,
        visitor_hash: visitorHash.slice(0, 64),
        milestone: Math.floor(milestone as number),
        duration_seconds: Math.floor(duration),
        listened_seconds: Math.floor(listened)
      }),
      cache: "no-store"
    });

    if (!insertRes.ok && insertRes.status !== 409) {
      const text = await insertRes.text();
      return NextResponse.json({ ok: false, error: text }, { status: 502 });
    }

    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: e?.message ?? "failed" }, { status: 500 });
  }
}