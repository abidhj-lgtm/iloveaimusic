"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { 
  BarChart3, Loader2, Play, Heart, MessageCircle, Disc3, Download, 
  Headphones, Shield, Eye, Users, TrendingUp, ArrowUpRight, ArrowDownRight 
} from "lucide-react";
import { useStore } from "@/lib/store";
import { formatCount } from "@/lib/utils";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import type { ComparisonMode } from "@/lib/analytics";

interface MetricData {
  current: number;
  previous: number;
  changePct: number;
}

interface TopTrack {
  id: string;
  title: string;
  plays: number;
  views: number;
  unique: number;
  conversionRate: string;
  prevViews: number;
  growthPct: number;
}

interface TrendPoint {
  date: string;
  views: number;
  unique: number;
  new: number;
}

interface AnalyticsData {
  range: { from: string; to: string; label: string };
  comparison: { from: string; to: string } | null;
  summary: {
    profileViews: MetricData;
    profileUnique: MetricData;
    profileNew: MetricData;
    totalTrackViews: MetricData;
    totalTracks: number;
  };
  topTracks: TopTrack[];
  trend: TrendPoint[];
}

export default function AnalyticsPage() {
  const { currentUser } = useStore();
  const [preset, setPreset] = useState("last30");
  const [compare, setCompare] = useState<ComparisonMode>("previous");
  const [customRange, setCustomRange] = useState<{ from: string; to: string } | null>(null);
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isStaff, setIsStaff] = useState(false);

  useEffect(() => {
    if (!currentUser) { setIsStaff(false); return; }
    let alive = true;
    fetch("/api/admin/me", { credentials: "same-origin", cache: "no-store" })
      .then((r) => r.json())
      .then((d) => { if (alive) setIsStaff(!!d?.isAdmin); })
      .catch(() => { if (alive) setIsStaff(false); });
    return () => { alive = false; };
  }, [currentUser]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      params.set("compare", compare);
      if (customRange) {
        params.set("from", customRange.from);
        params.set("to", customRange.to);
      } else {
        params.set("preset", preset);
      }
      const res = await fetch(`/api/analytics/creator?${params.toString()}`, { credentials: "same-origin", cache: "no-store" });
      const d = await res.json().catch(() => ({}));
      if (d?.ok) setData(d);
      else setError(d?.error ?? "Could not load analytics.");
    } catch {
      setError("Network error.");
    }
    setLoading(false);
  }, [preset, compare, customRange]);

  useEffect(() => { if (currentUser) void load(); }, [currentUser, load]);

  if (!currentUser) {
    return (
      <div className="empty">
        <div className="empty-icon"><BarChart3 size={30} /></div>
        <h3>Log in to see your analytics</h3>
        <p>Plays, loves and your top tracks, all in one place.</p>
      </div>
    );
  }

  const fmt = (n: number) => formatCount(n);
  const pct = (n: number) => {
    if (n === 0) return { label: "—", tone: "neutral" as const };
    const sign = n > 0 ? "+" : "";
    const tone = n > 0 ? "up" as const : "down" as const;
    return { label: `${sign}${n.toFixed(1)}%`, tone };
  };

  return (
    <div className="an-page">
      <div className="page-head">
        <div>
          <h1 className="page-title">Creator analytics</h1>
          <p className="page-sub">
            How your music is landing.
            {data?.comparison && (
              <span className="ml-2 text-[#fbbf24] font-semibold">
                Comparing {data.range.label} vs {data.comparison.from} to {data.comparison.to}
              </span>
            )}
          </p>
        </div>
        <div className="an-range" style={{ alignItems: "center" }}>
          <DateRangePicker
            preset={preset}
            compare={compare}
            onPresetChange={(p) => { setPreset(p); setCustomRange(null); }}
            onCompareChange={setCompare}
            onCustomRange={(from, to) => { setCustomRange({ from, to }); setPreset("custom"); }}
          />
          <button 
            type="button" 
            className="btn btn-ghost btn-sm" 
            onClick={() => window.open(`/api/analytics/user/export?days=30`, "_blank")}
            title="Download CSV"
          >
            <Download size={15} /> Export CSV
          </button>
          {isStaff && (
            <Link href="/admin" className="btn btn-brand btn-sm" title="Open the staff console">
              <Shield size={15} /> Staff console
            </Link>
          )}
        </div>
      </div>

      {loading && !data ? (
        <div className="pl-loading big"><Loader2 size={22} className="spin" /> Crunching the numbers…</div>
      ) : error ? (
        <div className="an-panel" style={{ textAlign: "center", padding: "40px 20px" }}>
          <p style={{ color: "var(--red)", marginBottom: "16px" }}>{error}</p>
          <button onClick={load} className="btn btn-brand btn-sm">Try again</button>
        </div>
      ) : data ? (
        <>
          {/* Summary Cards with Trend Indicators */}
          <div className="an-cards">
            <MetricCard
              icon={<Eye size={18} />}
              label="Profile Views"
              value={fmt(data.summary.profileViews.current)}
              metric={data.summary.profileViews}
              tone="violet"
            />
            <MetricCard
              icon={<Users size={18} />}
              label="Unique Visitors"
              value={fmt(data.summary.profileUnique.current)}
              metric={data.summary.profileUnique}
              tone="cyan"
            />
            <MetricCard
              icon={<TrendingUp size={18} />}
              label="Track Views"
              value={fmt(data.summary.totalTrackViews.current)}
              metric={data.summary.totalTrackViews}
              tone="magenta"
            />
            <MetricCard
              icon={<Disc3 size={18} />}
              label="Total Tracks"
              value={fmt(data.summary.totalTracks)}
              metric={null}
              tone="amber"
            />
          </div>

          {/* Traffic Trend Chart */}
          {data.trend.length > 0 && (
            <section className="an-panel">
              <h2 className="an-panel-title">Traffic trend · {data.range.label}</h2>
              <div className="an-chart" role="img" aria-label="Bar chart of daily views">
                {(() => {
                  const maxViews = Math.max(1, ...data.trend.map((p) => p.views));
                  return data.trend.map((p) => (
                    <div key={p.date} className="an-bar-col" title={`${p.date}: ${p.views} views · ${p.unique} unique`}>
                      <div className="an-bar an-bar-traffic" style={{ height: `${Math.max(4, (p.views / maxViews) * 100)}%` }} />
                    </div>
                  ));
                })()}
              </div>
            </section>
          )}

          {/* Top Tracks Table with Growth */}
          <section className="an-panel">
            <h2 className="an-panel-title">Top tracks · {data.range.label}</h2>
            {data.topTracks.length === 0 ? (
              <p className="an-nodata">No track views in this period yet. Share your music and watch this fill in.</p>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
                  <thead>
                    <tr style={{ borderBottom: "1px solid #2c2447", textAlign: "left" }}>
                      <th style={{ padding: "10px 8px", color: "#7a6f9c", fontSize: "10px", textTransform: "uppercase", letterSpacing: "0.1em" }}>Track</th>
                      <th style={{ padding: "10px 8px", color: "#7a6f9c", fontSize: "10px", textTransform: "uppercase", letterSpacing: "0.1em", textAlign: "right" }}>Views</th>
                      <th style={{ padding: "10px 8px", color: "#7a6f9c", fontSize: "10px", textTransform: "uppercase", letterSpacing: "0.1em", textAlign: "right" }}>Plays</th>
                      <th style={{ padding: "10px 8px", color: "#7a6f9c", fontSize: "10px", textTransform: "uppercase", letterSpacing: "0.1em", textAlign: "right" }}>Conv.</th>
                      <th style={{ padding: "10px 8px", color: "#7a6f9c", fontSize: "10px", textTransform: "uppercase", letterSpacing: "0.1em", textAlign: "right" }}>Growth</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.topTracks.map((t) => {
                      const g = t.growthPct;
                      const tone = g > 0 ? "up" : g < 0 ? "down" : "neutral";
                      return (
                        <tr key={t.id} style={{ borderBottom: "1px solid rgba(44,36,71,0.5)" }}>
                          <td style={{ padding: "12px 8px" }}>
                            <Link href={`/track/${t.id}`} style={{ color: "#f3eeff", fontWeight: 600, textDecoration: "none" }}>
                              {t.title}
                            </Link>
                          </td>
                          <td style={{ padding: "12px 8px", textAlign: "right", color: "#a99ec9", fontVariantNumeric: "tabular-nums" }}>
                            {fmt(t.views)}
                          </td>
                          <td style={{ padding: "12px 8px", textAlign: "right", color: "#a99ec9", fontVariantNumeric: "tabular-nums" }}>
                            {fmt(t.plays)}
                          </td>
                          <td style={{ padding: "12px 8px", textAlign: "right" }}>
                            <span style={{ padding: "2px 8px", borderRadius: "99px", background: "rgba(139,92,246,0.15)", color: "#c4b5fd", fontSize: "11px", fontWeight: 700 }}>
                              {t.conversionRate}
                            </span>
                          </td>
                          <td style={{ padding: "12px 8px", textAlign: "right" }}>
                            {compare !== "none" ? (
                              <span style={{
                                display: "inline-flex", alignItems: "center", gap: "3px",
                                padding: "3px 9px", borderRadius: "99px", fontSize: "11px", fontWeight: 800,
                                background: tone === "up" ? "rgba(163,230,53,.18)" : tone === "down" ? "rgba(251,113,133,.18)" : "rgba(169,159,208,.12)",
                                color: tone === "up" ? "#bef264" : tone === "down" ? "#fda4af" : "#a99ec9",
                                border: `1px solid ${tone === "up" ? "rgba(163,230,53,.35)" : tone === "down" ? "rgba(251,113,133,.35)" : "#2c2447"}`
                              }}>
                                {g > 0 ? <ArrowUpRight size={11} /> : g < 0 ? <ArrowDownRight size={11} /> : null}
                                {g > 0 ? "+" : ""}{g.toFixed(1)}%
                              </span>
                            ) : (
                              <span style={{ color: "#7a6f9c", fontSize: "11px" }}>—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}

function MetricCard({ icon, label, value, metric, tone }: {
  icon: React.ReactNode;
  label: string;
  value: string;
  metric: MetricData | null;
  tone: "violet" | "cyan" | "magenta" | "amber";
}) {
  const toneColors = {
    violet: { bg: "rgba(139,92,246,0.12)", border: "rgba(139,92,246,0.28)", color: "#c4b5fd" },
    cyan: { bg: "rgba(34,211,238,0.12)", border: "rgba(34,211,238,0.28)", color: "#67e8f9" },
    magenta: { bg: "rgba(236,72,153,0.12)", border: "rgba(236,72,153,0.28)", color: "#f9a8d4" },
    amber: { bg: "rgba(251,191,36,0.12)", border: "rgba(251,191,36,0.28)", color: "#fcd34d" }
  };
  const c = toneColors[tone];

  return (
    <div className="an-card" style={{ position: "relative", background: c.bg, borderColor: c.border }}>
      <div style={{ color: c.color }}>{icon}</div>
      <span className="an-card-num">{value}</span>
      <em>{label}</em>
      {metric && metric.changePct !== 0 && (
        <span style={{
          position: "absolute", top: "10px", right: "10px",
          display: "inline-flex", alignItems: "center", gap: "3px",
          padding: "2px 7px", borderRadius: "99px", fontSize: "10.5px", fontWeight: 800,
          background: metric.changePct > 0 ? "rgba(163,230,53,.18)" : "rgba(251,113,133,.18)",
          color: metric.changePct > 0 ? "#bef264" : "#fda4af",
          border: `1px solid ${metric.changePct > 0 ? "rgba(163,230,53,.35)" : "rgba(251,113,133,.35)"}`
        }}>
          {metric.changePct > 0 ? <ArrowUpRight size={10} /> : <ArrowDownRight size={10} />}
          {metric.changePct > 0 ? "+" : ""}{metric.changePct.toFixed(1)}%
        </span>
      )}
    </div>
  );
}