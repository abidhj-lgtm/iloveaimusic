// src/server/pulse.ts

import "server-only";
import { SUPABASE_URL, SUPABASE_KEY } from "./env";

export interface WeeklyPulseRow {
  id: string;
  title: string;
  cover_seed: string;
  cover_palette: number;
  artist_name: string;
  artist_handle: string;
  artist_palette: number;
  views: number;
  prev_views: number;
}

/** Real 7-day play counts. Returns null when unavailable so callers can fall back honestly. */
export async function weeklyPulse(limit = 5): Promise<WeeklyPulseRow[] | null> {
  try {
    const base = SUPABASE_URL.replace(/\/+$/, "");
    const res = await fetch(`${base}/rest/v1/rpc/get_weekly_pulse`, {
      method: "POST",
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
        Accept: "application/json",
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ p_limit: limit }),
      cache: "no-store"
    });
    if (!res.ok) return null;
    const rows = await res.json();
    if (!Array.isArray(rows) || rows.length === 0) return null;
    return rows as WeeklyPulseRow[];
  } catch {
    return null;
  }
}