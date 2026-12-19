// src/app/api/admin/challenges/route.ts

import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { adminIdentity } from "@/server/store/admin";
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
  const session = (await cookies()).get("session")?.value ?? null;
  const { role } = await adminIdentity(session);
  if (!role) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });

  try {
    const res = await fetch(`${rest()}/challenges?select=*,challenge_entries(id)&order=created_at.desc&limit=50`, { headers: H, cache: "no-store" });
    const rows = await res.json();
    const challenges = (rows as any[]).map((r) => ({
      ...r,
      entry_count: Array.isArray(r.challenge_entries) ? r.challenge_entries.length : 0
    }));
    return NextResponse.json({ ok: true, challenges });
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: e?.message ?? "failed" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const session = (await cookies()).get("session")?.value ?? null;
  const { role } = await adminIdentity(session);
  if (role !== "admin") return NextResponse.json({ ok: false, error: "admin only" }, { status: 403 });

  const body = await req.json().catch(() => ({}));
  const { title, prompt, background, startsAt, endsAt, status } = body;

  if (!title || !prompt || !startsAt || !endsAt) {
    return NextResponse.json({ ok: false, error: "missing fields" }, { status: 400 });
  }

  try {
    const res = await fetch(`${rest()}/challenges`, {
      method: "POST", headers: { ...H, Prefer: "return=representation" },
      body: JSON.stringify({
        title: title.trim(), prompt: prompt.trim(),
        background: background?.trim() || null,
        starts_at: new Date(startsAt).toISOString(),
        ends_at: new Date(endsAt).toISOString(),
        status: status ?? "active",
        cover_seed: `challenge-${Date.now()}`,
        cover_palette: Math.floor(Math.random() * 8)
      }),
      cache: "no-store"
    });
    if (!res.ok) {
      const text = await res.text();
      return NextResponse.json({ ok: false, error: text }, { status: res.status });
    }
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: e?.message ?? "failed" }, { status: 500 });
  }
}