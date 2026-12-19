// src/server/analytics/digest.ts

import "server-only";
import { SUPABASE_URL, SUPABASE_KEY } from "../env";
import { reportError } from "../observability";
import type { Insight } from "../email/digest-types";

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
    if (!text) return null;
    return JSON.parse(text);
  } catch (err) {
    reportError(err, { route: `digest:${fn}` });
    return null;
  }
}

function generateInsights(comparison: any[], referrers: any[], countries: any[], topGrowing: any[]): Insight[] {
  const insights: Insight[] = [];
  const map = new Map(comparison.map((r: any) => [r.metric, r]));
  const views = map.get("total_views");
  const newVis = map.get("new_visitors");

  if (views && Math.abs(Number(views.change_pct)) >= 20) {
    const up = Number(views.change_pct) > 0;
    insights.push({
      kind: up ? "success" : "danger",
      title: up ? "Traffic is surging" : "Traffic is declining",
      detail: `Total views ${up ? "grew" : "dropped"} ${Math.abs(Number(views.change_pct))}% vs the previous week (${Number(views.current_value).toLocaleString()} vs ${Number(views.previous_value).toLocaleString()}).`
    });
  }

  if (newVis && Number(newVis.change_pct) <= -15) {
    insights.push({
      kind: "warning",
      title: "New visitors are falling",
      detail: `New visitor count dropped ${Math.abs(Number(newVis.change_pct))}%. Check acquisition channels and landing pages.`
    });
  }

  if (referrers.length > 0 && referrers[0].views > 50) {
    const top = referrers[0];
    insights.push({
      kind: "info",
      title: `Top traffic source: ${top.source}`,
      detail: `${Number(top.views).toLocaleString()} views from ${top.source}. Consider doubling down here.`
    });
  }

  if (countries.length > 0 && countries[0].views > 100) {
    insights.push({
      kind: "info",
      title: `Biggest audience: ${countries[0].country}`,
      detail: `${Number(countries[0].views).toLocaleString()} views from ${countries[0].country}.`
    });
  }

  if (topGrowing.length > 0 && Number(topGrowing[0].growth_pct) >= 50) {
    const t = topGrowing[0];
    insights.push({
      kind: "success",
      title: `Breakout track: "${t.title}"`,
      detail: `By ${t.artist_name} — up ${Number(t.growth_pct)}% this week. Consider featuring it.`
    });
  }

  return insights.slice(0, 5);
}

export interface DigestData {
  period: { from: string; to: string; days: number };
  summary: Record<string, { current: number; previous: number; changePct: number }>;
  insights: Insight[];
  topGrowing: any[];
  referrers: any[];
  countries: any[];
}

/** Generate the weekly digest data. Defaults to last 7 days. */
export async function generateDigest(days: number = 7): Promise<DigestData> {
  const to = new Date();
  const from = new Date(to.getTime() - days * 24 * 60 * 60 * 1000);

  const [comparison, referrers, countries, topGrowing] = await Promise.all([
    rpc("get_period_comparison", { p_from: from.toISOString(), p_to: to.toISOString() }),
    rpc("get_referrer_breakdown", { p_from: from.toISOString(), p_to: to.toISOString() }),
    rpc("get_country_breakdown", { p_from: from.toISOString(), p_to: to.toISOString() }),
    rpc("get_top_growing_tracks", { p_from: from.toISOString(), p_to: to.toISOString() })
  ]);

  const summary: Record<string, { current: number; previous: number; changePct: number }> = {};
  for (const r of comparison ?? []) {
    summary[r.metric] = {
      current: Number(r.current_value),
      previous: Number(r.previous_value),
      changePct: Number(r.change_pct)
    };
  }

  return {
    period: { from: from.toISOString(), to: to.toISOString(), days },
    summary,
    insights: generateInsights(comparison ?? [], referrers ?? [], countries ?? [], topGrowing ?? []),
    topGrowing: topGrowing ?? [],
    referrers: referrers ?? [],
    countries: countries ?? []
  };
}