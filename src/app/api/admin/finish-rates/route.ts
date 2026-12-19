// src/app/api/admin/finish-rates/route.ts

import { NextRequest, NextResponse } from "next/server";
import { SUPABASE_URL, SUPABASE_KEY } from "@/server/env";
import { staffRole } from "@/server/staff-guard";

export const dynamic = "force-dynamic";

const rest = () => `${SUPABASE_URL.replace(/\/+$/, "")}/rest/v1`;
const H = {
  apikey: SUPABASE_KEY,
  Authorization: `Bearer ${SUPABASE_KEY}`,
  Accept: "application/json",
  "Content-Type": "application/json"
};

export async function GET(req: NextRequest) {
  const role = await staffRole();
  if (!role) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });

  const days = Math.min(365, Math.max(1, Number(req.nextUrl.searchParams.get("days") ?? 30)));
  const limit = Math.min(100, Math.max(1, Number(req.nextUrl.searchParams.get("limit") ?? 20)));

  try {
    const res = await fetch(`${rest()}/rpc/get_track_finish_rates`, {
      method: "POST",
      headers: H,
      body: JSON.stringify({ p_days: days, p_limit: limit }),
      cache: "no-store"
    });
    if (!res.ok) {
      const text = await res.text();
      return NextResponse.json({ ok: false, error: text }, { status: 502 });
    }
    const rows = await res.json();
    return NextResponse.json({ ok: true, rows: Array.isArray(rows) ? rows : [] });
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: e?.message ?? "failed" }, { status: 500 });
  }
}