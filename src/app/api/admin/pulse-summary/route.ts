// src/app/api/admin/pulse-summary/route.ts

import { NextResponse } from "next/server";
import { pulseSummary } from "@/server/store/admin";
import { staffRole } from "@/server/staff-guard";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await staffRole())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const data = await pulseSummary();
  if (!data) return NextResponse.json({ error: "no data" }, { status: 502 });
  return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
}