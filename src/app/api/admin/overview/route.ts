// src/app/api/admin/overview/route.ts

import { NextRequest } from "next/server";
import { resolveSession } from "@/server/session";
import { SUPABASE_URL, SUPABASE_KEY } from "@/server/env";
import { fail, ok, readSessionToken, serverError } from "@/server/http";
import { adminIdentity, platformOverview, recentActivity } from "@/server/store/admin";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const fetchCache = "force-no-store";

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
      method: "POST",
      headers: headers(),
      body: JSON.stringify(args),
      cache: "no-store"
    });
    if (!res.ok) return null;
    const text = await res.text();
    return text ? JSON.parse(text) : null;
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  if (!SUPABASE_URL) return fail("Admin console needs Supabase mode.", 501, "mode");
  try {
    const viewer = await resolveSession(readSessionToken(req));
    const { profile } = await adminIdentity(viewer?.id ?? null);
    if (!profile) return fail("Staff access required.", 403, "forbidden");

const [overview, activity, lifetimeVisitors, profileViewStats] = await Promise.all([
  platformOverview(),
  recentActivity(14),
  rpc("get_lifetime_visitors", {}),
  rpc("get_profile_view_stats", {})
]);

// Add lifetime visitors and profile views to the totals
if (overview?.totals) {
  overview.totals.totalVisitors = Number(lifetimeVisitors ?? 0);
  const pvs = Array.isArray(profileViewStats) ? profileViewStats[0] : profileViewStats;
  overview.totals.profileViews = Number(pvs?.total_views ?? 0);
}

    return ok({ overview, activity, role: profile.role });
  } catch (err) {
    return serverError(err, "Could not load the platform overview.");
  }
}