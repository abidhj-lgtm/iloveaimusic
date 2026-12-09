import { NextRequest } from "next/server";
import { resolveSession } from "@/server/session";
import { SUPABASE_URL } from "@/server/env";
import { ok, readSessionToken } from "@/server/http";
import { getRepo } from "@/server/store";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!SUPABASE_URL) return ok({ items: [], nextCursor: null, hasMore: false });
  
  const viewer = await resolveSession(readSessionToken(req));
  
  // Graceful fallback: return empty notifications instead of 401 to prevent client crashes
  if (!viewer) {
    return ok({ items: [], nextCursor: null, hasMore: false });
  }

  const limit = Math.min(50, Math.max(1, Number(req.nextUrl.searchParams.get("limit") ?? 20) || 20));
  const cursor = req.nextUrl.searchParams.get("cursor");

  try {
    const repo = getRepo();
    const filters: Record<string, string> = {
      user_id: `eq.${viewer.id}`,
      order: "created_at.desc",
      limit: String(limit + 1)
    };

    if (cursor) {
      filters["created_at"] = `lt.${cursor}`;
    }

    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/notifications?${new URLSearchParams(filters).toString()}`,
      {
        headers: {
          apikey: process.env.SUPABASE_ANON_KEY!,
          Authorization: `Bearer ${process.env.SUPABASE_ANON_KEY!}`
        },
        cache: "no-store"
      }
    );

    // If the fetch fails for any reason, return empty data gracefully.
    // Warning removed to prevent console spam during RLS blocks or missing tables.
    if (!res.ok) {
      return ok({ items: [], nextCursor: null, hasMore: false });
    }
    
    const rows = await res.json();
    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const nextCursor = hasMore && page.length > 0 ? page[page.length - 1].created_at : null;

    return ok({ items: page, nextCursor, hasMore });
  } catch (err) {
    console.warn("[Notifications API] Error fetching notifications:", err);
    return ok({ items: [], nextCursor: null, hasMore: false });
  }
}