import { NextRequest, NextResponse } from "next/server";
import { SUPABASE_URL, SUPABASE_KEY } from "@/server/env";
import { resolveSession } from "@/server/session";
import { getRepo } from "@/server/store";

export const dynamic = "force-dynamic";

const rest = () => `${SUPABASE_URL.replace(/\/+$/, "")}/rest/v1`;
const H = {
  apikey: SUPABASE_KEY,
  Authorization: `Bearer ${SUPABASE_KEY}`,
  Accept: "application/json",
  "Content-Type": "application/json"
};

async function viewer(req: NextRequest): Promise<string | null> {
  const token = req.cookies.get("session")?.value ?? null;
  if (!token) return null;
  try {
    const v: any = await resolveSession(decodeURIComponent(token));
    return v?.id ?? v?.profile?.id ?? v?.user?.id ?? null;
  } catch { return null; }
}

export async function GET(req: NextRequest) {
  const uid = await viewer(req);
  if (!uid) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });

  const target = req.nextUrl.searchParams.get("target");
  const mode = req.nextUrl.searchParams.get("mode") ?? "following"; // "following" | "followers" | "status"

  try {
    if (mode === "status" && target) {
      const res = await fetch(`${rest()}/follows?follower_id=eq.${uid}&target_id=eq.${target}&limit=1`, { headers: H, cache: "no-store" });
      const rows = await res.json();
      return NextResponse.json({ ok: true, following: Array.isArray(rows) && rows.length > 0 });
    }

    const col = mode === "followers" ? "target_id" : "follower_id";
    const other = mode === "followers" ? "follower_id" : "target_id";
    const id = target ?? uid;

    const res = await fetch(`${rest()}/follows?${col}=eq.${id}&select=${other},created_at&order=created_at.desc&limit=200`, { headers: H, cache: "no-store" });
    const rows = await res.json();
    if (!Array.isArray(rows)) return NextResponse.json({ ok: false, error: "bad response" }, { status: 502 });

    const ids = rows.map((r: any) => r[other]).filter(Boolean);
    if (!ids.length) return NextResponse.json({ ok: true, items: [] });

    const repo = getRepo();
    const profiles = await repo.profilesByIds(ids);
    const byId = new Map(profiles.map((p: any) => [p.id, p]));
    const items = rows.map((r: any) => {
      const p = byId.get(r[other]);
      return p ? {
        id: String(p.legacy_id ?? p.id),
        name: p.name, handle: p.handle,
        avatarPalette: p.avatar_palette ?? 0,
        followedAt: r.created_at
      } : null;
    }).filter(Boolean);

    return NextResponse.json({ ok: true, items });
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: e?.message ?? "failed" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const uid = await viewer(req);
  if (!uid) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });

  const { targetId } = await req.json().catch(() => ({}));
  if (!targetId || typeof targetId !== "string") return NextResponse.json({ ok: false, error: "targetId required" }, { status: 400 });

  const repo = getRepo();
  const targetRowId = await repo.findProfileIdByLegacy(targetId) ?? targetId;
  if (targetRowId === uid) return NextResponse.json({ ok: false, error: "cannot follow yourself" }, { status: 400 });

  try {
    await fetch(`${rest()}/follows`, {
      method: "POST", headers: { ...H, Prefer: "return=minimal" },
      body: JSON.stringify({ follower_id: uid, target_id: targetRowId }),
      cache: "no-store"
    });
    return NextResponse.json({ ok: true, following: true });
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: e?.message ?? "failed" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const uid = await viewer(req);
  if (!uid) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });

  const { targetId } = await req.json().catch(() => ({}));
  if (!targetId) return NextResponse.json({ ok: false, error: "targetId required" }, { status: 400 });

  const repo = getRepo();
  const targetRowId = await repo.findProfileIdByLegacy(targetId) ?? targetId;

  try {
    await fetch(`${rest()}/follows?follower_id=eq.${uid}&target_id=eq.${targetRowId}`, {
      method: "DELETE", headers: H, cache: "no-store"
    });
    return NextResponse.json({ ok: true, following: false });
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: e?.message ?? "failed" }, { status: 500 });
  }
}