// src/app/api/admin/analytics/overview/route.ts

import { NextRequest } from "next/server";
import { resolveSession } from "@/server/session";
import { fail, ok, serverError, readSessionToken } from "@/server/http";
import { adminIdentity } from "@/server/store/admin";
import { SUPABASE_URL, SUPABASE_KEY } from "@/server/env";
import { getComparisonRange, formatISODate, type ComparisonMode, PRESET_RANGES, calculateDelta } from "@/lib/analytics";

export const dynamic = "force-dynamic";

const rest = () => `${SUPABASE_URL.replace(/\/+$/, "")}/rest/v1`;
function headers() {
  return {
    apikey: SUPABASE_KEY,
    Authorization: `Bearer ${SUPABASE_KEY}`,
    Accept: "application/json",
    "Content-Type": "application/json"
  };
}

async function rpc(fn: string, args: Record<string, unknown>): Promise<any> {
  try {
    const res = await fetch(`${rest()}/rpc/${fn}`, {
      method: "POST", headers: headers(), body: JSON.stringify(args), cache: "no-store"
    });
    if (!res.ok) return null;
    const text = await res.text();
    return text ? JSON.parse(text) : null;
  } catch { return null; }
}

async function fetchRangeStats(from: Date, to: Date) {
  const rows = await rpc("get_range_totals", { p_from: from.toISOString(), p_to: to.toISOString() });
  const r = Array.isArray(rows) ? rows[0] : rows;
  return {
    total_views: Number(r?.total_views ?? 0),
    unique_visitors: Number(r?.unique_visitors ?? 0),
    new_visitors: Number(r?.new_visitors ?? 0),
    plays: 0,
    signups: Number(r?.signups ?? 0)
  };
}

export async function GET(req: NextRequest) {
  try {
    const viewer = await resolveSession(readSessionToken(req));
    const { profile } = await adminIdentity(viewer?.id ?? null);
    if (!profile) return fail("Admin access required.", 403, "forbidden");

    const searchParams = req.nextUrl.searchParams;
    const presetKey = searchParams.get("preset") || "last30";
    const customFrom = searchParams.get("from");
    const customTo = searchParams.get("to");
    const compare = (searchParams.get("compare") as ComparisonMode) || "none";

    // 1. Determine primary range
    let from = new Date();
    let to = new Date();
    if (customFrom && customTo) {
      from = new Date(customFrom);
      to = new Date(customTo);
    } else if (PRESET_RANGES[presetKey]) {
      from = PRESET_RANGES[presetKey].from;
      to = PRESET_RANGES[presetKey].to;
    } else {
      const days = parseInt(searchParams.get("days") || "30", 10);
      to = new Date();
      from = new Date(to.getTime() - days * 24 * 60 * 60 * 1000);
    }

    // 2. Determine comparison range
    let compFrom = from;
    let compTo = to;
    if (compare !== "none") {
      const comp = getComparisonRange(from, to, compare);
      compFrom = comp.from;
      compTo = comp.to;
    }

    // 3. Fetch data in parallel
    const [currentStats, compStats, referrers, countries, topGrowing, creatorHealth, retention, dailySeries] = await Promise.all([
      fetchRangeStats(from, to),
      compare !== "none" ? fetchRangeStats(compFrom, compTo) : Promise.resolve({}),
      rpc("get_referrer_breakdown", { p_from: from.toISOString(), p_to: to.toISOString() }),
      rpc("get_country_breakdown", { p_from: from.toISOString(), p_to: to.toISOString() }),
      rpc("get_top_growing_tracks", { p_from: from.toISOString(), p_to: to.toISOString() }),
      rpc("get_creator_health", { p_from: from.toISOString(), p_to: to.toISOString() }),
      rpc("get_retention_metrics", { p_from: from.toISOString(), p_to: to.toISOString() }),
      rpc("get_daily_traffic_series", { 
        p_from: from.toISOString(), 
        p_to: new Date().toISOString() 
      })
    ]);

    // 4. Calculate deltas
    const summary: Record<string, any> = {};
    const metrics = ["total_views", "unique_visitors", "new_visitors", "plays", "signups"];
    for (const metric of metrics) {
      const currentVal = currentStats[metric] || 0;
      const prevVal = compStats[metric] || 0;
      summary[metric] = {
        current: currentVal,
        previous: prevVal,
        hasBaseline: prevVal > 0,
        changePct: calculateDelta(currentVal, prevVal)
      };
    }

    return ok({
      range: { from: formatISODate(from), to: formatISODate(to), label: PRESET_RANGES[presetKey]?.label || "Custom" },
      comparison: compare !== "none" ? { from: formatISODate(compFrom), to: formatISODate(compTo) } : null,
      summary,
      referrers: referrers ?? [],
      countries: countries ?? [],
      topGrowing: topGrowing ?? [],
      creatorHealth: creatorHealth?.[0] ?? { active_creators: 0, dormant_creators: 0, top_creators: [] },
      retention: retention?.[0] ?? { dau: 0, wau: 0, mau: 0, active_in_range: 0, returning_in_range: 0, return_rate_pct: 0, return_rate_7d: 0, return_rate_30d: 0 },
      dailySeries: (() => {
        const raw = (dailySeries ?? []) as any[];
        const byDay = new Map(raw.map((r) => [String(r.day), { views: Number(r.views ?? 0), visitors: Number(r.visitors ?? 0) }]));
        const out: { day: string; views: number; visitors: number }[] = [];
        const cursor = new Date(from);
        cursor.setHours(0, 0, 0, 0);
        
        // Include the full current day (not just midnight)
        const end = new Date();
        end.setHours(23, 59, 59, 999);
        
        while (cursor <= end) {
          const key = cursor.toISOString().slice(0, 10);
          const row = byDay.get(key) ?? { views: 0, visitors: 0 };
          out.push({ day: key, views: row.views, visitors: row.visitors });
          cursor.setDate(cursor.getDate() + 1);
        }
        
        return out;
      })()
    });
  } catch (err) {
    return serverError(err, "Could not load admin analytics.");
  }
}