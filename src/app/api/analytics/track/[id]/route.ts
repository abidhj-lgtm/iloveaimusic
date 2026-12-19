// src/app/api/analytics/track/[id]/route.ts

import { NextRequest } from "next/server";
import { resolveSession } from "@/server/session";
import { fail, ok, serverError, readSessionToken } from "@/server/http";
import { getRepo } from "@/server/store";
import { getStatsRange } from "@/server/analytics";
import { PRESET_RANGES, getComparisonRange, formatISODate, calculateDelta, type ComparisonMode } from "@/lib/analytics";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const viewer = await resolveSession(readSessionToken(req));
    if (!viewer) return fail("Authentication required.", 401, "unauthorized");

    const repo = getRepo();
    const track = await repo.findTrackById(id);
    if (!track) return fail("Track not found.", 404, "notfound");

    // Enforce privacy: only the owner or an admin can view analytics
    const isAdmin = viewer.role === "admin" || viewer.role === "moderator";
    if (track.user_id !== viewer.id && !isAdmin) {
      return fail("You can only view analytics for your own tracks.", 403, "forbidden");
    }

    // Parse date range params
    const searchParams = req.nextUrl.searchParams;
    const presetKey = searchParams.get("preset") || "last30";
    const customFrom = searchParams.get("from");
    const customTo = searchParams.get("to");
    const compare = (searchParams.get("compare") as ComparisonMode) || "none";

    // Determine primary range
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

    // Determine comparison range
    let compFrom = from;
    let compTo = to;
    if (compare !== "none") {
      const comp = getComparisonRange(from, to, compare);
      compFrom = comp.from;
      compTo = comp.to;
    }

    // Fetch current period
    const stats = await getStatsRange("track", id, from, to, "daily");
    const totalViews = stats.reduce((sum, r) => sum + Number(r.total_views), 0);
    const uniqueVisitors = stats.reduce((sum, r) => sum + Number(r.unique_visitors), 0);
    const newVisitors = stats.reduce((sum, r) => sum + Number(r.new_visitors), 0);

    // Fetch previous period
    let prevViews = 0;
    let prevUnique = 0;
    let prevNew = 0;
    if (compare !== "none") {
      const prevStats = await getStatsRange("track", id, compFrom, compTo, "daily");
      prevViews = prevStats.reduce((sum, r) => sum + Number(r.total_views), 0);
      prevUnique = prevStats.reduce((sum, r) => sum + Number(r.unique_visitors), 0);
      prevNew = prevStats.reduce((sum, r) => sum + Number(r.new_visitors), 0);
    }

    const plays = track.plays;
    const conversionRate = uniqueVisitors > 0 ? ((plays / uniqueVisitors) * 100).toFixed(1) : "0.0";

    return ok({
      track: {
        id: track.id,
        title: track.title,
        source: track.source
      },
      range: {
        from: formatISODate(from),
        to: formatISODate(to),
        label: PRESET_RANGES[presetKey]?.label || "Custom"
      },
      comparison: compare !== "none" ? {
        from: formatISODate(compFrom),
        to: formatISODate(compTo)
      } : null,
      summary: {
        views: {
          current: totalViews,
          previous: prevViews,
          changePct: calculateDelta(totalViews, prevViews)
        },
        uniqueVisitors: {
          current: uniqueVisitors,
          previous: prevUnique,
          changePct: calculateDelta(uniqueVisitors, prevUnique)
        },
        newVisitors: {
          current: newVisitors,
          previous: prevNew,
          changePct: calculateDelta(newVisitors, prevNew)
        },
        plays,
        conversionRate
      },
      trend: stats.map((s) => ({
        date: new Date(s.period).toISOString().split("T")[0],
        views: Number(s.total_views),
        unique: Number(s.unique_visitors),
        new: Number(s.new_visitors)
      }))
    });
  } catch (err) {
    return serverError(err, "Could not load track analytics.");
  }
}