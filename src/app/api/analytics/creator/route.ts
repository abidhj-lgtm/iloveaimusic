//  src/app/api/analytics/creator/route.ts

import { NextRequest } from "next/server";
import { resolveSession } from "@/server/session";
import { fail, ok, serverError, readSessionToken } from "@/server/http";
import { getRepo } from "@/server/store";
import { getStatsRange } from "@/server/analytics";
import { PRESET_RANGES, getComparisonRange, formatISODate, calculateDelta, type ComparisonMode } from "@/lib/analytics";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const viewer = await resolveSession(readSessionToken(req));
    if (!viewer) return fail("Authentication required.", 401, "unauthorized");

    const repo = getRepo();
    const profile = await repo.findProfileById(viewer.id);
    if (!profile) return fail("Profile not found.", 404, "notfound");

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

    // Fetch current period data
    const profileStats = await getStatsRange("profile", viewer.id, from, to, "daily");
    const profileViews = profileStats.reduce((sum, r) => sum + Number(r.total_views), 0);
    const profileUnique = profileStats.reduce((sum, r) => sum + Number(r.unique_visitors), 0);
    const profileNew = profileStats.reduce((sum, r) => sum + Number(r.new_visitors), 0);

    // Fetch previous period for comparison
    let prevProfileViews = 0;
    let prevProfileUnique = 0;
    let prevProfileNew = 0;
    if (compare !== "none") {
      const prevStats = await getStatsRange("profile", viewer.id, compFrom, compTo, "daily");
      prevProfileViews = prevStats.reduce((sum, r) => sum + Number(r.total_views), 0);
      prevProfileUnique = prevStats.reduce((sum, r) => sum + Number(r.unique_visitors), 0);
      prevProfileNew = prevStats.reduce((sum, r) => sum + Number(r.new_visitors), 0);
    }

    // Get all tracks
    const tracks = await repo.tracksByUser(viewer.id);
    const topTracks = [];
    let totalTrackViews = 0;
    let totalTrackUnique = 0;
    let prevTotalTrackViews = 0;

    for (const t of tracks.slice(0, 20)) {
      const tId = t.legacy_id ?? t.id;
      const tStats = await getStatsRange("track", tId, from, to, "daily");
      const tViews = tStats.reduce((sum, r) => sum + Number(r.total_views), 0);
      const tUnique = tStats.reduce((sum, r) => sum + Number(r.unique_visitors), 0);

      totalTrackViews += tViews;
      totalTrackUnique += tUnique;

      let prevTViews = 0;
      if (compare !== "none") {
        const prevTStats = await getStatsRange("track", tId, compFrom, compTo, "daily");
        prevTViews = prevTStats.reduce((sum, r) => sum + Number(r.total_views), 0);
        prevTotalTrackViews += prevTViews;
      }

      topTracks.push({
        id: tId,
        title: t.title,
        plays: t.plays,
        views: tViews,
        unique: tUnique,
        conversionRate: tUnique > 0 ? ((t.plays / tUnique) * 100).toFixed(1) + "%" : "0%",
        prevViews: prevTViews,
        growthPct: calculateDelta(tViews, prevTViews)
      });
    }

    // Sort by views
    topTracks.sort((a, b) => b.views - a.views);

    // Build trend from profile stats
    const trend = profileStats.map((s) => ({
      date: new Date(s.period).toISOString().split("T")[0],
      views: Number(s.total_views),
      unique: Number(s.unique_visitors),
      new: Number(s.new_visitors)
    }));

    return ok({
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
        profileViews: {
          current: profileViews,
          previous: prevProfileViews,
          changePct: calculateDelta(profileViews, prevProfileViews)
        },
        profileUnique: {
          current: profileUnique,
          previous: prevProfileUnique,
          changePct: calculateDelta(profileUnique, prevProfileUnique)
        },
        profileNew: {
          current: profileNew,
          previous: prevProfileNew,
          changePct: calculateDelta(profileNew, prevProfileNew)
        },
        totalTrackViews: {
          current: totalTrackViews,
          previous: prevTotalTrackViews,
          changePct: calculateDelta(totalTrackViews, prevTotalTrackViews)
        },
        totalTracks: tracks.length
      },
      topTracks: topTracks.slice(0, 10),
      trend
    });
  } catch (err) {
    return serverError(err, "Could not load creator analytics.");
  }
}