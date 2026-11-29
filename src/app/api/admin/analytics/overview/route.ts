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
  const res = await fetch(
    `${rest()}/daily_stats?day=gte.${formatISODate(from)}&day=lte.${formatISODate(to)}&select=total_views,unique_visitors,new_visitors,plays,signups`,
    { headers: headers(), cache: "no-store" }
  );
  const rows = (await res.json().catch(() => [])) as any[];
  return rows.reduce((acc: any, row: any) => {
    acc.total_views = (acc.total_views || 0) + (row.total_views || 0);
    acc.unique_visitors = (acc.unique_visitors || 0) + (row.unique_visitors || 0);
    acc.new_visitors = (acc.new_visitors || 0) + (row.new_visitors || 0);
    acc.plays = (acc.plays || 0) + (row.plays || 0);
    acc.signups = (acc.signups || 0) + (row.signups || 0);
    return acc;
  }, {});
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
    const [currentStats, compStats, referrers, countries, topGrowing] = await Promise.all([
      fetchRangeStats(from, to),
      compare !== "none" ? fetchRangeStats(compFrom, compTo) : Promise.resolve({}),
      rpc("get_referrer_breakdown", { p_from: from.toISOString(), p_to: to.toISOString() }),
      rpc("get_country_breakdown", { p_from: from.toISOString(), p_to: to.toISOString() }),
      rpc("get_top_growing_tracks", { p_from: from.toISOString(), p_to: to.toISOString() })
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
        changePct: calculateDelta(currentVal, prevVal)
      };
    }

    return ok({
      range: { from: formatISODate(from), to: formatISODate(to), label: PRESET_RANGES[presetKey]?.label || "Custom" },
      comparison: compare !== "none" ? { from: formatISODate(compFrom), to: formatISODate(compTo) } : null,
      summary,
      referrers: referrers ?? [],
      countries: countries ?? [],
      topGrowing: topGrowing ?? []
    });
  } catch (err) {
    return serverError(err, "Could not load admin analytics.");
  }
}