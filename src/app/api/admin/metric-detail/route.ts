// src/app/api/admin/metric-detail/route.ts

import { NextRequest, NextResponse } from "next/server";
import { metricDetail, isPulseMetric } from "@/server/store/admin";
import { staffRole } from "@/server/staff-guard";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!(await staffRole())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const metric = req.nextUrl.searchParams.get("metric") ?? "";
  if (!isPulseMetric(metric)) return NextResponse.json({ error: "bad metric" }, { status: 400 });

  const from = new Date(req.nextUrl.searchParams.get("from") ?? "");
  const to = new Date(req.nextUrl.searchParams.get("to") ?? "");
  if (!Number.isFinite(from.getTime()) || !Number.isFinite(to.getTime()) || to <= from)
    return NextResponse.json({ error: "bad range" }, { status: 400 });
  if (to.getTime() - from.getTime() > 400 * 86_400_000)
    return NextResponse.json({ error: "range too large" }, { status: 400 });

  const data = await metricDetail(metric, from, to);
  if (!data) return NextResponse.json({ error: "no data" }, { status: 502 });
  return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
}