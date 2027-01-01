"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  Shield, LayoutDashboard, Users, Music2, Flag, Settings, Search, RefreshCw, X, Check,
  Ban, BadgeCheck, Star, Trash2, EyeOff, Eye, RotateCcw, ExternalLink, Play, Heart,
  MessageCircle, Disc3, TrendingUp, Activity, Database, Megaphone, Bell, Loader2,
  AlertTriangle, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Bookmark,
  Plus, Minus, Lock, Home, UserPlus, Sparkles, Clock, Save, Inbox, Zap, ArrowLeft,
  Link2, Globe,
BarChart2,
Flame,
Mail
} from "lucide-react";
import { useStore, useToast } from "@/lib/store";
import { avatarUrl, coverUrl } from "@/lib/covers";
import { formatCount, timeAgo } from "@/lib/utils";
import { ConfirmDialog } from "@/components/ui";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { trackPath } from "@/lib/slugs";
import { useLivePolling } from "./use-live-polling";

/* ══════════════ types ══════════════ */

type Role = "user" | "moderator" | "admin";
type Tab = "overview" | "creators" | "tracks" | "profileviews" | "reports" | "insights" | "system" | "pulse" | "challenges";

interface Stats { tracks: number; live: number; hidden: number; deleted: number; plays: number; likes: number; comments: number }
interface Creator {
  id: string; publicId: string; name: string; handle: string; email: string;
  verified: boolean; provider: string; bio: string; avatarPalette: number;
  role: Role; isOfficial: boolean; suspended: boolean; suspendedAt: string | null;
  createdAt: number; stats: Stats;
}
interface ATrack {
  id: string; publicId: string; title: string; userId: string;
  artistName: string; artistHandle: string; artistPalette: number;
  source: "upload" | "youtube" | "synth"; youtubeId: string | null;
  coverSeed: string; coverPalette: number; stylePrompt: string; background: string;
  instrumental: boolean; duration: number | null; plays: number; likes: number; comments: number;
  state: "live" | "hidden" | "deleted"; visibility: string; status: string;
  createdAt: number; updatedAt: number | null;
}
interface Overview {
  totals: {
    creators: number; admins: number; official: number; suspended: number; unverified: number;
    tracks: number; live: number; hidden: number; deleted: number;
plays: number; likes: number; comments: number;
trackPageViews: number;
profileViews: number;
creatorsToday: number; tracksToday: number;
totalVisitors: number;
  };
  series: { day: string; signups: number; uploads: number }[];
  sources: { key: string; label: string; count: number }[];
  topCreators: Creator[];
  recentTracks: ATrack[];
  reports: { pending: number; total: number };
}
interface ActivityItem { kind: string; label: string; at: number; href: string }
interface ReportRow { id: string; status?: string; reason?: string; details?: string; created_at?: string; track_id?: string | null; comment_id?: string | null; target_label?: string | null }
interface SavedView { id: string; name: string; tab: Tab; q: string; filter: string; sort: string; source?: string }

/* ══════════════ helpers ══════════════ */

async function jget(url: string) {
  try {
    const res = await fetch(url, { credentials: "same-origin", cache: "no-store" });
    const d = await res.json().catch(() => ({}));
    return { ok: res.ok && d?.ok !== false, status: res.status, ...d };
  } catch { return { ok: false, status: 0, error: "Network unreachable." }; }
}
async function jsend(url: string, method: "POST" | "PATCH", body: unknown) {
  try {
    const res = await fetch(url, {
      method, credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    const d = await res.json().catch(() => ({}));
    return { ok: res.ok && d?.ok !== false, status: res.status, ...d };
  } catch { return { ok: false, status: 0, error: "Network unreachable." }; }
}

const VIEWS_KEY = "iloveai:admin:views";
const loadViews = (): SavedView[] => {
  if (typeof window === "undefined") return [];
  try { return JSON.parse(localStorage.getItem(VIEWS_KEY) ?? "[]"); } catch { return []; }
};
const storeViews = (v: SavedView[]) => { try { localStorage.setItem(VIEWS_KEY, JSON.stringify(v.slice(0, 24))); } catch { /* quota */ } };

const SOURCE_TONE: Record<string, string> = { upload: "var(--lime)", synth: "var(--violet)", youtube: "var(--red)" };
const nf = (n: number) => formatCount(Number.isFinite(n) ? n : 0);
const dayLabel = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString("en", { month: "short", day: "numeric" });
const presetToDays = (p: string) => {
  switch (p) {
    case "last7": return 7;
    case "last30": return 30;
    case "last90": return 90;
    case "last365": return 365;
    default: return 30;
  }
};

/* ══════════════ finish-rate dashboard ══════════════ */
function FinishRateDashboard({ days }: { days?: number }) {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [windowDays, setWindowDays] = useState(days ?? 30);

  // Follow the Decision Center preset; useState alone never re-reads its initial value.
  useEffect(() => { if (days != null) setWindowDays(days); }, [days]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/finish-rates?days=${windowDays}&limit=100`, { cache: "no-store" });
      const d = await res.json();
      if (d?.ok) setRows(d.rows ?? []);
      else setError(d?.error ?? "Could not load finish rates.");
    } catch {
      setError("Network error.");
    }
    setLoading(false);
  }, [windowDays]);

  const { live, setLive, lastUpdated } = useLivePolling(load, 15000);

  if (loading && rows.length === 0) return <SkelRows n={8} />;

  if (error) return (
    <Empty
      icon={<AlertTriangle size={24} />}
      title="Finish-rate unavailable"
      body={error}
      actions={<button className="adm-btn primary" onClick={load}><RefreshCw size={14} /> Retry</button>}
    />
  );

  if (rows.length === 0) {
    return (
      <section className="adm-panel">
        <div className="adm-panel-head">
          <h2 className="adm-panel-title"><Activity size={16} /> Finish-rate funnel</h2>
          <span className="adm-panel-note">last {windowDays} days</span>
        </div>
        <Empty
          icon={<BarChart2 size={24} />}
          title="No finish data yet"
          body="Finish-rate events appear as listeners play tracks past 25%. Play a track through and refresh."
        />
      </section>
    );
  }

  const totalPlays = rows.reduce((a, r) => a + Number(r.total_plays ?? 0), 0);
  const totalViews = rows.reduce((a, r) => a + Number(r.page_views ?? 0), 0);
  const totalFinish = rows.reduce((a, r) => a + Number(r.reached_100 ?? 0), 0);
  // Milestones are windowed, so the honest denominator is windowed page views.
  const platformFinishPct = totalViews > 0 ? (100 * totalFinish / totalViews).toFixed(1) : "0.0";
  const strongTracks = rows.filter((r) => Number(r.finish_rate_pct ?? 0) >= 50).length;

  return (
    <section className="adm-panel">
      <div className="adm-panel-head">
        <h2 className="adm-panel-title"><Activity size={16} /> Finish-rate funnel</h2>
        <div className="adm-head-right" style={{ gap: 8 }}>
          <div className="adm-range" role="group" aria-label="Window">
            {[7, 30, 90].map((d) => (
              <button
                key={d}
                className={`adm-range-btn${windowDays === d ? " on" : ""}`}
                onClick={() => setWindowDays(d)}
              >
                {d}d
              </button>
            ))}
          </div>
          <button className="adm-btn" onClick={load}><RefreshCw size={14} /> Refresh</button>
        </div>
      </div>

      <div className="adm-stats" style={{ gridTemplateColumns: "repeat(4, 1fr)", marginBottom: 16 }}>
        <div className="adm-mini-stat" style={{ borderColor: "var(--cyan)", background: "rgba(34,211,238,0.08)" }}>
          <b style={{ color: "var(--cyan)" }}>{nf(totalPlays)}</b><em>Plays · lifetime</em>
        </div>
        <div className="adm-mini-stat" style={{ borderColor: "var(--lime)", background: "rgba(163,230,53,0.08)" }}>
          <b style={{ color: "var(--lime)" }}>{platformFinishPct}%</b><em>Finished / page view</em>
        </div>
        <div className="adm-mini-stat">
          <b>{nf(totalViews)}</b><em>Page views · {windowDays}d</em>
        </div>
        <div className="adm-mini-stat">
          <b>{nf(strongTracks)}</b><em>Tracks ≥50% finish</em>
        </div>
      </div>

      <div className="adm-funnel-legend">
        <span><i style={{ background: "var(--cyan)" }} /> reached 25%</span>
        <span><i style={{ background: "var(--violet)" }} /> reached 50%</span>
        <span><i style={{ background: "var(--magenta)" }} /> reached 75%</span>
        <span><i style={{ background: "var(--lime)" }} /> finished 100%</span>
        <em>Finish = finished ÷ page views in window</em>
      </div>

      <div className="adm-table-wrap adm-finish-wrap" style={{ border: "none", background: "transparent" }}>
        <table className="adm-table adm-finish-table">
          <thead>
            <tr>
              <th>Track</th>
              <th>Artist</th>
              <th style={{ textAlign: "right" }}>Plays / Views</th>
              <th>Funnel</th>
              <th style={{ textAlign: "right" }}>Finish</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const r25 = Number(r.reached_25 ?? 0);
              const r50 = Number(r.reached_50 ?? 0);
              const r75 = Number(r.reached_75 ?? 0);
              const r100 = Number(r.reached_100 ?? 0);
              const plays = Number(r.total_plays ?? 0);
              const views = Number(r.page_views ?? 0);
              const finishPct = Number(r.finish_rate_pct ?? 0);
              const tone = finishPct >= 60 ? "var(--lime)" : finishPct >= 30 ? "var(--amber)" : "var(--red)";
              const noMilestones = r25 + r50 + r75 + r100 === 0;
              const max = Math.max(r25, r50, r75, r100, 1);
              const steps = [
                { pct: 25, n: r25, hue: "var(--cyan)" },
                { pct: 50, n: r50, hue: "var(--violet)" },
                { pct: 75, n: r75, hue: "var(--magenta)" },
                { pct: 100, n: r100, hue: tone }
              ];
              return (
                <tr key={r.track_id}>
                  <td data-label="Track"><strong>{r.title}</strong></td>
                  <td data-label="Artist" style={{ color: "var(--muted)" }}>
                    <Link href={`/profile/${r.artist_handle}`} style={{ color: "inherit", textDecoration: "none" }}>
                      {r.artist_name}
                    </Link>
                  </td>
                  <td data-label="Plays / Views" className="adm-td-num">{nf(plays)} / {nf(views)}</td>
                  <td data-label="Funnel">
                    {noMilestones ? (
                      <div className="adm-funnel-none">
                        No milestones yet — <b>{nf(views)}</b> view{views === 1 ? "" : "s"}, <b>{nf(plays)}</b> play{plays === 1 ? "" : "s"}.
                        Bars fill once a listener passes 25% of the track.
                      </div>
                    ) : (
                      <div className="adm-funnel">
                        {steps.map((s) => (
                          <div
                            className="adm-funnel-rail"
                            key={s.pct}
                            title={`${s.n} listener${s.n === 1 ? "" : "s"} reached ${s.pct}%`}
                          >
                            <div className="adm-funnel-bar" style={{ width: `${(s.n / max) * 100}%`, background: s.hue }} />
                            <span className="adm-funnel-tag">{s.pct}%</span>
                            <b className="adm-funnel-n">{nf(s.n)}</b>
                          </div>
                        ))}
                      </div>
                    )}
                  </td>
                  <td data-label="Finish" className="adm-td-num">
                    <span
                      className="adm-finish-pill"
                      style={{
                        background: `color-mix(in srgb, ${tone} 18%, transparent)`,
                        color: tone,
                        borderColor: `color-mix(in srgb, ${tone} 40%, transparent)`
                      }}
                    >
                      {finishPct.toFixed(1)}%
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function CountUp({ value }: { value: number }) {
  const [n, setN] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    const start = performance.now();
    const a = from.current, b = value, dur = 620;
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / dur);
      const e = 1 - Math.pow(1 - p, 3);
      setN(Math.round(a + (b - a) * e));
      if (p < 1) raf = requestAnimationFrame(tick); else from.current = b;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <>{nf(n)}</>;
}

function Spark({ points, tone }: { points: number[]; tone: string }) {
  if (points.length < 2) return null;
  const max = Math.max(1, ...points);
  const w = 100, h = 26;
  const d = points.map((p, i) => `${(i / (points.length - 1)) * w},${h - (p / max) * (h - 3) - 1.5}`).join(" ");
  const id = `sp-${tone.replace(/[^a-z]/gi, "")}-${points.length}`;
  return (
    <svg className="adm-spark" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={tone} stopOpacity=".38" />
          <stop offset="100%" stopColor={tone} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={`0,${h} ${d} ${w},${h}`} fill={`url(#${id})`} />
      <polyline points={d} fill="none" stroke={tone} strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function StatTile({ icon, label, value, tone, foot, delta, spark, deltaLabel }: {
  icon: React.ReactNode; label: string; value: number; tone: string;
  foot?: string; delta?: number; spark?: number[]; deltaLabel?: string;
}) {
  return (
    <div className="adm-stat" style={{ ["--tone" as any]: tone }}>
      <div className="adm-stat-top">
        <span className="adm-stat-ico">{icon}</span>
        <span className="adm-stat-label">{label}</span>
      </div>
      <div className="adm-stat-num"><CountUp value={value} /></div>
      <div className="adm-stat-foot">
        {delta !== undefined && delta !== 0 && (
          <div className="adm-stat-delta" style={delta < 0 ? { color: "var(--red)" } : undefined}>
            {delta > 0 ? "+" : ""}{delta}{deltaLabel ?? " today"}
          </div>
        )}
        {foot && <div>{foot}</div>}
      </div>
      {spark && <Spark points={spark} tone={tone} />}
    </div>
  );
}

function Pill({ kind, children }: { kind: string; children: React.ReactNode }) {
  return <span className={`adm-pill ${kind}`}>{children}</span>;
}

function SourcePill({ source }: { source: string }) {
  const label = source === "youtube" ? "YouTube" : source === "synth" ? "Synth" : "Upload";
  return <Pill kind={source}>{label}</Pill>;
}

function RolePill({ c }: { c: Creator }) {
  if (c.suspended) return <Pill kind="suspended"><Ban size={10} /> Suspended</Pill>;
  if (c.role === "admin") return <Pill kind="admin"><Shield size={10} /> Admin</Pill>;
  if (c.role === "moderator") return <Pill kind="moderator"><Shield size={10} /> Mod</Pill>;
  if (c.isOfficial) return <Pill kind="official"><Star size={10} /> Official</Pill>;
  return <Pill kind="user">Creator</Pill>;
}

function Empty({ icon, title, body, actions }: { icon: React.ReactNode; title: string; body: string; actions?: React.ReactNode }) {
  return (
    <div className="adm-empty">
      <div className="adm-empty-ico">{icon}</div>
      <h3>{title}</h3>
      <p>{body}</p>
      {actions && <div className="adm-empty-actions">{actions}</div>}
    </div>
  );
}

function SkelRows({ n = 6 }: { n?: number }) {
  return <div>{Array.from({ length: n }).map((_, i) => <div key={i} className="adm-skel adm-skel-row" style={{ animationDelay: `${i * 70}ms` }} />)}</div>;
}

/* ══════════════ growth chart ══════════════ */

function GrowthChart({ series }: { series: { day: string; signups: number; uploads: number }[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const W = 720, H = 264, PL = 40, PR = 14, PT = 16, PB = 58;
  const iw = W - PL - PR, ih = H - PT - PB;
  const max = Math.max(2, ...series.map((s) => Math.max(s.signups, s.uploads)));
  const ticks = 4;

  const x = (i: number) => PL + (series.length <= 1 ? iw / 2 : (i / (series.length - 1)) * iw);
  const y = (v: number) => PT + ih - (v / max) * ih;

  const line = (key: "signups" | "uploads") => series.map((s, i) => `${x(i)},${y(s[key])}`).join(" ");
  const area = (key: "signups" | "uploads") => `${PL},${PT + ih} ${line(key)} ${x(series.length - 1)},${PT + ih}`;

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    const i = Math.round(((px - PL) / iw) * (series.length - 1));
    setHover(Math.max(0, Math.min(series.length - 1, i)));
  };

  const h = hover != null ? series[hover] : null;

  return (
    <div className="adm-chart-wrap" ref={wrap}>
      <svg
        className="adm-chart" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none"
        onPointerMove={onMove} onPointerLeave={() => setHover(null)}
        role="img" aria-label="Signups and uploads over the last 30 days"
      >
        <defs>
          <linearGradient id="gSign" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#22d3ee" stopOpacity=".42" /><stop offset="100%" stopColor="#22d3ee" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="gUp" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ec4899" stopOpacity=".40" /><stop offset="100%" stopColor="#ec4899" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="gStroke" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#8b5cf6" /><stop offset="100%" stopColor="#ec4899" />
          </linearGradient>
        </defs>

        {Array.from({ length: ticks + 1 }).map((_, i) => {
          const v = (max / ticks) * i, yy = y(v);
          return (
            <g key={i}>
              <line x1={PL} y1={yy} x2={W - PR} y2={yy} stroke="#2c2447" strokeWidth="1" strokeDasharray={i === 0 ? "0" : "3 5"} />
              <text x={PL - 8} y={yy + 3.5} textAnchor="end" fontSize="9.5" fill="#7a6f9c" fontWeight="700">{Math.round(v)}</text>
            </g>
          );
        })}

        <polygon points={area("signups")} fill="url(#gSign)" />
        <polygon points={area("uploads")} fill="url(#gUp)" />
        <polyline points={line("signups")} fill="none" stroke="#22d3ee" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        <polyline points={line("uploads")} fill="none" stroke="url(#gStroke)" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />

{series.map((s, i) => (
<text
key={s.day}
x={x(i)}
y={H - PB + 26}
textAnchor="end"
fontSize="8.5"
fill="#7a6f9c"
fontWeight="700"
transform={`rotate(-45 ${x(i)} ${H - PB + 26})`}
>{dayLabel(s.day)}</text>
))}

        {hover != null && (
          <g>
            <line x1={x(hover)} y1={PT} x2={x(hover)} y2={PT + ih} stroke="#fbbf24" strokeWidth="1" strokeDasharray="3 3" />
            <circle cx={x(hover)} cy={y(series[hover].signups)} r="4.5" fill="#22d3ee" stroke="#06040d" strokeWidth="2" />
            <circle cx={x(hover)} cy={y(series[hover].uploads)} r="4.5" fill="#ec4899" stroke="#06040d" strokeWidth="2" />
          </g>
        )}
      </svg>

      {h && hover != null && (
        <div className="adm-tip" style={{ left: `${(x(hover) / W) * 100}%`, top: `${(Math.min(y(h.signups), y(h.uploads)) / H) * 100}%` }}>
          <b>{dayLabel(h.day)}</b>
          <u><i style={{ background: "#22d3ee" }} /> {h.signups} signup{h.signups === 1 ? "" : "s"}</u>
          <u><i style={{ background: "#ec4899" }} /> {h.uploads} upload{h.uploads === 1 ? "" : "s"}</u>
        </div>
      )}

      <div className="adm-legend">
        <span><i style={{ background: "#22d3ee" }} /> New creators</span>
        <span><i style={{ background: "linear-gradient(90deg,#8b5cf6,#ec4899)" }} /> Tracks published</span>
        <span><i style={{ background: "#fbbf24" }} /> Hover for a day</span>
      </div>
    </div>
  );
}

/* ══════════════ source donut ══════════════ */

function SourceDonut({ sources, total, caption = "LIVE" }: {
  sources: { key: string; label: string; count: number }[];
  total?: number; caption?: string;
}) {
  const sum = sources.reduce((a, s) => a + s.count, 0);
  const center = total ?? sum;
  const R = 54, C = 2 * Math.PI * R;
  let acc = 0;
  return (
    <div className="adm-donut-row">
      <svg className="adm-donut" viewBox="0 0 140 140" role="img" aria-label={`Live track source split — ${center} live tracks`}>
        <circle cx="70" cy="70" r={R} fill="none" stroke="#241d3f" strokeWidth="17" />
        {sum > 0 && sources.map((s) => {
          const frac = s.count / sum;
          const dash = frac * C;
          const el = (
            <circle
              key={s.key} cx="70" cy="70" r={R} fill="none"
              stroke={SOURCE_TONE[s.key] ?? "#8b5cf6"} strokeWidth="17"
              strokeDasharray={`${dash} ${C - dash}`} strokeDashoffset={-acc}
              transform="rotate(-90 70 70)" strokeLinecap="butt"
            />
          );
          acc += dash;
          return el;
        })}
        <text x="70" y="66" textAnchor="middle" fontSize="24" fontWeight="800" fill="#f3eeff">{nf(center)}</text>
        <text x="70" y="83" textAnchor="middle" fontSize="9" fontWeight="800" fill="#7a6f9c" letterSpacing="1.4">{caption}</text>
      </svg>
      <div className="adm-donut-legend">
        {sources.length === 0 ? (
          <div style={{ fontSize: 12.5, color: "var(--faint)" }}>Nothing is live yet. Publish a track to fill this ring.</div>
        ) : sources.map((s) => (
          <div key={s.key}>
            <i style={{ background: SOURCE_TONE[s.key] ?? "#8b5cf6" }} />
            {s.label}
            <b>{nf(s.count)}</b>
            <em>{sum ? Math.round((s.count / sum) * 100) : 0}%</em>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ══════════════ saved views ══════════════ */

function ViewsMenu({ tab, current, onApply }: {
  tab: Tab; current: { q: string; filter: string; sort: string; source?: string };
  onApply: (v: SavedView) => void;
}) {
  const [open, setOpen] = useState(false);
  const [views, setViews] = useState<SavedView[]>([]);
  const [name, setName] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const toast = useToast();

  useEffect(() => { setViews(loadViews()); }, []);
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", down); document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", down); document.removeEventListener("keydown", key); };
  }, [open]);

  const mine = views.filter((v) => v.tab === tab);

  const save = () => {
    const n = name.trim();
    if (!n) { toast.push({ kind: "err", msg: "Give the view a name first." }); return; }
    const v: SavedView = { id: `${Date.now()}`, name: n.slice(0, 40), tab, ...current };
    const next = [v, ...views];
    setViews(next); storeViews(next); setName("");
    toast.push({ kind: "ok", msg: `View “${n}” saved.` });
  };
  const remove = (id: string) => {
    const next = views.filter((v) => v.id !== id);
    setViews(next); storeViews(next);
  };

  return (
    <div className="adm-views" ref={box}>
      <button className={`adm-btn${open ? " primary" : ""}`} onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <Bookmark size={14} /> Views {mine.length > 0 && <b>({mine.length})</b>}
      </button>
      {open && (
        <div className="adm-views-pop">
          <div className="adm-label">Save current filters</div>
          <div style={{ display: "flex", gap: 6, marginBottom: 10 }}>
            <input className="adm-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Suspended w/ tracks" maxLength={40}
              onKeyDown={(e) => { if (e.key === "Enter") save(); }} />
            <button className="adm-btn primary" onClick={save} aria-label="Save view"><Save size={14} /></button>
          </div>
          <div className="adm-label">Saved</div>
          {mine.length === 0 ? (
            <div className="adm-views-empty">No saved views for this tab yet.</div>
          ) : mine.map((v) => (
            <div className="adm-view-row" key={v.id}>
              <button onClick={() => { onApply(v); setOpen(false); }}>{v.name}</button>
              <button className="adm-mini danger" onClick={() => remove(v.id)} aria-label={`Delete view ${v.name}`}><Trash2 size={12} /></button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ══════════════ pager ══════════════ */

function Pager({ page, perPage, total, hasMore, onPage, onPerPage }: {
  page: number; perPage: number; total: number; hasMore: boolean;
  onPage: (p: number) => void; onPerPage: (n: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / perPage));
  const from = total === 0 ? 0 : (page - 1) * perPage + 1;
  const to = Math.min(total, page * perPage);
  return (
    <div className="adm-pager">
      <span className="adm-pager-info"><b>{from}–{to}</b> of <b>{nf(total)}</b></span>
      <select className="adm-select" value={perPage} onChange={(e) => onPerPage(Number(e.target.value))} aria-label="Rows per page">
        {[10, 25, 50, 100].map((n) => <option key={n} value={n}>{n} / page</option>)}
      </select>
      <div className="adm-pager-btns">
        <button className="adm-mini" onClick={() => onPage(1)} disabled={page <= 1} aria-label="First page"><ChevronsLeft size={14} /></button>
        <button className="adm-mini" onClick={() => onPage(page - 1)} disabled={page <= 1} aria-label="Previous page"><ChevronLeft size={14} /></button>
        <span className="adm-page-num">{page} / {pages}</span>
        <button className="adm-mini" onClick={() => onPage(page + 1)} disabled={!hasMore} aria-label="Next page"><ChevronRight size={14} /></button>
        <button className="adm-mini" onClick={() => onPage(pages)} disabled={page >= pages} aria-label="Last page"><ChevronsRight size={14} /></button>
      </div>
    </div>
  );
}

/* ══════════════ creator drawer ══════════════ */

function CreatorDrawer({ id, canDestroy, onClose, onCreatorAction, onTrackAction }: {
  id: string; canDestroy: boolean; onClose: () => void;
  onCreatorAction: (c: Creator, action: string) => void;
  onTrackAction: (t: ATrack, action: string) => void;
}) {
  const [data, setData] = useState<{ creator: Creator; tracks: ATrack[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setErr("");
    const d = await jget(`/api/admin/creators/${encodeURIComponent(id)}`);
    if (d.ok) setData({ creator: d.creator, tracks: d.tracks ?? [] });
    else setErr(d.error ?? "Could not load this creator.");
    setLoading(false);
  }, [id]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", key);
    const prev = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", key); document.body.style.overflow = prev; };
  }, [onClose]);

  const c = data?.creator;

  return (
    <>
      <div className="adm-scrim" onMouseDown={onClose} />
      <aside className="adm-drawer" role="dialog" aria-modal="true" aria-label="Creator detail">
        <div className="adm-drawer-head">
          {c ? (
            <div className="adm-detail-hero">
              <img src={avatarUrl(c.name, c.avatarPalette)} alt="" />
              <div style={{ minWidth: 0 }}>
                <h3>
                  {c.name}
                  {c.verified && <BadgeCheck size={15} color="var(--cyan)" />}
                  {c.isOfficial && <Star size={14} color="var(--amber)" fill="var(--amber)" />}
                </h3>
                <p>@{c.handle} · joined {timeAgo(c.createdAt)}</p>
                <div style={{ marginTop: 6 }}><RolePill c={c} /></div>
              </div>
            </div>
          ) : <div className="adm-detail-hero"><h3>{loading ? "Loading creator…" : "Creator"}</h3></div>}
          <button className="adm-icon" onClick={onClose} aria-label="Close panel"><X size={16} /></button>
        </div>

        <div className="adm-drawer-body">
          {loading ? <SkelRows n={5} /> : err ? (
            <Empty icon={<AlertTriangle size={24} />} title="Could not load" body={err}
              actions={<button className="adm-btn primary" onClick={load}><RefreshCw size={14} /> Retry</button>} />
          ) : c && data ? (
            <>
              <div className="adm-mini-stats">
                <div className="adm-mini-stat"><b>{nf(c.stats.tracks)}</b><em>Tracks</em></div>
                <div className="adm-mini-stat"><b>{nf(c.stats.plays)}</b><em>Plays</em></div>
                <div className="adm-mini-stat"><b>{nf(c.stats.likes)}</b><em>Loves</em></div>
                <div className="adm-mini-stat"><b>{nf(c.stats.comments)}</b><em>Comments</em></div>
              </div>

              <dl className="adm-kv">
                <dt>Email</dt><dd>{c.email || <span style={{ color: "var(--faint)" }}>not on file</span>}</dd>
                <dt>Sign-in</dt><dd style={{ textTransform: "capitalize" }}>{c.provider}</dd>
                <dt>Verified</dt><dd>{c.verified ? "Yes" : "No"}</dd>
                <dt>Public ID</dt><dd style={{ fontFamily: "ui-monospace, monospace", fontSize: 11 }}>{c.publicId}</dd>
                <dt>Standing</dt><dd>{c.suspended ? `Suspended ${c.suspendedAt ? timeAgo(Date.parse(c.suspendedAt)) : ""}` : "Active"}</dd>
                <dt>Visibility</dt><dd>{c.stats.live} live · {c.stats.hidden} hidden · {c.stats.deleted} deleted</dd>
                {c.bio && <><dt>Bio</dt><dd>{c.bio}</dd></>}
              </dl>

              <h4 className="adm-sect-title"><Music2 size={13} /> Catalog <b>{data.tracks.length}</b></h4>
              {data.tracks.length === 0 ? (
                <div className="adm-views-empty" style={{ padding: 18 }}>This creator has not published anything yet.</div>
              ) : data.tracks.map((t) => (
                <div className="adm-dtrack" key={t.id}>
                  <img src={coverUrl(t.coverSeed, t.coverPalette)} alt="" />
                  <div className="adm-dtrack-txt">
                    <strong>{t.title}</strong>
                    <div className="adm-dtrack-meta">
                      <SourcePill source={t.source} />
                      <Pill kind={t.state}>{t.state}</Pill>
                      <span><Play size={9} /> {nf(t.plays)}</span>
                      <span><Heart size={9} /> {nf(t.likes)}</span>
                      <span><MessageCircle size={9} /> {nf(t.comments)}</span>
                    </div>
                  </div>
                  <div className="adm-row-actions">
                    <Link className="adm-mini" href={`/${t.artistHandle}/${trackSlug(t.title)}`} target="_blank" aria-label="Open track"><ExternalLink size={12} /></Link>
                    {canDestroy && t.state !== "deleted" && (
                      <button className="adm-mini" onClick={() => onTrackAction(t, t.state === "hidden" ? "publish" : "hide")} aria-label={t.state === "hidden" ? "Publish" : "Hide"}>
                        {t.state === "hidden" ? <Eye size={12} /> : <EyeOff size={12} />}
                      </button>
                    )}
                    {canDestroy && (
                      <button className={`adm-mini ${t.state === "deleted" ? "good" : "danger"}`}
                        onClick={() => onTrackAction(t, t.state === "deleted" ? "restore" : "delete")}
                        aria-label={t.state === "deleted" ? "Restore" : "Delete"}>
                        {t.state === "deleted" ? <RotateCcw size={12} /> : <Trash2 size={12} />}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </>
          ) : null}
        </div>

        {c && (
          <div className="adm-drawer-foot">
            <Link className="adm-btn" href={`/profile/${c.handle}`} target="_blank"><ExternalLink size={13} /> Profile</Link>
            {canDestroy && (
              <>
                <button className={`adm-btn ${c.suspended ? "good" : "danger"}`} onClick={() => onCreatorAction(c, c.suspended ? "restore" : "suspend")}>
                  {c.suspended ? <><RotateCcw size={13} /> Reinstate</> : <><Ban size={13} /> Suspend</>}
                </button>
                <button className="adm-btn" onClick={() => onCreatorAction(c, c.verified ? "unverify" : "verify")}>
                  <BadgeCheck size={13} /> {c.verified ? "Unverify" : "Verify"}
                </button>
                <button className="adm-btn" onClick={() => onCreatorAction(c, c.isOfficial ? "unofficial" : "official")}>
                  <Star size={13} /> {c.isOfficial ? "Unmark official" : "Mark official"}
                </button>
                <button className="adm-btn" onClick={() => onCreatorAction(c, c.role === "user" ? "promote" : "demote")}>
                  <Shield size={13} /> {c.role === "user" ? "Make moderator" : "Remove staff"}
                </button>
              </>
            )}
          </div>
        )}
      </aside>
    </>
  );
}

/* ══════════════ track drawer ══════════════ */

function TrackDrawer({ track, canDestroy, onClose, onAction }: {
  track: ATrack; canDestroy: boolean; onClose: () => void; onAction: (t: ATrack, a: string) => void;
}) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", key);
    const prev = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", key); document.body.style.overflow = prev; };
  }, [onClose]);

  return (
    <>
      <div className="adm-scrim" onMouseDown={onClose} />
      <aside className="adm-drawer" role="dialog" aria-modal="true" aria-label="Track detail">
        <div className="adm-drawer-head">
          <div className="adm-detail-hero">
            <img src={coverUrl(track.coverSeed, track.coverPalette)} alt="" style={{ borderRadius: 12 }} />
            <div style={{ minWidth: 0 }}>
              <h3>{track.title}</h3>
              <p>{track.artistName} · @{track.artistHandle}</p>
              <div style={{ marginTop: 6, display: "flex", gap: 5, flexWrap: "wrap" }}>
                <SourcePill source={track.source} /><Pill kind={track.state}>{track.state}</Pill>
              </div>
            </div>
          </div>
          <button className="adm-icon" onClick={onClose} aria-label="Close panel"><X size={16} /></button>
        </div>

        <div className="adm-drawer-body">
          <div className="adm-mini-stats">
            <div className="adm-mini-stat"><b>{nf(track.plays)}</b><em>Plays</em></div>
            <div className="adm-mini-stat"><b>{nf(track.likes)}</b><em>Loves</em></div>
            <div className="adm-mini-stat"><b>{nf(track.comments)}</b><em>Comments</em></div>
            <div className="adm-mini-stat"><b>{track.instrumental ? "INST" : "VOC"}</b><em>Type</em></div>
          </div>

          <dl className="adm-kv">
            <dt>Published</dt><dd>{new Date(track.createdAt).toLocaleString("en", { dateStyle: "medium", timeStyle: "short" })}</dd>
            <dt>Updated</dt><dd>{track.updatedAt ? timeAgo(track.updatedAt) : "never"}</dd>
            <dt>Visibility</dt><dd>{track.visibility}</dd>
            <dt>Status</dt><dd>{track.status}</dd>
            <dt>Track ID</dt><dd style={{ fontFamily: "ui-monospace, monospace", fontSize: 11 }}>{track.publicId}</dd>
            {track.youtubeId && <><dt>YouTube</dt><dd><a href={`https://youtu.be/${track.youtubeId}`} target="_blank" rel="noreferrer">{track.youtubeId}</a></dd></>}
          </dl>

          {track.stylePrompt && (
            <>
              <h4 className="adm-sect-title"><Sparkles size={13} /> Style prompt</h4>
              <div className="adm-slow" style={{ marginBottom: 16 }}>{track.stylePrompt}</div>
            </>
          )}
          {track.background && (
            <>
              <h4 className="adm-sect-title"><MessageCircle size={13} /> Background</h4>
              <p style={{ fontSize: 12.5, color: "var(--muted)", lineHeight: 1.65, margin: 0 }}>{track.background}</p>
            </>
          )}
        </div>

        <div className="adm-drawer-foot">
          <Link className="adm-btn" href={`/${track.artistHandle}/${trackSlug(track.title)}`} target="_blank"><ExternalLink size={13} /> Open</Link>
          <Link className="adm-btn" href={`/profile/${track.artistHandle}`} target="_blank"><Users size={13} /> Artist</Link>
          {canDestroy && (
            <>
              {track.state !== "deleted" && (
                <button className="adm-btn" onClick={() => onAction(track, track.state === "hidden" ? "publish" : "hide")}>
                  {track.state === "hidden" ? <><Eye size={13} /> Publish</> : <><EyeOff size={13} /> Hide</>}
                </button>
              )}
              <button className={`adm-btn ${track.state === "deleted" ? "good" : "danger"}`}
                onClick={() => onAction(track, track.state === "deleted" ? "restore" : "delete")}>
                {track.state === "deleted" ? <><RotateCcw size={13} /> Restore</> : <><Trash2 size={13} /> Delete</>}
              </button>
            </>
          )}
        </div>
      </aside>
    </>
  );
}

/* ══════════════ system tab ══════════════ */

function SystemTab({ onBack }: { onBack: () => void }) {
  const toast = useToast();
  const [health, setHealth] = useState<any>(null);
  const [slow, setSlow] = useState<any>(null);
  const [days, setDays] = useState(30);
  const [busy, setBusy] = useState("");
  const [ann, setAnn] = useState({ title: "", body: "", link: "", expiresHours: 168 });
  const [result, setResult] = useState<{ kind: "ok" | "err"; msg: string } | null>(null);

  const loadHealth = useCallback(async () => {
    const [h, s] = await Promise.all([jget("/api/health"), jget("/api/admin/db-stats")]);
    setHealth(h); setSlow(s);
  }, []);
  useEffect(() => { void loadHealth(); }, [loadHealth]);

  const broadcast = async () => {
    if (!ann.title.trim() || !ann.body.trim()) { setResult({ kind: "err", msg: "Title and body are both required." }); return; }
    setBusy("ann"); setResult(null);
    const r = await jsend("/api/admin/announcements", "POST", {
      title: ann.title.trim(), body: ann.body.trim(),
      link: ann.link.trim() || null, expiresHours: ann.expiresHours
    });
    setBusy("");
    if (r.ok) {
      setResult({ kind: "ok", msg: `Announcement delivered to ${r.sent ?? 0} creator${r.sent === 1 ? "" : "s"}.` });
      setAnn({ title: "", body: "", link: "", expiresHours: 168 });
      toast.push({ kind: "ok", msg: "Announcement sent." });
    } else setResult({ kind: "err", msg: r.error ?? "Broadcast failed." });
  };

  const cleanup = async () => {
    setBusy("clean"); setResult(null);
    const r = await jsend(`/api/admin/notifications/cleanup?days=${days}`, "POST", {});
    setBusy("");
    if (r.ok) {
      setResult({ kind: "ok", msg: `Removed ${r.deleted ?? 0} notification${r.deleted === 1 ? "" : "s"} older than ${days} days.` });
      toast.push({ kind: "ok", msg: "Notification cleanup complete." });
    } else setResult({ kind: "err", msg: r.error ?? "Cleanup failed." });
  };

  const warnings: string[] = Array.isArray(health?.warnings) ? health.warnings : [];

  return (
    <>
      <div className="adm-head">
        <div>
          <h1 className="adm-h1">System <span>operations</span></h1>
          <p className="adm-sub">Broadcast to every creator, prune old notifications, and watch the database.</p>
        </div>
        <div className="adm-head-right">
          <button className="adm-btn" onClick={onBack}><ArrowLeft size={14} /> Back to overview</button>
          <button className="adm-btn" onClick={loadHealth}><RefreshCw size={14} /> Re-check</button>
        </div>
      </div>

      <div className="adm-sys-grid">
        <section className="adm-panel">
          <div className="adm-panel-head">
            <h2 className="adm-panel-title"><Megaphone size={16} /> Broadcast announcement</h2>
          </div>
          <div className="adm-field">
            <label className="adm-label" htmlFor="ann-t">Title</label>
            <input id="ann-t" className="adm-input" value={ann.title} maxLength={120}
              onChange={(e) => setAnn({ ...ann, title: e.target.value })} placeholder="New: playlist sharing is live" />
          </div>
          <div className="adm-field">
            <label className="adm-label" htmlFor="ann-b">Message</label>
            <textarea id="ann-b" className="adm-textarea" value={ann.body} maxLength={2000}
              onChange={(e) => setAnn({ ...ann, body: e.target.value })} placeholder="Tell every creator what changed and why it matters." />
            <div className="adm-hint">{ann.body.length} / 2000 characters · lands in every notification bell.</div>
          </div>
          <div className="adm-field">
            <label className="adm-label" htmlFor="ann-l">Link (optional)</label>
            <input id="ann-l" className="adm-input" value={ann.link}
              onChange={(e) => setAnn({ ...ann, link: e.target.value })} placeholder="https://iloveaimusic.com/discover" />
          </div>
          <div className="adm-field">
            <span className="adm-label">Expires after</span>
            <div className="adm-stepper">
              <button className="adm-mini" onClick={() => setAnn((a) => ({ ...a, expiresHours: Math.max(1, a.expiresHours - 24) }))} aria-label="Decrease"><Minus size={13} /></button>
              <b>{Math.round(ann.expiresHours / 24)}d</b>
              <button className="adm-mini" onClick={() => setAnn((a) => ({ ...a, expiresHours: Math.min(720, a.expiresHours + 24) }))} aria-label="Increase"><Plus size={13} /></button>
            </div>
          </div>
          <button className="adm-btn primary" onClick={broadcast} disabled={busy === "ann"}>
            {busy === "ann" ? <Loader2 size={14} className="adm-spin" /> : <Megaphone size={14} />} Send to all creators
          </button>
          {result && <div className={`adm-result ${result.kind}`}>{result.kind === "ok" ? <Check size={14} /> : <AlertTriangle size={14} />} {result.msg}</div>}
        </section>

        <section className="adm-panel">
          <div className="adm-panel-head">
            <h2 className="adm-panel-title"><Bell size={16} /> Notification retention</h2>
          </div>
          <p style={{ fontSize: 12.5, color: "var(--muted)", lineHeight: 1.6, margin: "0 0 14px" }}>
            Notifications older than the window below are permanently deleted. Run this monthly to keep the table lean.
          </p>
          <div className="adm-field">
            <span className="adm-label">Keep notifications for</span>
            <div className="adm-stepper">
              <button className="adm-mini" onClick={() => setDays((d) => Math.max(7, d - 7))} aria-label="Decrease days"><Minus size={13} /></button>
              <b>{days}d</b>
              <button className="adm-mini" onClick={() => setDays((d) => Math.min(365, d + 7))} aria-label="Increase days"><Plus size={13} /></button>
            </div>
            <div className="adm-hint">Minimum 7 days, maximum 365.</div>
          </div>
          <button className="adm-btn danger" onClick={cleanup} disabled={busy === "clean"}>
            {busy === "clean" ? <Loader2 size={14} className="adm-spin" /> : <Trash2 size={14} />} Prune older than {days} days
          </button>

          <div style={{ marginTop: 20 }}>
            <h4 className="adm-sect-title"><Activity size={13} /> Component health</h4>
            {!health ? <SkelRows n={3} /> : (
              <div className="adm-health">
                <div className="adm-health-row">
                  <Pill kind={health?.checks?.db?.ok ? "live" : "deleted"}>{health?.checks?.db?.ok ? "OK" : "DOWN"}</Pill>
                  <b>Database</b><span>{health?.checks?.db?.ms ?? 0} ms</span>
                </div>
                <div className="adm-health-row">
                  <Pill kind={health?.checks?.redis?.ok ? "live" : "hidden"}>{health?.checks?.redis?.ok ? "OK" : "LOCAL"}</Pill>
                  <b>Rate limiter</b><span>{health?.rateLimit ?? "—"}</span>
                </div>
                <div className="adm-health-row">
                  <Pill kind={health?.email === "resend" ? "live" : "hidden"}>{health?.email === "resend" ? "LIVE" : "DEV"}</Pill>
                  <b>Email</b><span>{health?.email ?? "—"}</span>
                </div>
                <div className="adm-health-row">
                  <Pill kind={health?.backups === "enabled" ? "live" : "hidden"}>{health?.backups === "enabled" ? "ON" : "OFF"}</Pill>
                  <b>Backups</b><span>{health?.backups ?? "—"}</span>
                </div>
              </div>
            )}
          </div>
        </section>

        <section className="adm-panel">
          <div className="adm-panel-head">
            <h2 className="adm-panel-title"><Database size={16} /> Slowest queries</h2>
            <span className="adm-panel-note">pg_stat_statements</span>
          </div>
          {!slow ? <SkelRows n={4} /> : !slow.available ? (
            <div className="adm-warn">
              <AlertTriangle size={15} />
              <span>Enable monitoring with <code>create extension if not exists pg_stat_statements;</code> then create the <code>get_slow_queries</code> function.</span>
            </div>
          ) : (slow.queries ?? []).length === 0 ? (
            <div className="adm-views-empty" style={{ padding: 18 }}>No query samples recorded yet.</div>
          ) : (slow.queries ?? []).slice(0, 6).map((q: any, i: number) => (
            <div className="adm-slow" key={i}>
              <b>{q.meanTimeMs ?? q.mean_time_ms ?? 0} ms avg</b> · {q.calls ?? 0} calls<br />{q.query}
            </div>
          ))}
        </section>

        <section className="adm-panel">
          <div className="adm-panel-head">
            <h2 className="adm-panel-title"><AlertTriangle size={16} /> Configuration warnings</h2>
            <span className="adm-panel-note">{warnings.length}</span>
          </div>
          {!health ? <SkelRows n={3} /> : warnings.length === 0 ? (
            <div className="adm-result ok"><Check size={14} /> Every production switch is configured.</div>
          ) : warnings.map((w, i) => (
            <div className="adm-warn" key={i}><AlertTriangle size={15} /><span>{w}</span></div>
          ))}
          {health?.release && (
            <div className="adm-hint" style={{ marginTop: 12 }}>
              Release <code>{String(health.release).slice(0, 12)}</code> · {health.env}
            </div>
          )}
        </section>
      </div>
    </>
  );
}

/* ══════════════ weekly digest ══════════════ */
function DigestPanel() {
const toast = useToast();
const [busy, setBusy] = useState(false);
const [result, setResult] = useState<{ kind: "ok" | "err"; msg: string } | null>(null);
const send = async () => {
setBusy(true); setResult(null);
try {
const res = await fetch("/api/admin/digest/trigger", { method: "POST" });
const d = await res.json();
if (d?.ok) {
setResult({ kind: "ok", msg: `Digest sent to ${d.sent ?? 0} of ${d.total ?? 0} subscribers.` });
toast.push({ kind: "ok", msg: "Weekly digest delivered." });
} else {
setResult({ kind: "err", msg: d?.error ?? "Digest failed." });
}
} catch {
setResult({ kind: "err", msg: "Network error." });
}
setBusy(false);
};
return (
<section className="adm-panel" style={{ marginTop: 18 }}>
<div className="adm-panel-head">
<h2 className="adm-panel-title"><Mail size={16} /> Weekly digest</h2>
<span className="adm-panel-note">Resend</span>
</div>
<p style={{ fontSize: 12.5, color: "var(--muted)", lineHeight: 1.6, margin: "0 0 14px" }}>
Email every subscribed creator a weekly recap: top 5 tracks, active challenge, new creators.
Skips anyone who received a digest in the last 6 days.
</p>
<button className="adm-btn primary" onClick={send} disabled={busy}>
{busy ? <Loader2 size={14} className="adm-spin" /> : <Mail size={14} />} Send weekly digest now
</button>
{result && <div className={`adm-result ${result.kind}`}>{result.kind === "ok" ? <Check size={14} /> : <AlertTriangle size={14} />} {result.msg}</div>}
</section>
);
}

/* ══════════════ profile views tab ══════════════ */
function ProfileViewsTab() {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const d = await jget("/api/admin/profile-views");
      if (d.ok) setRows(d.rows ?? []);
      else setError(d.error ?? "Could not load profile views.");
    } catch {
      setError("Network error.");
    }
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const totalViews = rows.reduce((a, r) => a + Number(r.view_count ?? 0), 0);
  const totalUnique = rows.reduce((a, r) => a + Number(r.unique_visitors ?? 0), 0);

  return (
    <>
      <div className="adm-head">
        <div>
          <h1 className="adm-h1">Profile <span>views</span></h1>
          <p className="adm-sub">How many times each creator's profile was visited. Staff and bot traffic excluded.</p>
        </div>
        <div className="adm-head-right">
          <button
            className={`adm-btn${live ? " primary" : ""}`}
            onClick={() => setLive(!live)}
            aria-pressed={live}
            title={live ? "Live — refreshing every 15s" : "Live polling paused"}
          >
            <span style={{
              width: 8, height: 8, borderRadius: "50%", display: "inline-block",
              background: live ? "var(--lime)" : "var(--muted)",
              boxShadow: live ? "0 0 8px var(--lime)" : "none"
            }} />
            {live ? "Live" : "Paused"}
          </button>
          <button className="adm-btn" onClick={() => void load()} disabled={loading}>
            <RefreshCw size={14} className={loading ? "adm-spin" : ""} /> Refresh
          </button>
          {lastUpdated && (
            <span style={{ fontSize: 11, color: "var(--muted)", whiteSpace: "nowrap" }}>
              updated {timeAgo(lastUpdated)}
            </span>
          )}
        </div>
      </div>

      <div className="adm-stats" style={{ marginBottom: 18 }}>
        <div className="adm-mini-stat" style={{ borderColor: "var(--cyan)", background: "rgba(34,211,238,0.08)" }}>
          <b style={{ color: "var(--cyan)" }}>{nf(totalViews)}</b><em>Total profile views</em>
        </div>
        <div className="adm-mini-stat" style={{ borderColor: "var(--violet)", background: "rgba(139,92,246,0.08)" }}>
          <b style={{ color: "var(--violet)" }}>{nf(totalUnique)}</b><em>Unique visitors</em>
        </div>
        <div className="adm-mini-stat">
          <b>{nf(rows.length)}</b><em>Profiles tracked</em>
        </div>
      </div>

      {loading && rows.length === 0 ? (
        <SkelRows n={6} />
      ) : error ? (
        <Empty icon={<AlertTriangle size={24} />} title="Profile views unavailable" body={error}
          actions={<button className="adm-btn primary" onClick={load}><RefreshCw size={14} /> Retry</button>} />
      ) : rows.length === 0 ? (
        <Empty icon={<Eye size={24} />} title="No profile views yet"
          body="Profile views will appear here once visitors start browsing creator profiles." />
      ) : (
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Creator</th>
                <th style={{ textAlign: "right" }}>Views</th>
                <th style={{ textAlign: "right" }}>Unique visitors</th>
                <th style={{ textAlign: "right" }}>Last viewed</th>
                <th style={{ textAlign: "right" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.profile_id}>
                  <td>
                    <div className="adm-person">
                      <img src={avatarUrl(r.display_name, r.avatar_palette)} alt="" />
                      <div className="adm-person-txt">
                        <strong><span>{r.display_name}</span></strong>
                        <em>@{r.handle}</em>
                      </div>
                    </div>
                  </td>
                  <td className="adm-td-num">{nf(r.view_count)}</td>
                  <td className="adm-td-num">{nf(r.unique_visitors)}</td>
                  <td style={{ color: "var(--muted)", fontSize: 12, whiteSpace: "nowrap" }}>
                    {r.last_view ? timeAgo(Date.parse(r.last_view)) : "Never"}
                  </td>
                  <td>
                    <div className="adm-row-actions">
                      <Link className="adm-mini" href={`/profile/${r.handle}`} target="_blank"
                        aria-label={`Open ${r.display_name}'s profile`}>
                        <ExternalLink size={12} />
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}


/* ══════════════ main page ══════════════ */

const TABS: { id: Tab; label: string; short?: string; icon: React.ReactNode }[] = [
{ id: "overview", label: "Overview", icon: <LayoutDashboard size={17} /> },
{ id: "creators", label: "Creators", icon: <Users size={17} /> },
{ id: "tracks", label: "Tracks", icon: <Music2 size={17} /> },
{ id: "profileviews", label: "Profile Views", icon: <Eye size={17} /> },
{ id: "reports", label: "Reports", icon: <Flag size={17} /> },
{ id: "insights", label: "Insights", icon: <TrendingUp size={17} /> },
{ id: "system", label: "System", icon: <Settings size={17} /> },
{ id: "pulse", label: "Platform Pulse", short: "Pulse", icon: <Activity size={17} /> },
{ id: "challenges", label: "Challenges", short: "Challenges", icon: <Flame size={17} /> }
];

/* ══════════════ portal overlay ══════════════ */

function Overlay({ children }: { children: React.ReactNode }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);
  if (!mounted || typeof document === "undefined") return null;
  return createPortal(<div className="adm-portal">{children}</div>, document.body);
}

/* ══════════════ insights tab ══════════════ */

function InsightsTab() {
  const [dashboard, setDashboard] = useState<"growth" | "content" | "finish" | "acquisition" | "creators" | "retention">("growth");
  const [preset, setPreset] = useState("last90");
  const [compare, setCompare] = useState<"none" | "previous" | "yoy">("previous");
  const [customRange, setCustomRange] = useState<{ from: string; to: string } | null>(null);
  
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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

    const res = await fetch(`/api/admin/analytics/overview?${params.toString()}&_t=${Date.now()}`, {
      cache: "no-store",
      headers: {
        "Cache-Control": "no-cache",
        "Pragma": "no-cache"
      }
    });
      const d = await res.json().catch(() => ({}));
      if (d?.ok) setData(d);
      else setError(d?.error ?? "Could not load insights.");
    } catch {
      setError("Network error.");
    }
    setLoading(false);
  }, [preset, compare, customRange]);

  useLivePolling(load, 15000);

  const fmt = (n: number) => n.toLocaleString();

  return (
    <>
      <div className="adm-head">
        <div>
          <h1 className="adm-h1">Decision <span>center</span></h1>
          <p className="adm-sub">
            Actionable insights to guide your next move.
            {data?.comparison && (
              <span style={{ display: "block", marginTop: "4px", color: "var(--amber)", fontWeight: 700 }}>
                (Comparing {data.range.label} vs {data.comparison.from} to {data.comparison.to})
              </span>
            )}
          </p>
        </div>
        <div className="adm-head-right" style={{ flexDirection: "column", alignItems: "flex-end", gap: "12px" }}>
          <DateRangePicker 
            preset={preset} 
            compare={compare} 
            onPresetChange={(p) => { setPreset(p); setCustomRange(null); }}
            onCompareChange={setCompare}
            onCustomRange={(from, to) => { setCustomRange({ from, to }); setPreset("custom"); }}
          />
          <div className="adm-chips">
{([
  { id: "growth", label: "Growth Overview" },
  { id: "content", label: "Content Performance" },
  { id: "finish", label: "Finish Rate" },
  { id: "acquisition", label: "Acquisition Channels" },
  { id: "creators", label: "Creator Health" },
  { id: "retention", label: "Retention & Loyalty" }
] as const).map((tab) => (
              <button 
                key={tab.id} 
                className={`adm-chip${dashboard === tab.id ? " on" : ""}`} 
                onClick={() => setDashboard(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {loading && !data && dashboard !== "acquisition" ? (
        <SkelRows n={8} />
      ) : error ? (
        <Empty icon={<AlertTriangle size={24} />} title="Insights unavailable" body={error}
          actions={<button className="adm-btn primary" onClick={load}><RefreshCw size={14} /> Retry</button>} />
      ) : data ? (
        <>
          {/* ═══ DASHBOARD 1: GROWTH OVERVIEW ═══ */}
          {dashboard === "growth" && (
            <>
              <div className="adm-stats">
                <StatTile icon={<Users size={14} />} label="Total Visitors" value={data?.summary?.unique_visitors?.current ?? 0} tone="var(--cyan)"
delta={compare !== "none" && data?.summary?.unique_visitors?.hasBaseline ? Math.round(data.summary.unique_visitors.changePct) : undefined}
deltaLabel="% vs prev"
foot={compare === "none" ? "unique browsers/devices" : data?.summary?.unique_visitors?.hasBaseline ? `${fmt(data.summary.unique_visitors.previous)} prev period` : "no baseline in prev period"} />
<StatTile icon={<UserPlus size={14} />} label="New Visitors" value={data?.summary?.new_visitors?.current ?? 0} tone="var(--lime)"
delta={compare !== "none" && data?.summary?.new_visitors?.hasBaseline ? Math.round(data.summary.new_visitors.changePct) : undefined}
deltaLabel="% vs prev"
foot={compare === "none" ? "first-time visitors" : data?.summary?.new_visitors?.hasBaseline ? `${fmt(data.summary.new_visitors.previous)} prev period` : "no baseline in prev period"} />
<StatTile icon={<TrendingUp size={14} />} label="Total Views" value={data?.summary?.total_views?.current ?? 0} tone="var(--violet)"
delta={compare !== "none" && data?.summary?.total_views?.hasBaseline ? Math.round(data.summary.total_views.changePct) : undefined}
deltaLabel="% vs prev"
foot={compare === "none" ? "track + profile pages" : data?.summary?.total_views?.hasBaseline ? `${fmt(data.summary.total_views.previous)} prev period` : "no baseline in prev period"} />
              </div>
              {/* ═══ DAILY TRAFFIC CHART ═══ */}
              <section className="adm-panel">
                <div className="adm-panel-head">
                  <h2 className="adm-panel-title"><BarChart2 size={16} /> Daily traffic</h2>
                  <span className="adm-panel-note">views & visitors · {data.range?.label ?? ""}</span>
                </div>
<DailyTrafficChart series={data.dailySeries ?? []} />
              </section>

{data?.retention && (
<section className="adm-panel">
<div className="adm-panel-head">
<h2 className="adm-panel-title"><Activity size={16} /> Audience snapshot</h2>
<span className="adm-panel-note">selected range vs rolling windows</span>
</div>
<div className="adm-stats adm-audience-stats">
<div className="adm-mini-stat"><b>{fmt(data.retention.active_in_range ?? 0)}</b><em>Active in range</em></div>
<div className="adm-mini-stat"><b>{fmt(data.retention.returning_in_range ?? 0)}</b><em>Returning in range</em></div>
<div className="adm-mini-stat"><b>{Number(data.retention.return_rate_pct ?? 0).toFixed(1)}%</b><em>Return rate</em></div>
<div className="adm-mini-stat"><b>{fmt(data.retention.dau ?? 0)}</b><em>DAU · rolling 24h</em></div>
<div className="adm-mini-stat"><b>{fmt(data.retention.wau ?? 0)}</b><em>WAU · rolling 7d</em></div>
<div className="adm-mini-stat"><b>{fmt(data.retention.mau ?? 0)}</b><em>MAU · rolling 30d</em></div>
</div>
</section>
)}
            </>
          )}

          {/* ═══ DASHBOARD 2: CONTENT PERFORMANCE ═══ */}
          {dashboard === "content" && (
            <section className="adm-panel">
              <div className="adm-panel-head">
                <h2 className="adm-panel-title"><Zap size={16} /> Top Growing Tracks</h2>
                <span className="adm-panel-note">Decision: Double down on what converts</span>
              </div>
{!data?.topGrowing || data.topGrowing.length === 0 ? (
<div className="adm-views-empty" style={{ padding: 20 }}>No track growth data yet.</div>
) : (
<div className="adm-table-wrap" style={{ border: "none", background: "transparent" }}>
<table className="adm-table adm-track-growth-table">
<thead><tr><th>Track</th><th>Artist</th><th style={{ textAlign: "right" }}>Plays</th><th style={{ textAlign: "right" }}>Current Views</th><th style={{ textAlign: "right" }}>Previous</th><th style={{ textAlign: "right" }}>Growth</th></tr></thead>
<tbody>
{data.topGrowing.map((t: any) => {
                        const isNew = t.growth_pct === null || t.growth_pct === undefined;
                        const g = isNew ? 0 : Number(t.growth_pct);
                        const tone = isNew ? "neutral" : g >= 50 ? "up" : g >= 0 ? "neutral" : "down";
                        return (
                          <tr key={t.track_id}>
                            <td data-label="Track"><strong>{t.title}</strong></td>
<td data-label="Artist" style={{ color: "var(--muted)" }}>{t.artist_name}</td>
<td data-label="Plays" className="adm-td-num">{fmt(Number(t.plays ?? 0))}</td>
<td data-label="Views" className="adm-td-num">{fmt(t.current_views)} views</td>
                            <td data-label="Previous" className="adm-td-num" style={{ color: "var(--faint)" }}>{isNew ? "—" : `${fmt(t.previous_views)} prev`}</td>
                            <td data-label="Growth" className="adm-td-num">
                              <span className={`adm-growth-pill adm-growth-${tone}`}>
                                {isNew ? "New · no baseline" : `${g >= 0 ? "↑" : "↓"} ${Math.abs(g).toFixed(1)}%`}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

{/* ═══ DASHBOARD 3: FINISH RATE ═══ */}
{dashboard === "finish" && <FinishRateDashboard days={preset === "custom" && customRange ? undefined : presetToDays(preset)} />}

{/* ═══ DASHBOARD 4: ACQUISITION CHANNELS ═══ */}
{dashboard === "acquisition" && (
            <div className="adm-grid-2" style={{ gridTemplateColumns: "1fr 1fr" }}>
              <section className="adm-panel">
                <div className="adm-panel-head">
                  <h2 className="adm-panel-title"><Link2 size={16} /> Traffic Sources</h2>
                  <span className="adm-panel-note">Decision: Invest in high-converting channels</span>
                </div>
                <div className="adm-referrers">
                  {(() => {
                    const all = (data?.referrers ?? []) as any[];
                    const grand = all.reduce((s, x) => s + Number(x.views || 0), 0);
                    const ext = all.filter((x) => !x.is_internal);
                    const internal = all.filter((x) => x.is_internal).reduce((s, x) => s + Number(x.views || 0), 0);
                    const top = ext.slice(0, 7);
                    const rest = ext.slice(7);
                    const restViews = rest.reduce((s, x) => s + Number(x.views || 0), 0);
                    const rows = restViews > 0
                      ? [...top, { source: `Other (${rest.length} source${rest.length === 1 ? "" : "s"})`, views: restViews, unique_visitors: 0, is_internal: false }]
                      : top;
                    if (grand === 0) return <div className="adm-views-empty" style={{ padding: 20 }}>No traffic in this window.</div>;
                    return (
                      <>
                        {rows.map((r: any, i: number) => {
                          const sharePct = grand > 0 ? (Number(r.views) / grand) * 100 : 0;
                          return (
                            <div key={r.source || i} className="adm-referrer-row">
                              <div className="adm-referrer-name"><strong>{r.source || "direct"}</strong><span>{fmt(r.views)} views{Number(r.unique_visitors) > 0 ? ` · ${fmt(r.unique_visitors)} unique` : ""}</span></div>
                              <div className="adm-referrer-bar"><div style={{ width: `${sharePct}%` }} /></div>
                              <span className="adm-referrer-pct">{sharePct.toFixed(1)}%</span>
                            </div>
                          );
                        })}
                        {internal > 0 && (
                          <div className="adm-referrer-row internal">
                            <div className="adm-referrer-name"><strong>iloveaimusic.com</strong><span>{fmt(internal)} views · clicks within the platform</span></div>
                            <div className="adm-referrer-bar"><div style={{ width: `${grand > 0 ? (internal / grand) * 100 : 0}%` }} /></div>
                            <span className="adm-referrer-pct">{grand > 0 ? ((internal / grand) * 100).toFixed(1) : "0.0"}%</span>
                          </div>
                        )}
                        <div className="adm-referrer-total">{fmt(grand)} views total · matches Total Views</div>
                      </>
                    );
                  })()}
                </div>
              </section>
              <section className="adm-panel">
                <div className="adm-panel-head">
                  <h2 className="adm-panel-title"><Globe size={16} /> Geographic Reach</h2>
                </div>
                <div className="adm-countries">
                  <div className="adm-country-header">
                    <span></span>
                    <span>Country</span>
                    <span className="adm-country-bar-header"></span>
                    <span>Visitors</span>
                    <span>Views</span>
                  </div>
                  {data?.countries?.slice(0, 10).map((c: any) => {
const total = (data?.countries ?? []).reduce((a: number, x: any) => a + x.views, 0);
                    const sharePct = total > 0 ? (c.views / total) * 100 : 0;
                    const fullName = countryName(c.country);
                    return (
                      <div key={c.country} className="adm-country-row">
                        <span className="adm-country-flag" title={fullName}>{countryFlag(c.country)}</span>
                        <strong title={fullName}>{fullName}</strong>
                        <div className="adm-country-bar"><div style={{ width: `${sharePct}%` }} /></div>
                        <span className="adm-country-pct" title="Visitors">{fmt(c.unique_visitors)}</span>
<span className="adm-country-pct" title="Views">{fmt(c.views)}</span>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          )}

          {/* ═══ DASHBOARD 5: CREATOR HEALTH ═══ */}
          {dashboard === "creators" && (
            <div className="adm-grid-2">
              <section className="adm-panel">
                <div className="adm-panel-head">
                  <h2 className="adm-panel-title"><Users size={16} /> Activity Status</h2>
                  <span className="adm-panel-note">Decision: Re-engage at-risk creators</span>
                </div>
                <div className="adm-stats" style={{ gridTemplateColumns: "1fr 1fr" }}>
                  <div className="adm-mini-stat" style={{ borderColor: "var(--ok)", background: "rgba(52,211,153,0.1)" }}>
<b style={{ color: "var(--ok)" }}>{data?.creatorHealth?.active_creators ?? 0}</b>
<em>Active · posted in range</em>
</div>
<div className="adm-mini-stat" style={{ borderColor: "var(--red)", background: "rgba(251,113,133,0.1)" }}>
<b style={{ color: "var(--red)" }}>{data?.creatorHealth?.dormant_creators ?? 0}</b>
<em>Dormant (Churn Risk)</em>
</div>
                </div>
              </section>
              <section className="adm-panel">
                <div className="adm-panel-head">
                  <h2 className="adm-panel-title"><Star size={16} /> Top Performers</h2>
                  <span className="adm-panel-note">Decision: Reward & feature</span>
                </div>
                <div className="adm-lead">
                  {(data?.creatorHealth?.top_creators ?? []).slice(0, 5).map((c: any, i: number) => (
                    <div key={c.handle} className="adm-lead-row">
                      <span className={`adm-rank${i < 3 ? ` g${i + 1}` : ""}`}>{i + 1}</span>
                      <span className="adm-lead-txt">
                        <strong>{c.name}</strong>
                        <em>@{c.handle} · {c.tracks} tracks</em>
                      </span>
                      <span className="adm-lead-num"><b>{fmt(c.plays ?? c.views ?? 0)}</b><em>plays</em></span>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}

          {/* ═══ DASHBOARD 6: RETENTION & LOYALTY ═══ */}
{dashboard === "retention" && data?.retention && (
<section className="adm-panel">
<div className="adm-panel-head">
<h2 className="adm-panel-title"><Heart size={16} /> Retention & Loyalty</h2>
<span className="adm-panel-note">Decision: Build retention features if numbers are low</span>
</div>
<div className="adm-stats adm-retention-stats">
<div className="adm-mini-stat"><b>{fmt(data.retention.active_in_range ?? 0)}</b><em>Active in range</em></div>
<div className="adm-mini-stat"><b>{fmt(data.retention.returning_in_range ?? 0)}</b><em>Returning</em></div>
<div className="adm-mini-stat"><b>{Number(data.retention.return_rate_pct ?? 0).toFixed(1)}%</b><em>Return rate · range</em></div>
<div className="adm-mini-stat"><b>{fmt(data.retention.wau ?? 0)}</b><em>WAU · rolling 7d</em></div>
<div className="adm-mini-stat"><b>{fmt(data.retention.mau ?? 0)}</b><em>MAU · rolling 30d</em></div>
</div>
<div style={{ marginTop: 24, padding: 16, background: "var(--surf2)", borderRadius: 12, border: "1px solid var(--line)" }}>
<h4 style={{ margin: "0 0 8px", fontSize: 13, fontWeight: 700, color: "var(--ink)" }}>💡 Retention Insight</h4>
<p style={{ margin: 0, fontSize: 12.5, color: "var(--muted)", lineHeight: 1.6 }}>
{(data.retention.active_in_range ?? 0) === 0
? "No visitors in this range yet. Widen the date range or drive traffic before reading retention."
: Number(data.retention.return_rate_pct ?? 0) < 20
? `Only ${Number(data.retention.return_rate_pct ?? 0).toFixed(1)}% of visitors in this range had been seen before. Consider email digests, notifications, or creator challenges to bring people back.`
: `${Number(data.retention.return_rate_pct ?? 0).toFixed(1)}% of visitors in this range are returning. Keep nurturing this community with fresh content and engagement features.`}
</p>
</div>
</section>
)}
        </>
      ) : null}
    </>
  );
}

function ChallengesTab() {
  const toast = useToast();
  const [challenges, setChallenges] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    title: "", prompt: "", background: "",
    startsAt: "", endsAt: "", status: "active"
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/challenges", { cache: "no-store" });
      const d = await res.json();
      if (d?.ok) setChallenges(d.challenges ?? []);
    } catch {}
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const create = async () => {
    if (!form.title.trim() || !form.prompt.trim() || !form.startsAt || !form.endsAt) {
      toast.push({ kind: "err", msg: "Title, prompt, start and end are required." });
      return;
    }
    setCreating(true);
    try {
      const res = await fetch("/api/admin/challenges", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form)
      });
      const d = await res.json();
      if (d?.ok) {
        toast.push({ kind: "ok", msg: "Challenge created." });
        setForm({ title: "", prompt: "", background: "", startsAt: "", endsAt: "", status: "active" });
        void load();
      } else toast.push({ kind: "err", msg: d?.error ?? "Failed." });
    } catch { toast.push({ kind: "err", msg: "Network error." }); }
    setCreating(false);
  };

  return (
    <>
      <div className="adm-head">
        <div>
          <h1 className="adm-h1">Weekly <span>challenges</span></h1>
          <p className="adm-sub">Seed prompts that turn listeners into creators.</p>
        </div>
        <div className="adm-head-right">
          <button className="adm-btn" onClick={load}><RefreshCw size={14} /> Refresh</button>
        </div>
      </div>

      <section className="adm-panel" style={{ marginBottom: 20 }}>
        <div className="adm-panel-head">
          <h2 className="adm-panel-title"><Flame size={16} /> Create a challenge</h2>
        </div>
        <div className="adm-field">
          <label className="adm-label">Title</label>
          <input className="adm-input" value={form.title} maxLength={120}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="Lo-fi Sunday · Cinematic 60 seconds" />
        </div>
        <div className="adm-field">
          <label className="adm-label">Seed prompt</label>
          <textarea className="adm-textarea" value={form.prompt} maxLength={1500}
            onChange={(e) => setForm({ ...form, prompt: e.target.value })}
            placeholder="The exact prompt every entrant should start from…" />
        </div>
        <div className="adm-field">
          <label className="adm-label">Background (optional)</label>
          <textarea className="adm-textarea" value={form.background} maxLength={800}
            onChange={(e) => setForm({ ...form, background: e.target.value })}
            placeholder="Why this prompt, what makes it interesting…" />
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
          <div className="adm-field">
            <label className="adm-label">Starts</label>
            <input type="datetime-local" className="adm-input" value={form.startsAt}
              onChange={(e) => setForm({ ...form, startsAt: e.target.value })} />
          </div>
          <div className="adm-field">
            <label className="adm-label">Ends</label>
            <input type="datetime-local" className="adm-input" value={form.endsAt}
              onChange={(e) => setForm({ ...form, endsAt: e.target.value })} />
          </div>
          <div className="adm-field">
            <label className="adm-label">Status</label>
            <select className="adm-select" style={{ width: "100%", height: 40 }}
              value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              <option value="draft">Draft</option>
              <option value="active">Active</option>
              <option value="ended">Ended</option>
            </select>
          </div>
        </div>
        <button className="adm-btn primary" onClick={create} disabled={creating}>
          {creating ? <Loader2 size={14} className="adm-spin" /> : <Plus size={14} />} Create challenge
        </button>
      </section>

      <section className="adm-panel">
        <div className="adm-panel-head">
          <h2 className="adm-panel-title"><Clock size={16} /> All challenges</h2>
          <span className="adm-panel-note">{challenges.length}</span>
        </div>
        {loading ? <SkelRows n={4} /> : challenges.length === 0 ? (
          <Empty icon={<Flame size={24} />} title="No challenges yet" body="Create the first one above to kick off the ritual." />
        ) : (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead><tr><th>Title</th><th>Status</th><th>Window</th><th style={{ textAlign: "right" }}>Entries</th></tr></thead>
              <tbody>
                {challenges.map((c) => (
                  <tr key={c.id}>
                    <td><strong>{c.title}</strong><br /><em style={{ color: "var(--faint)", fontSize: 11 }}>{c.prompt.slice(0, 80)}{c.prompt.length > 80 ? "…" : ""}</em></td>
                    <td><Pill kind={c.status === "active" ? "live" : c.status === "ended" ? "deleted" : "hidden"}>{c.status}</Pill></td>
                    <td style={{ fontSize: 12, color: "var(--muted)" }}>
                      {new Date(c.starts_at).toLocaleDateString()} → {new Date(c.ends_at).toLocaleDateString()}
                    </td>
                    <td className="adm-td-num">{c.entry_count ?? 0}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}

/* ══════════════ PLATFORM PULSE TAB ══════════════ */

type PulseMetric = "creators" | "tracks" | "visitors" | "plays" | "loves" | "comments" | "reports";

const PULSE_META: { key: PulseMetric; label: string; tone: string; mode: "daily" | "cumulative"; unit: string; context: string }[] = [
  { key: "creators", label: "Creators",       tone: "var(--cyan)",    mode: "cumulative", unit: "new creators",   context: "total creators" },
  { key: "tracks",   label: "Live Tracks",    tone: "var(--lime)",    mode: "cumulative", unit: "uploads",        context: "live right now" },
  { key: "visitors", label: "Total Visitors", tone: "var(--violet)",  mode: "cumulative", unit: "new browsers",   context: "lifetime browsers" },
  { key: "plays",    label: "Total Plays",    tone: "var(--amber)",   mode: "daily",      unit: "plays",          context: "lifetime plays" },
  { key: "loves",    label: "Loves",          tone: "var(--magenta)", mode: "cumulative", unit: "loves",          context: "lifetime loves" },
  { key: "comments", label: "Comments",       tone: "#a78bfa",        mode: "cumulative", unit: "comments",       context: "lifetime comments" },
  { key: "reports",  label: "Open Reports",   tone: "var(--red)",     mode: "daily",      unit: "reports opened", context: "open right now" }
];

const PP_HUES = ["var(--violet)", "var(--cyan)", "var(--amber)", "var(--magenta)", "var(--lime)", "var(--ok)"];

function PulseIcon({ name, size = 16 }: { name: PulseMetric; size?: number }) {
  const p: Record<PulseMetric, React.ReactNode> = {
    creators: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></>,
    tracks: <><path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" /></>,
    visitors: <><circle cx="12" cy="12" r="10" /><path d="M2 12h20" /><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" /></>,
    plays: <polygon points="6 3 20 12 6 21 6 3" />,
    loves: <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />,
    comments: <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />,
    reports: <><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" /><path d="M12 9v4" /><path d="M12 17h.01" /></>
  };
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {p[name]}
    </svg>
  );
}

function PulseSpark({ points, tone }: { points: number[]; tone: string }) {
  if (!points || points.length < 2) return <div className="pp-spark-empty" />;
  const max = Math.max(...points, 1);
  const pts = points.map((v, i) => `${(i / (points.length - 1)) * 100},${28 - (v / max) * 26}`).join(" ");
  return (
    <svg className="pp-spark" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden>
      <polygon points={`0,30 ${pts} 100,30`} fill={tone} opacity=".12" />
      <polyline points={pts} fill="none" stroke={tone} strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function PulseChart({ gid, days, values, prevValues, prevDays, tone, compare, unit, cumulative, zeroBased }: {
  gid: string; days: string[]; values: number[]; prevValues: number[]; prevDays: string[];
  tone: string; compare: boolean; unit: string; cumulative: boolean; zeroBased: boolean;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const plotRef = useRef<HTMLDivElement | null>(null);
  const W = 1000, H = 280;
  const n = values.length;

  const prevAt = (i: number) => prevValues.length ? prevValues[Math.round((i / Math.max(n - 1, 1)) * (prevValues.length - 1))] ?? 0 : 0;
  const prevDayAt = (i: number) => prevDays.length ? prevDays[Math.round((i / Math.max(n - 1, 1)) * (prevDays.length - 1))] ?? "" : "";

  const pool = compare && prevValues.length ? [...values, ...prevValues] : values;
  const rawMax = Math.max(...pool, 1);
  const rawMin = pool.length ? Math.min(...pool) : 0;
  const niceStep = (span: number) => {
    const raw = Math.max(span, 1) / 4;
    const mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const norm = raw / mag;
    return Math.max(1, (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10) * mag);
  };
  const step = zeroBased ? niceStep(rawMax) : niceStep(Math.max(rawMax - rawMin, 1));
  const lo = zeroBased ? 0 : Math.max(0, Math.floor((rawMin - step * 0.5) / step) * step);
  const hi = zeroBased
    ? Math.max(Math.ceil(rawMax / step) * step, step)
    : Math.max(Math.ceil((rawMax + step * 0.5) / step) * step, lo + step);

  const xAt = (i: number) => (i / Math.max(n - 1, 1)) * W;
  const yAt = (v: number) => H - ((v - lo) / (hi - lo)) * H;

  const pathOf = (get: (i: number) => number) => {
    if (n === 0) return "";
    const pts = Array.from({ length: n }, (_, i) => [xAt(i), yAt(get(i))] as const);
    if (n === 1) return `M ${pts[0][0]} ${pts[0][1]}`;
    let d = `M ${pts[0][0]} ${pts[0][1]}`;
    for (let i = 0; i < n - 1; i++) {
      const p0 = pts[i - 1] ?? pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] ?? p2;
      d += ` C ${p1[0] + (p2[0] - p0[0]) / 6} ${p1[1] + (p2[1] - p0[1]) / 6}, ${p2[0] - (p3[0] - p1[0]) / 6} ${p2[1] - (p3[1] - p1[1]) / 6}, ${p2[0]} ${p2[1]}`;
    }
    return d;
  };

  const curPath = pathOf((i) => values[i]);
  const prevPath = pathOf(prevAt);
  const area = `${curPath} L ${W} ${H} L 0 ${H} Z`;
  const yTicks: number[] = [];
  for (let v = lo; v <= hi + 1e-9; v += step) yTicks.push(Math.round(v));
  const fmtTick = (v: number) => (hi - lo) < Math.max(hi, 1) * 0.05
    ? v.toLocaleString()
    : v >= 1000 ? `${(v / 1000).toFixed(v % 1000 === 0 ? 0 : 1)}k` : String(v);

  const wanted = Math.min(6, n);
  const idxs = [...new Set(Array.from({ length: wanted }, (_, k) => Math.round((k / Math.max(wanted - 1, 1)) * (n - 1))))];
  const xLabels = idxs.map((i) => ({ i, text: new Date(days[i] + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" }) }));

  const onMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = plotRef.current; if (!el) return;
    const r = el.getBoundingClientRect();
    setHover(Math.max(0, Math.min(n - 1, Math.round(((e.clientX - r.left) / r.width) * (n - 1)))));
  };

  const pct = hover !== null ? (xAt(hover) / W) * 100 : 0;
  const side = pct > 72 ? "right" : pct < 28 ? "left" : "center";
  const fmtDay = (d: string) => new Date(d + "T00:00:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });

  return (
    <div className="adm-daily-chart-wrap">
      <div className="adm-daily-legend">
        <span><i style={{ background: tone, boxShadow: `0 0 8px ${tone}` }} />{cumulative ? "Total over time" : unit}</span>
        {compare && prevValues.length > 0 && <span><i className="pp-ghost" />Previous period</span>}
      </div>
      <div className="adm-line-body">
<div className="adm-line-yaxis">
  {yTicks.map((v, i) => <span key={i}>{fmtTick(v)}</span>)}
</div>
        <div className="adm-line-plot pp-plot" ref={plotRef} onMouseMove={onMove} onMouseLeave={() => setHover(null)}>
          <svg className="adm-line-svg" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
            <defs>
              <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={tone} stopOpacity=".32" />
                <stop offset="100%" stopColor={tone} stopOpacity="0" />
              </linearGradient>
            </defs>
            {yTicks.map((_, i) => {
              const y = (i / (yTicks.length - 1)) * H;
              return <line key={i} x1="0" y1={y} x2={W} y2={y} stroke="rgba(167,139,250,.09)" strokeDasharray="4 5" vectorEffect="non-scaling-stroke" />;
            })}
            <path d={area} fill={`url(#${gid})`} />
            {compare && prevValues.length > 0 && (
              <path d={prevPath} fill="none" stroke="var(--faint)" strokeWidth="1.6" strokeDasharray="5 5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            )}
            <path d={curPath} fill="none" stroke={tone} strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" style={{ filter: `drop-shadow(0 2px 8px ${tone})` }} />
            {hover !== null && <line x1={xAt(hover)} y1="0" x2={xAt(hover)} y2={H} stroke="rgba(243,238,255,.28)" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />}
          </svg>
          {hover !== null && (
            <>
              <i className="adm-line-dot" style={{ left: `${pct}%`, top: `${(yAt(values[hover]) / H) * 100}%`, borderColor: tone, boxShadow: `0 0 10px ${tone}` }} />
              {compare && prevValues.length > 0 && (
                <i className="adm-line-dot" style={{ left: `${pct}%`, top: `${(yAt(prevAt(hover)) / H) * 100}%`, borderColor: "var(--faint)", boxShadow: "none" }} />
              )}
              <div className={`adm-daily-tip ${side}`} style={{ left: `${pct}%` }}>
                <b>{fmtDay(days[hover])}</b>
                <u><i style={{ background: tone }} />{values[hover].toLocaleString()} {cumulative ? "total" : unit}</u>
                {compare && prevValues.length > 0 && (
                  <u><i style={{ background: "var(--faint)" }} />{prevAt(hover).toLocaleString()} · {fmtDay(prevDayAt(hover))}</u>
                )}
              </div>
            </>
          )}
        </div>
      </div>
      <div className="adm-line-xaxis">
        {xLabels.map((l) => <span key={l.i}>{l.text}</span>)}
      </div>
    </div>
  );
}

function PulseBreakdown({ metric, data }: { metric: PulseMetric; data: any }) {
  const b = data?.breakdown ?? {};
  const rows: { label: string; value: number }[] = [];
  if (metric === "creators") rows.push(
    { label: "Verified in range", value: Number(b.verified ?? 0) },
    { label: "Unverified in range", value: Number(b.unverified ?? 0) },
    { label: "Lifetime creators", value: Number(b.lifetime ?? 0) });
  if (metric === "tracks") rows.push(
    { label: "Live", value: Number(b.live ?? 0) }, { label: "Hidden", value: Number(b.hidden ?? 0) },
    { label: "Deleted", value: Number(b.deleted ?? 0) }, { label: "Uploads", value: Number(b.upload ?? 0) },
    { label: "Synthesized", value: Number(b.synth ?? 0) }, { label: "YouTube", value: Number(b.youtube ?? 0) });
  if (metric === "visitors") rows.push(
    { label: "New browsers in range", value: Number(data.total ?? 0) },
    { label: "Returning in range", value: Number(b.returning ?? 0) },
    { label: "Views in range", value: Number(b.views ?? 0) });
  if (metric === "reports") rows.push(
    { label: "Open", value: Number(b.open ?? 0) },
    { label: "Reviewing", value: Number(b.reviewing ?? 0) },
    { label: "Actioned", value: Number(b.actioned ?? 0) },
    { label: "Dismissed", value: Number(b.dismissed ?? 0) },
    { label: "Resolved", value: Number(b.resolved ?? 0) },
    { label: "Lifetime reports", value: Number(b.lifetime ?? 0) });
  const top: { label: string; value: number }[] = Array.isArray(b.top) ? b.top : [];
  if (!rows.length && !top.length) return null;
  const maxRow = Math.max(...rows.map((r) => r.value), 1);
  const maxTop = Math.max(...top.map((t) => t.value), 1);

  return (
    <div className="pp-breakdowns">
      {rows.length > 0 && (
        <section className="pp-section">
          <h4 className="adm-sect-title">Breakdown</h4>
          <div className="pp-bd">
            {rows.map((r, i) => (
              <div key={r.label} className="pp-bd-row">
                <span className="pp-bd-label">{r.label}</span>
                <div className="pp-bd-bar"><div style={{ width: `${(r.value / maxRow) * 100}%`, background: PP_HUES[i % PP_HUES.length] }} /></div>
                <b>{r.value.toLocaleString()}</b>
              </div>
            ))}
          </div>
        </section>
      )}
      {top.length > 0 && (
        <section className="pp-section">
          <h4 className="adm-sect-title">Top tracks in range</h4>
          <div className="pp-bd">
            {top.map((t, i) => (
              <div key={t.label + i} className="pp-bd-row ranked">
                <span className={`adm-rank ${i === 0 ? "g1" : i === 1 ? "g2" : i === 2 ? "g3" : ""}`}>{i + 1}</span>
                <span className="pp-bd-label" title={t.label}>{t.label}</span>
                <div className="pp-bd-bar"><div style={{ width: `${(t.value / maxTop) * 100}%`, background: PP_HUES[i % PP_HUES.length] }} /></div>
                <b>{t.value.toLocaleString()}</b>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function PlatformPulseTab() {
  const [metric, setMetric] = useState<PulseMetric>("creators");
  const [range, setRange] = useState(30);
  const [compare, setCompare] = useState(true);
  const [mode, setMode] = useState<"daily" | "cumulative">("cumulative");
  const [summary, setSummary] = useState<any | null>(null);
  const [summaryErr, setSummaryErr] = useState<string | null>(null);
  const [detail, setDetail] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);
  const detailCache = useRef(new Map<string, any>());
  const tabsRef = useRef<HTMLDivElement | null>(null);

  const meta = PULSE_META.find((m) => m.key === metric)!;

  useEffect(() => {
    const ctrl = new AbortController();
    setSummaryErr(null);
    fetch("/api/admin/pulse-summary", { cache: "no-store", signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`Summary failed (${r.status})`))))
      .then((j) => { setSummary(j); setSummaryErr(null); })
      .catch((e) => { if (e?.name !== "AbortError") { setSummary(null); setSummaryErr(e?.message ?? "Summary unavailable"); } });
    return () => ctrl.abort();
  }, [nonce]);

  useEffect(() => { setMode(PULSE_META.find((m) => m.key === metric)!.mode); }, [metric]);

  useEffect(() => {
    const key = `${metric}:${range}`;
    const hit = detailCache.current.get(key);
    if (hit) { setDetail(hit); setLoading(false); setError(null); return; }
    const ctrl = new AbortController();
    setLoading(true); setError(null);
    const to = new Date();
    const from = new Date(to);
    from.setDate(from.getDate() - (range - 1)); from.setHours(0, 0, 0, 0);
    fetch(`/api/admin/metric-detail?metric=${metric}&from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}`, { cache: "no-store", signal: ctrl.signal })
      .then(async (r) => { if (!r.ok) throw new Error(`Request failed (${r.status})`); return r.json(); })
      .then((j) => { detailCache.current.set(key, j); setDetail(j); setLoading(false); })
      .catch((e) => { if (e?.name !== "AbortError") { setError(e?.message ?? "Failed to load"); setLoading(false); } });
    return () => ctrl.abort();
  }, [metric, range, nonce]);

  const onTabsKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const idx = PULSE_META.findIndex((m) => m.key === metric);
    let next = idx;
    if (e.key === "ArrowRight") next = (idx + 1) % PULSE_META.length;
    else if (e.key === "ArrowLeft") next = (idx - 1 + PULSE_META.length) % PULSE_META.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = PULSE_META.length - 1;
    else return;
    e.preventDefault();
    setMetric(PULSE_META[next].key);
    tabsRef.current?.querySelectorAll<HTMLButtonElement>(".pp-card")[next]?.focus();
  };

  const refresh = () => { detailCache.current.clear(); setNonce((n) => n + 1); };

  const daily: { day: string; value: number }[] = detail?.series ?? [];
  const prevDaily: { day: string; value: number }[] = detail?.prev_series ?? [];
  const days = daily.map((d) => d.day);
  const dailyVals = daily.map((d) => Number(d.value ?? 0));
  const prevVals = prevDaily.map((d) => Number(d.value ?? 0));
  const total = Number(detail?.total ?? 0);
  const prevTotal = Number(detail?.prev_total ?? 0);
  const baseline = Number(detail?.baseline ?? 0);
  const endTotal = baseline + total;
  const cumFrom = (arr: number[], start: number) => arr.reduce<number[]>((acc, v) => { acc.push((acc[acc.length - 1] ?? start) + v); return acc; }, []);
  const values = mode === "cumulative" ? cumFrom(dailyVals, baseline) : dailyVals;
  const prevValues = mode === "cumulative" ? cumFrom(prevVals, Math.max(0, baseline - prevTotal)) : prevVals;
  const deltaPct = prevTotal > 0 ? Math.round(((total - prevTotal) / prevTotal) * 1000) / 10 : null;
  const avg = dailyVals.length ? total / dailyVals.length : 0;
  const bestIdx = dailyVals.length ? dailyVals.indexOf(Math.max(...dailyVals)) : -1;
  const bestDay = bestIdx >= 0 && dailyVals[bestIdx] > 0 ? days[bestIdx] : null;

  return (
    <div className="pp-root">
      <div className="adm-head">
        <div>
          <h1 className="adm-h1">Platform <span>Pulse</span></h1>
          <p className="adm-sub">A dedicated trend for every metric that matters.</p>
        </div>
        <div className="adm-head-right">
          <div className="adm-range" role="group" aria-label="Date range">
            {[7, 30, 90, 180].map((r) => (
              <button key={r} className={`adm-range-btn${range === r ? " on" : ""}`} onClick={() => setRange(r)}>{r}d</button>
            ))}
          </div>
          <button className={`pp-switch${compare ? " on" : ""}`} aria-pressed={compare} onClick={() => setCompare(!compare)}>
            <i />vs previous
          </button>
          <button className="adm-icon" onClick={refresh} aria-label="Refresh" title="Refresh">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12a9 9 0 1 1-2.64-6.36" /><path d="M21 3v6h-6" /></svg>
          </button>
        </div>
      </div>

      {summaryErr && !summary && (
        <div className="adm-warn" style={{ marginBottom: 12, alignItems: "center" }}>
          <AlertTriangle size={15} />
          <span>Metric summary unavailable — {summaryErr}.</span>
          <button className="adm-btn sm" style={{ marginLeft: "auto" }} onClick={() => setNonce((n) => n + 1)}>
            <RefreshCw size={12} /> Retry
          </button>
        </div>
      )}

      <div className="pp-cards" ref={tabsRef} role="tablist" aria-label="Metrics" onKeyDown={onTabsKey}>
        {PULSE_META.map((m) => {
          const s = summary?.[m.key];
          const active = m.key === metric;
          const d = s?.delta;
          return (
            <button
              key={m.key}
              role="tab"
              aria-selected={active}
              tabIndex={active ? 0 : -1}
              className={`pp-card${active ? " on" : ""}`}
              style={{ ["--tone" as any]: m.tone }}
              onClick={() => setMetric(m.key)}
            >
              <span className="pp-card-top">
                <span className="pp-card-ico"><PulseIcon name={m.key} size={14} /></span>
                <span className="pp-card-label">{m.label}</span>
              </span>
              <b className="pp-card-value">{s ? nf(Number(s.value ?? 0)) : summaryErr ? "—" : "…"}</b>
              <span className={`pp-card-delta ${d == null ? "flat" : d > 0 ? "up" : d < 0 ? "down" : "flat"}`}>
                {d == null ? "no prior 30d" : `${d > 0 ? "▲" : d < 0 ? "▼" : "◆"} ${Math.abs(d)}% · 30d`}
              </span>
              <PulseSpark points={Array.isArray(s?.spark) ? s.spark.map(Number) : []} tone={m.tone} />
            </button>
          );
        })}
      </div>

      <section className="adm-panel pp-detail" style={{ ["--tone" as any]: meta.tone }}>
        <div className="adm-panel-head pp-detail-head">
          <h2 className="adm-panel-title"><span className="pp-detail-ico"><PulseIcon name={meta.key} size={16} /></span>{meta.label}</h2>
          <div className="pp-mode" role="group" aria-label="Chart mode">
            <button className={`pp-mode-btn${mode === "daily" ? " on" : ""}`} onClick={() => setMode("daily")}>Daily</button>
            <button className={`pp-mode-btn${mode === "cumulative" ? " on" : ""}`} onClick={() => setMode("cumulative")}>Cumulative</button>
          </div>
          <span className="adm-panel-note">{range} days · live</span>
        </div>

        {loading && (
          <div>
            <div className="adm-skel" style={{ height: 280, borderRadius: 14 }} />
            <div className="adm-skel" style={{ height: 64, borderRadius: 12, marginTop: 12 }} />
            <div className="adm-skel" style={{ height: 130, borderRadius: 12, marginTop: 12 }} />
          </div>
        )}

        {!loading && error && (
          <div className="pp-error">
            <p>{error}</p>
            <button className="adm-btn primary" onClick={() => setNonce((n) => n + 1)}>Retry</button>
          </div>
        )}

        {!loading && !error && detail && (
          <>
            <div className="pp-delta-row">
              {compare && deltaPct !== null ? (
                <span className={`pp-delta ${deltaPct > 0 ? "up" : deltaPct < 0 ? "down" : "flat"}`}>
                  {deltaPct > 0 ? "▲" : deltaPct < 0 ? "▼" : "◆"} {Math.abs(deltaPct)}% vs previous {range} days
                </span>
              ) : (
                <span className="pp-delta flat">{compare ? "No baseline in previous period" : "Comparison off"}</span>
              )}
              <span className="pp-context"><b>{nf(Number(summary?.[meta.key]?.value ?? 0))}</b> {meta.context}</span>
            </div>

          <div className="pp-recon">
            <span><em>Before window</em><b>{nf(baseline)}</b></span>
            <i>+</i>
            <span><em>In window</em><b>{nf(total)}</b></span>
            <i>=</i>
            <span className="now"><em>Total now</em><b>{nf(endTotal)}</b></span>
          </div>

          {total === 0 && prevTotal === 0 ? (
              <div className="adm-daily-empty"><BarChart2 size={22} /><span>No {meta.unit} recorded in this period.</span></div>
            ) : (
              <PulseChart
                gid={`pp-area-${meta.key}`}
                days={days} values={values} prevValues={prevValues} prevDays={prevDaily.map((d) => d.day)}
                tone={meta.tone} compare={compare} unit={meta.unit} cumulative={mode === "cumulative"} zeroBased={mode === "daily"}
              />
            )}

            <div className="pp-stats">
              <div><b>{nf(total)}</b><em>In range</em></div>
              <div><b>{nf(prevTotal)}</b><em>Prev period</em></div>
              <div><b>{avg >= 10 ? Math.round(avg).toLocaleString() : avg.toFixed(1)}</b><em>Avg / day</em></div>
              <div><b>{bestDay ? new Date(bestDay + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "—"}</b><em>Best day{bestDay ? ` · ${dailyVals[bestIdx]}` : ""}</em></div>
            </div>

            <PulseBreakdown metric={meta.key} data={detail} />
          </>
        )}
      </section>
    </div>
  );
}

/* ══════════════ daily traffic chart (line) ══════════════ */

function DailyTrafficChart({ series }: { series: { day: string; views: number; visitors: number }[] }) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const plotRef = useRef<HTMLDivElement | null>(null);

  if (!series || series.length === 0) {
    return (
      <div className="adm-daily-empty">
        <BarChart2 size={22} />
        <span>No traffic in this period.</span>
      </div>
    );
  }

const W = 1000, H = 240;
const rawMax = Math.max(...series.map((d) => Math.max(d.views, d.visitors)), 1);
const mag = Math.pow(10, Math.floor(Math.log10(rawMax)));
const max = Math.max(Math.ceil(rawMax / mag) * mag, 4);
const xAt = (i: number) => (i / Math.max(series.length - 1, 1)) * W;
const yAt = (v: number) => H - (v / max) * H;
const line = (key: "views" | "visitors") => {
    const pts = series.map((d, i) => [xAt(i), yAt(d[key])] as const);
    if (pts.length === 1) return `M ${pts[0][0]} ${pts[0][1]}`;
    let path = `M ${pts[0][0]} ${pts[0][1]}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] ?? pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] ?? p2;
      path += ` C ${p1[0] + (p2[0] - p0[0]) / 6} ${p1[1] + (p2[1] - p0[1]) / 6}, ${p2[0] - (p3[0] - p1[0]) / 6} ${p2[1] - (p3[1] - p1[1]) / 6}, ${p2[0]} ${p2[1]}`;
    }
    return path;
  };

  const viewsLine = line("views");
  const visitorsLine = line("visitors");

const area = (path: string) => `${path} L ${W} ${H} L 0 ${H} Z`;
const yTicks = [1, 0.75, 0.5, 0.25, 0].map((t) => Math.round(t * max));

const labelIdx: number[] = [];
  const wanted = Math.min(6, series.length);
  for (let k = 0; k < wanted; k++) labelIdx.push(Math.round((k / Math.max(wanted - 1, 1)) * (series.length - 1)));
  const xLabels = [...new Set(labelIdx)].map((i) => ({
    i,
    text: new Date(series[i].day + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" })
  }));

  const onMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = plotRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = (e.clientX - rect.left) / rect.width;
    setHoverIdx(Math.max(0, Math.min(series.length - 1, Math.round(ratio * (series.length - 1)))));
  };

  const hover = hoverIdx !== null ? series[hoverIdx] : null;
  const tipPct = hoverIdx !== null ? (xAt(hoverIdx) / W) * 100 : 0;
  const tipSide = tipPct > 72 ? "right" : tipPct < 28 ? "left" : "center";

  return (
    <div className="adm-daily-chart-wrap">
      <div className="adm-daily-legend">
        <span><i className="views" />Views</span>
        <span><i className="visitors" />Visitors</span>
        <span className="adm-daily-range">{series.length} days</span>
      </div>

      <div className="adm-line-body">
        <div className="adm-line-yaxis">
          {yTicks.map((v, i) => <span key={i}>{v >= 1000 ? `${(v / 1000).toFixed(v % 1000 === 0 ? 0 : 1)}k` : v}</span>)}
        </div>

        <div className="adm-line-plot" ref={plotRef} onMouseMove={onMove} onMouseLeave={() => setHoverIdx(null)}>
          <svg className="adm-line-svg" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
            <defs>
              <linearGradient id="dlViews" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ec4899" stopOpacity=".34" />
                <stop offset="100%" stopColor="#8b5cf6" stopOpacity="0" />
              </linearGradient>
              <linearGradient id="dlVisitors" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#22d3ee" stopOpacity=".26" />
                <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
              </linearGradient>
              <linearGradient id="dlStrokeV" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#8b5cf6" /><stop offset="100%" stopColor="#ec4899" />
              </linearGradient>
              <linearGradient id="dlStrokeS" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#22d3ee" /><stop offset="100%" stopColor="#38bdf8" />
              </linearGradient>
            </defs>

            {yTicks.map((_, i) => {
              const y = (i / (yTicks.length - 1)) * H;
              return <line key={i} x1="0" y1={y} x2={W} y2={y} stroke="rgba(167,139,250,.09)" strokeDasharray="4 5" vectorEffect="non-scaling-stroke" />;
            })}

            <path d={area(viewsLine)} fill="url(#dlViews)" />
            <path d={area(visitorsLine)} fill="url(#dlVisitors)" />
            <path d={viewsLine} fill="none" stroke="url(#dlStrokeV)" strokeWidth="2.25" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            <path d={visitorsLine} fill="none" stroke="url(#dlStrokeS)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />

            {hover && hoverIdx !== null && (
              <line x1={xAt(hoverIdx)} y1="0" x2={xAt(hoverIdx)} y2={H} stroke="rgba(243,238,255,.28)" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
            )}
          </svg>

          {hover && hoverIdx !== null && (
            <>
              <i className="adm-line-dot views" style={{ left: `${tipPct}%`, top: `${(yAt(hover.views) / H) * 100}%` }} />
              <i className="adm-line-dot visitors" style={{ left: `${tipPct}%`, top: `${(yAt(hover.visitors) / H) * 100}%` }} />
              <div className={`adm-daily-tip ${tipSide}`} style={{ left: `${tipPct}%` }}>
                <b>{new Date(hover.day + "T00:00:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" })}</b>
                <u><i className="views" />{hover.views.toLocaleString()} views</u>
                <u><i className="visitors" />{hover.visitors.toLocaleString()} visitors</u>
              </div>
            </>
          )}
        </div>
      </div>

      <div className="adm-line-xaxis">
        {xLabels.map((l) => <span key={l.i}>{l.text}</span>)}
      </div>
    </div>
  );
}

/** Convert ISO country code to flag emoji */
function countryFlag(code: string): string {
  if (!code || code.length !== 2) return "🌍";
  const base = 127397;
  return String.fromCodePoint(...code.toUpperCase().split("").map((c) => c.charCodeAt(0) + base));
}

/** Convert ISO country code to full name */
function countryName(code: string): string {
  if (!code || code.length !== 2 || code === "unknown") return "Unknown";
  try {
    const names = new Intl.DisplayNames(["en"], { type: "region" });
    return names.of(code.toUpperCase()) || code;
  } catch {
    return code;
  }
}

/* ══════════════ reports tab ══════════════ */

function ReportsTab() {
  const [reports, setReports] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedReport, setSelectedReport] = useState<string | null>(null);
  const [filter, setFilter] = useState<"open" | "investigating" | "resolved" | "dismissed" | "all">("open");
  const toast = useToast();

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (filter !== "all") params.set("status", filter);
    params.set("limit", "50");
    
    fetch(`/api/admin/reports?${params}`)
      .then((r) => r.json())
      .then((d) => { if (d?.ok) setReports(d.reports ?? []); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [filter]);

  const handleAction = async (reportId: string, action: string, notes?: string) => {
    try {
      console.log(`[Reports] Calling action: ${action} on report ${reportId}`);
      const res = await fetch(`/api/admin/reports/${reportId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, notes })
      });
      
      console.log(`[Reports] Response status: ${res.status}`);
      const d = await res.json();
      console.log(`[Reports] Response data:`, d);
      
      if (d?.ok) {
        toast.push({ kind: "ok", msg: `Report ${action.replace("_", " ")} successfully.` });
        setSelectedReport(null);
        // Refresh list
        const params = new URLSearchParams();
        if (filter !== "all") params.set("status", filter);
        params.set("limit", "50");
        const r2 = await fetch(`/api/admin/reports?${params}`);
        const d2 = await r2.json();
        if (d2?.ok) setReports(d2.reports ?? []);
      } else {
        const errorMsg = d?.error ?? `Action failed with status ${res.status}`;
        console.error(`[Reports] Action failed:`, errorMsg);
        toast.push({ kind: "err", msg: errorMsg });
      }
    } catch (err) {
      console.error(`[Reports] Exception:`, err);
      toast.push({ kind: "err", msg: `Action failed: ${err instanceof Error ? err.message : "Unknown error"}` });
    }
  };

  return (
    <>
      <div className="adm-head">
        <div>
          <h1 className="adm-h1">Report <span>queue</span></h1>
          <p className="adm-sub">Community flags for copyright, abuse, and policy problems.</p>
        </div>
        <div className="adm-head-right">
          <button className="adm-btn" onClick={() => { setLoading(true); setFilter(filter); }}><RefreshCw size={14} /> Refresh</button>
        </div>
      </div>

      <div className="adm-toolbar">
        <div className="adm-chips">
          {(["open", "investigating", "resolved", "dismissed", "all"] as const).map((f) => (
            <button key={f} className={`adm-chip${filter === f ? " on" : ""}`} onClick={() => setFilter(f)}>
              {f.charAt(0).toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <SkelRows n={6} />
      ) : reports.length === 0 ? (
        <Empty icon={<Check size={24} />} title="Queue is clear" body={`No ${filter === "all" ? "" : filter} reports found. The community is behaving itself.`} />
      ) : (
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Status</th>
                <th>Reason</th>
                <th>Target</th>
                <th>Details</th>
                <th>Reported</th>
                <th style={{ textAlign: "right" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {reports.map((r) => (
                <tr key={r.id} onClick={() => setSelectedReport(r.id)} style={{ cursor: "pointer" }}>
                  <td>
                    <Pill kind={r.status === "open" ? "hidden" : r.status === "investigating" ? "admin" : r.status === "resolved" ? "live" : "deleted"}>
                      {r.status}
                    </Pill>
                  </td>
                  <td style={{ fontWeight: 600, textTransform: "capitalize" }}>{r.reason?.replace("_", " ")}</td>
                  <td>
                    {r.track_id && <span className="adm-pill" style={{ background: "var(--surf3)", color: "var(--muted)" }}>🎵 Track</span>}
                    {r.comment_id && <span className="adm-pill" style={{ background: "var(--surf3)", color: "var(--muted)" }}>💬 Comment</span>}
                  </td>
                  <td style={{ maxWidth: 300, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: "var(--muted)" }}>
                    {r.details}
                  </td>
                  <td style={{ color: "var(--muted)", fontSize: 12, whiteSpace: "nowrap" }}>{r.created_at ? timeAgo(Date.parse(r.created_at)) : "Unknown"}</td>
                  <td onClick={(e) => e.stopPropagation()}>
                    <div className="adm-row-actions">
                      <button className="adm-mini" onClick={() => setSelectedReport(r.id)} aria-label="View details"><ChevronRight size={13} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selectedReport && (
        <ReportDetailDrawer reportId={selectedReport} onClose={() => setSelectedReport(null)} onAction={handleAction} />
      )}
    </>
  );
}

function ReportDetailDrawer({ reportId, onClose, onAction }: { reportId: string; onClose: () => void; onAction: (id: string, action: string, notes?: string) => void }) {
  const [report, setReport] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState("");

  useEffect(() => {
    setLoading(true);
    fetch(`/api/admin/reports/${reportId}`)
      .then((r) => r.json())
      .then((d) => { if (d?.ok) setReport(d.report); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [reportId]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", key);
    const prev = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", key); document.body.style.overflow = prev; };
  }, [onClose]);

  const handle = async (action: string) => {
    setBusy(action);
    try {
      await onAction(reportId, action, notes.trim() || undefined);
    } finally {
      setBusy("");
    }
  };

  if (loading) {
    return (
      <Overlay>
        <div className="adm-scrim" onMouseDown={onClose} />
        <aside className="adm-drawer">
          <div className="adm-drawer-head"><h3>Loading report…</h3><button className="adm-icon" onClick={onClose}><X size={16} /></button></div>
          <div className="adm-drawer-body"><SkelRows n={4} /></div>
        </aside>
      </Overlay>
    );
  }

  if (!report) {
    return (
      <Overlay>
        <div className="adm-scrim" onMouseDown={onClose} />
        <aside className="adm-drawer">
          <div className="adm-drawer-head"><h3>Report not found</h3><button className="adm-icon" onClick={onClose}><X size={16} /></button></div>
          <div className="adm-drawer-body">
            <Empty icon={<AlertTriangle size={24} />} title="Could not load report" body="The report may have been deleted or you lack permission." actions={<button className="adm-btn primary" onClick={onClose}>Close</button>} />
          </div>
        </aside>
      </Overlay>
    );
  }

  return (
    <Overlay>
      <div className="adm-scrim" onMouseDown={onClose} />
      <aside className="adm-drawer" role="dialog" aria-modal="true" aria-label="Report detail">
        <div className="adm-drawer-head">
          <div className="adm-detail-hero" style={{ flexDirection: "column", alignItems: "flex-start" }}>
            <h3 style={{ marginBottom: 4 }}>{report.reason?.replace("_", " ").toUpperCase()}</h3>
            <Pill kind={report.status === "open" ? "hidden" : report.status === "investigating" ? "admin" : report.status === "resolved" ? "live" : "deleted"}>
              {report.status}
            </Pill>
          </div>
          <button className="adm-icon" onClick={onClose} aria-label="Close panel"><X size={16} /></button>
        </div>

        <div className="adm-drawer-body">
          <dl className="adm-kv">
            <dt>Reported</dt>
            <dd>{report.created_at ? new Date(report.created_at).toLocaleString() : "Unknown"}</dd>
            <dt>Target</dt>
            <dd>
              {report.track_id && <span>🎵 Track</span>}
              {report.comment_id && <span>💬 Comment</span>}
            </dd>
            {report.reporter && <><dt>Reporter</dt><dd>{report.reporter.name} (@{report.reporter.handle})</dd></>}
          </dl>

          <div className="adm-field">
            <label className="adm-label">Details</label>
            <div className="adm-input" style={{ whiteSpace: "pre-wrap", minHeight: 80, cursor: "text" }}>{report.details}</div>
          </div>

          {report.track && (
            <div className="adm-dtrack" style={{ marginTop: 16 }}>
              <img src={report.track.cover_url || coverUrl(report.track.cover_seed, report.track.cover_palette)} alt="" />
              <div className="adm-dtrack-txt">
                <strong>{report.track.title}</strong>
                <div className="adm-dtrack-meta">by {report.track.artist_name || "Unknown"}</div>
              </div>
            </div>
          )}

          {report.comment && (
            <div className="adm-dtrack" style={{ marginTop: 16 }}>
              <div className="adm-dtrack-txt" style={{ paddingLeft: 0 }}>
                <strong>Comment</strong>
                <div className="adm-dtrack-meta">{report.comment.text}</div>
              </div>
            </div>
          )}

          <div className="adm-field" style={{ marginTop: 20 }}>
            <label className="adm-label" htmlFor="res-notes">Resolution Notes</label>
            <textarea
              id="res-notes"
              className="adm-textarea"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add notes about this decision for the audit trail..."
              rows={3}
            />
          </div>
        </div>

        <div className="adm-drawer-foot">
          {report.status === "open" && (
            <button className="adm-btn" onClick={() => handle("investigate")} disabled={!!busy}>
              {busy === "investigate" ? <Loader2 size={13} className="adm-spin" /> : <AlertTriangle size={13} />} Investigate
            </button>
          )}
          <button className="adm-btn" onClick={() => handle("dismiss")} disabled={!!busy}>
            {busy === "dismiss" ? <Loader2 size={13} className="adm-spin" /> : <X size={13} />} Dismiss
          </button>
          
          <div style={{ flex: 1 }} />

          {report.track_id && (
            <>
              <button className="adm-btn danger" onClick={() => handle("hide_track")} disabled={!!busy}>
                {busy === "hide_track" ? <Loader2 size={13} className="adm-spin" /> : <EyeOff size={13} />} Hide Track
              </button>
              <button className="adm-btn danger" onClick={() => handle("delete_track")} disabled={!!busy}>
                {busy === "delete_track" ? <Loader2 size={13} className="adm-spin" /> : <Trash2 size={13} />} Delete Track
              </button>
            </>
          )}
          {report.comment_id && (
            <>
              <button className="adm-btn danger" onClick={() => handle("hide_comment")} disabled={!!busy}>
                {busy === "hide_comment" ? <Loader2 size={13} className="adm-spin" /> : <EyeOff size={13} />} Hide Comment
              </button>
              <button className="adm-btn danger" onClick={() => handle("delete_comment")} disabled={!!busy}>
                {busy === "delete_comment" ? <Loader2 size={13} className="adm-spin" /> : <Trash2 size={13} />} Delete Comment
              </button>
            </>
          )}
          <button className="adm-btn danger" onClick={() => handle("suspend_user")} disabled={!!busy}>
            {busy === "suspend_user" ? <Loader2 size={13} className="adm-spin" /> : <Ban size={13} />} Suspend User
          </button>
          <button className="adm-btn primary" onClick={() => handle("resolve")} disabled={!!busy}>
            {busy === "resolve" ? <Loader2 size={13} className="adm-spin" /> : <Check size={13} />} Resolve
          </button>
        </div>
      </aside>
    </Overlay>
  );
}

export default function AdminConsole() {
  const { currentUser } = useStore();
  const toast = useToast();

  const [gate, setGate] = useState<"loading" | "ok" | "locked" | "signedout">("loading");
  const [role, setRole] = useState<Role>("user");
  const [tab, setTab] = useState<Tab>("overview");
  const [globalQ, setGlobalQ] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);

  const [ov, setOv] = useState<Overview | null>(null);
  const [activity, setActivity] = useState<ActivityItem[]>([]);
  const [ovLoading, setOvLoading] = useState(true);
  const [ovErr, setOvErr] = useState("");

const [liveMix, setLiveMix] = useState<{
  sources: { key: string; label: string; count: number }[];
  total: number; plays: number; likes: number; comments: number;
} | null>(null);
  const [mixLoading, setMixLoading] = useState(true);
  const [mixErr, setMixErr] = useState("");

  const [creators, setCreators] = useState<Creator[]>([]);
  const [cMeta, setCMeta] = useState({ total: 0, page: 1, perPage: 25, hasMore: false });
  const [cQ, setCQ] = useState(""); const [cFilter, setCFilter] = useState("all"); const [cSort, setCSort] = useState("plays");
  const [cLoading, setCLoading] = useState(false); const [cErr, setCErr] = useState("");

  const [tracks, setTracks] = useState<ATrack[]>([]);
  const [tMeta, setTMeta] = useState({ total: 0, page: 1, perPage: 25, hasMore: false });
  const [tQ, setTQ] = useState(""); const [tFilter, setTFilter] = useState("all");
  const [tSource, setTSource] = useState("all"); const [tSort, setTSort] = useState("newest");
  const [tLoading, setTLoading] = useState(false); const [tErr, setTErr] = useState("");
  const [sel, setSel] = useState<Set<string>>(new Set());

  const [reports, setReports] = useState<ReportRow[]>([]);
  const [rLoading, setRLoading] = useState(false); const [rErr, setRErr] = useState("");

  const [drawerCreator, setDrawerCreator] = useState<string | null>(null);
  const [drawerTrack, setDrawerTrack] = useState<ATrack | null>(null);
  const [confirm, setConfirm] = useState<{ title: string; body: string; label: string; run: () => void } | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const canDestroy = role === "admin";

  /* ── gate ── */
  useEffect(() => {
    let alive = true;
    (async () => {
      if (!currentUser) { if (alive) setGate("signedout"); return; }
      const d = await jget("/api/admin/me");
      if (!alive) return;
      if (d.ok && d.isAdmin) { setRole(d.role ?? "moderator"); setGate("ok"); }
      else setGate("locked");
    })();
    return () => { alive = false; };
  }, [currentUser]);

  /* ── keyboard: / focuses search, 1-5 switch tabs ── */
  useEffect(() => {
    if (gate !== "ok") return;
    const onKey = (e: KeyboardEvent) => {
      const el = document.activeElement;
      const typing = el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement;
      if (e.key === "/" && !typing) { e.preventDefault(); searchRef.current?.focus(); }
      if (!typing && !e.metaKey && !e.ctrlKey && /^[1-8]$/.test(e.key)) setTab(TABS[Number(e.key) - 1].id);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [gate]);

  /* ── loaders ── */
const loadOverview = useCallback(async (silent = false) => {
  if (!silent) { setOvLoading(true); setOvErr(""); }
  const d = await jget("/api/admin/overview");
  if (d.ok) { setOv(d.overview); setActivity(d.activity ?? []); }
  else if (!silent) setOvErr(d.error ?? "Could not load the overview.");
  if (!silent) setOvLoading(false);
}, []);

  /* Source mix counts the published catalog only — hidden and deleted stay out of the ring. */
const loadSourceMix = useCallback(async () => {
  setMixLoading(true); setMixErr("");
  const labels: Record<string, string> = { upload: "Uploads", synth: "Synthesized", youtube: "YouTube" };
  const tally: Record<string, number> = { upload: 0, synth: 0, youtube: 0 };
  let plays = 0, likes = 0, comments = 0;
  let page = 1;
  for (let guard = 0; guard < 40; guard++) {
    const d = await jget(`/api/admin/tracks?filter=live&perPage=100&page=${page}&sort=newest`);
    if (!d.ok) { setMixErr(d.error ?? "Could not load the live source mix."); setMixLoading(false); return; }
    const items = (d.items ?? []) as ATrack[];
    for (const t of items) {
      if (t.state !== "live") continue;
      tally[t.source] = (tally[t.source] ?? 0) + 1;
      plays    += Number(t.plays ?? 0);
      likes    += Number(t.likes ?? 0);
      comments += Number(t.comments ?? 0);
    }
    if (!d.hasMore || items.length === 0) break;
    page += 1;
  }
  const sources = (["upload", "synth", "youtube"] as const)
    .map((k) => ({ key: k, label: labels[k], count: tally[k] ?? 0 }))
    .filter((s) => s.count > 0);
  setLiveMix({ sources, total: sources.reduce((a, s) => a + s.count, 0), plays, likes, comments });
  setMixLoading(false);
}, []);

  const loadCreators = useCallback(async (page = cMeta.page) => {
    setCLoading(true); setCErr("");
    const p = new URLSearchParams({ q: cQ, filter: cFilter, sort: cSort, page: String(page), perPage: String(cMeta.perPage) });
    const d = await jget(`/api/admin/creators?${p}`);
    if (d.ok) { setCreators(d.items ?? []); setCMeta({ total: d.total ?? 0, page: d.page ?? 1, perPage: d.perPage ?? 25, hasMore: !!d.hasMore }); }
    else setCErr(d.error ?? "Could not load creators.");
    setCLoading(false);
  }, [cQ, cFilter, cSort, cMeta.page, cMeta.perPage]);

const loadTracks = useCallback(async (page = tMeta.page, silent = false) => {
  if (!silent) { setTLoading(true); setTErr(""); }
  const p = new URLSearchParams({ q: tQ, filter: tFilter, source: tSource, sort: tSort, page: String(page), perPage: String(tMeta.perPage) });
  const d = await jget(`/api/admin/tracks?${p}`);
  if (d.ok) {
    setTracks(d.items ?? []);
    setTMeta({ total: d.total ?? 0, page: d.page ?? 1, perPage: d.perPage ?? 25, hasMore: !!d.hasMore });
    // Only clear the checkbox selection on a user-driven load, never on a background poll.
    if (!silent) setSel(new Set());
  } else if (!silent) {
    setTErr(d.error ?? "Could not load tracks.");
  }
  if (!silent) setTLoading(false);
}, [tQ, tFilter, tSource, tSort, tMeta.page, tMeta.perPage]);

  const loadReports = useCallback(async () => {
    setRLoading(true); setRErr("");
    const d = await jget("/api/reports");
    if (d.ok) setReports(d.reports ?? d.items ?? []);
    else setRErr(d.error ?? "Reports are unavailable.");
    setRLoading(false);
  }, []);

useEffect(() => { 
  if (gate === "ok" && tab === "overview") {
    void loadOverview();
    // Poll every 15 seconds to keep plays and page views fresh
    const id = setInterval(() => void loadOverview(true), 15000);
    return () => clearInterval(id);
  }
}, [gate, tab, loadOverview]);
  useEffect(() => { if (gate === "ok" && tab === "overview") void loadSourceMix(); }, [gate, tab, loadSourceMix]);
  useEffect(() => { if (gate === "ok" && tab === "creators") void loadCreators(1); }, [gate, tab, cQ, cFilter, cSort, cMeta.perPage]); // eslint-disable-line react-hooks/exhaustive-deps
useEffect(() => {
  if (gate !== "ok" || tab !== "tracks") return;
  void loadTracks(1);
  // Refresh plays/likes/comments in the background without flashing skeletons.
  const id = setInterval(() => { void loadTracks(undefined, true); }, 10000);
  return () => clearInterval(id);
}, [gate, tab, tQ, tFilter, tSource, tSort, tMeta.perPage]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (gate === "ok" && tab === "reports") void loadReports(); }, [gate, tab, loadReports]);

  /* ── global search routes to the right tab ── */
  const submitGlobal = (e: React.FormEvent) => {
    e.preventDefault();
    const q = globalQ.trim();
    if (tab === "tracks") setTQ(q);
    else if (tab === "creators") setCQ(q);
    else { setCQ(q); setTab("creators"); }
  };

  const refreshAll = async () => {
    setRefreshing(true);
    if (tab === "overview") await Promise.all([loadOverview(), loadSourceMix()]);
    else if (tab === "creators") await loadCreators();
    else if (tab === "tracks") await loadTracks();
    else if (tab === "reports") await loadReports();
    setRefreshing(false);
    toast.push({ kind: "ok", msg: "Console refreshed." });
  };

  /* ── creator mutation with optimistic update + undo ── */
  const creatorAction = useCallback((c: Creator, action: string) => {
    const run = async () => {
      const before = c;
      const optimistic = (x: Creator): Creator => {
        switch (action) {
          case "suspend": return { ...x, suspended: true, suspendedAt: new Date().toISOString() };
          case "restore": return { ...x, suspended: false, suspendedAt: null };
          case "verify": return { ...x, verified: true };
          case "unverify": return { ...x, verified: false };
          case "official": return { ...x, isOfficial: true };
          case "unofficial": return { ...x, isOfficial: false };
          case "promote": return { ...x, role: "moderator" };
          case "demote": return { ...x, role: "user" };
          default: return x;
        }
      };
      setCreators((p) => p.map((x) => (x.id === c.id ? optimistic(x) : x)));
      setOv((o) => o ? { ...o, topCreators: o.topCreators.map((x) => (x.id === c.id ? optimistic(x) : x)) } : o);

      const r = await jsend(`/api/admin/creators/${encodeURIComponent(c.id)}`, "PATCH", { action });
      if (!r.ok) {
        setCreators((p) => p.map((x) => (x.id === c.id ? before : x)));
        toast.push({ kind: "err", msg: r.error ?? "That change did not stick." });
        return;
      }
      const labels: Record<string, string> = {
        suspend: "suspended", restore: "reinstated", verify: "verified", unverify: "unverified",
        official: "marked official", unofficial: "unmarked", promote: "made moderator", demote: "removed from staff"
      };
      const inverse: Record<string, string> = {
        suspend: "restore", restore: "suspend", verify: "unverify", unverify: "verify",
        official: "unofficial", unofficial: "official", promote: "demote", demote: "promote"
      };
      toast.push({
        kind: "ok", msg: `${c.name} ${labels[action] ?? "updated"}.`,
        action: { label: "Undo", fn: () => { void (async () => { await jsend(`/api/admin/creators/${encodeURIComponent(c.id)}`, "PATCH", { action: inverse[action] }); setCreators((p) => p.map((x) => (x.id === c.id ? before : x))); toast.push({ kind: "info", msg: "Reverted." }); })(); } }
      });
      if (drawerCreator) setDrawerCreator(null);
      void loadOverview();
    };

    if (action === "suspend" || action === "demote") {
      setConfirm({
        title: action === "suspend" ? `Suspend ${c.name}?` : `Remove staff rights from ${c.name}?`,
        body: action === "suspend"
          ? "They keep their catalog but lose standing on the platform. You can reinstate them at any time."
          : "They drop back to a normal creator account. Admin rights are unaffected.",
        label: action === "suspend" ? "Suspend" : "Remove rights",
        run
      });
    } else void run();
  }, [toast, drawerCreator, loadOverview]);

  /* ── track mutation with optimistic update + undo ── */
  const trackAction = useCallback((t: ATrack, action: string) => {
    const run = async () => {
      const nextState: ATrack["state"] = action === "delete" ? "deleted" : action === "hide" ? "hidden" : "live";
      const patch = (x: ATrack): ATrack => ({ ...x, state: nextState, visibility: action === "hide" ? "unlisted" : "public", status: action === "hide" ? x.status : "published" });
      const before = t;
      setTracks((p) => p.map((x) => (x.id === t.id ? patch(x) : x)));

      const r = await jsend(`/api/admin/tracks/${encodeURIComponent(t.id)}`, "PATCH", { action });
      if (!r.ok) {
        setTracks((p) => p.map((x) => (x.id === t.id ? before : x)));
        toast.push({ kind: "err", msg: r.error ?? "That change did not stick." });
        return;
      }
      const labels: Record<string, string> = { hide: "hidden", publish: "published", delete: "deleted", restore: "restored" };
      const inverse: Record<string, string> = { hide: "publish", publish: "hide", delete: "restore", restore: "delete" };
      toast.push({
        kind: "ok", msg: `“${t.title}” ${labels[action]}.`,
        action: { label: "Undo", fn: () => { void (async () => { await jsend(`/api/admin/tracks/${encodeURIComponent(t.id)}`, "PATCH", { action: inverse[action] }); setTracks((p) => p.map((x) => (x.id === t.id ? before : x))); toast.push({ kind: "info", msg: "Reverted." }); })(); } }
      });
      setDrawerTrack(null);
      void loadSourceMix();
      void loadOverview();
    };

    if (action === "delete") {
      setConfirm({ title: `Delete “${t.title}”?`, body: "It disappears from the feed and the artist's profile. Restore is available from the Deleted filter.", label: "Delete", run });
    } else void run();
  }, [toast, loadSourceMix, loadOverview]);

  /* ── bulk ── */
  const bulk = (action: string) => {
    const ids = [...sel];
    if (!ids.length) return;
    const run = async () => {
      const snapshot = tracks;
      const nextState: ATrack["state"] = action === "delete" ? "deleted" : action === "hide" ? "hidden" : "live";
      setTracks((p) => p.map((x) => (sel.has(x.id) ? { ...x, state: nextState, visibility: action === "hide" ? "unlisted" : "public" } : x)));
      setSel(new Set());
      const r = await jsend("/api/admin/tracks", "POST", { ids, action });
      if (!r.ok) { setTracks(snapshot); toast.push({ kind: "err", msg: r.error ?? "Bulk action failed." }); return; }
      void loadSourceMix();
      void loadOverview();
      toast.push({
        kind: "ok", msg: `${r.changed ?? ids.length} track${(r.changed ?? ids.length) === 1 ? "" : "s"} ${action === "delete" ? "deleted" : action === "hide" ? "hidden" : "published"}.`,
        action: { label: "Undo", fn: () => { void (async () => {
          const inverse: Record<string, string> = { hide: "publish", publish: "hide", delete: "restore", restore: "publish" };
          await jsend("/api/admin/tracks", "POST", { ids, action: inverse[action] });
          setTracks(snapshot); toast.push({ kind: "info", msg: "Bulk action reverted." });
        })(); } }
      });
    };
    if (action === "delete") setConfirm({ title: `Delete ${ids.length} tracks?`, body: "All selected tracks leave the feed. You can restore them from the Deleted filter.", label: `Delete ${ids.length}`, run });
    else run();
  };

  const allSelected = tracks.length > 0 && tracks.every((t) => sel.has(t.id));
  const toggleAll = () => setSel(allSelected ? new Set() : new Set(tracks.map((t) => t.id)));
  const toggleOne = (id: string) => setSel((p) => { const n = new Set(p); n.has(id) ? n.delete(id) : n.add(id); return n; });

  const applyView = (v: SavedView) => {
    if (v.tab === "creators") { setCQ(v.q); setCFilter(v.filter); setCSort(v.sort); }
    if (v.tab === "tracks") { setTQ(v.q); setTFilter(v.filter); setTSort(v.sort); setTSource(v.source ?? "all"); }
    setTab(v.tab);
    toast.push({ kind: "ok", msg: `View “${v.name}” applied.` });
  };


  /* ── gates ── */
  if (gate === "loading") {
    return (
      <div className="adm-lock">
        <div className="adm-lock-card">
          <div className="adm-lock-ico" style={{ background: "rgba(139,92,246,.14)", borderColor: "rgba(139,92,246,.32)", color: "var(--violet)" }}>
            <Loader2 size={26} className="adm-spin" />
          </div>
          <h1>Verifying staff access</h1>
          <p>Checking your role against the platform roster…</p>
        </div>
      </div>
    );
  }

  if (gate === "signedout") {
    return (
      <div className="adm-lock">
        <div className="adm-lock-card">
          <div className="adm-lock-ico" style={{ background: "rgba(34,211,238,.14)", borderColor: "rgba(34,211,238,.32)", color: "var(--cyan)" }}><Lock size={26} /></div>
          <h1>Sign in required</h1>
          <p>The staff console is only available to signed-in administrators and moderators.</p>
          <div className="adm-empty-actions">
            <Link className="adm-btn primary" href="/login?next=%2Fadmin"><Shield size={14} /> Sign in</Link>
            <Link className="adm-btn" href="/"><Home size={14} /> Back to feed</Link>
          </div>
        </div>
      </div>
    );
  }

  if (gate === "locked") {
    return (
      <div className="adm-lock">
        <div className="adm-lock-card">
          <div className="adm-lock-ico"><Ban size={26} /></div>
          <h1>Staff access only</h1>
          <p>
            {currentUser?.name ?? "This account"} does not have moderator or administrator rights.
            Ask an existing admin to promote the account from the Creators tab.
          </p>
          <div className="adm-empty-actions">
            <Link className="adm-btn primary" href="/"><Home size={14} /> Back to feed</Link>
            <Link className="adm-btn" href="/analytics"><TrendingUp size={14} /> Your analytics</Link>
          </div>
        </div>
      </div>
    );
  }

  /* ── console ── */
  const pending = ov?.reports?.pending ?? 0;

  return (
    <>
      <header className="adm-bar">
        <Link href="/" className="adm-brand" aria-label="Back to I Love AI Music">
          <span className="adm-brand-mark"><Shield size={17} color="#fff" /></span>
          <span className="adm-brand-txt"><strong>I Love AI Music</strong><em>Backstage</em></span>
        </Link>

        <form className="adm-search" onSubmit={submitGlobal}>
          <Search size={15} />
          <input
            ref={searchRef} value={globalQ} onChange={(e) => setGlobalQ(e.target.value)}
            placeholder={tab === "tracks" ? "Search tracks, artists, prompts…" : "Search creators by name, handle, email…"}
            aria-label="Search the console"
          />
          <span className="adm-kbd">/</span>
        </form>

        <div className="adm-bar-right">
          <span className={`adm-pulse${pending > 0 ? " warn" : ""}`}>
            <i /> {pending > 0 ? `${pending} report${pending === 1 ? "" : "s"} open` : "All clear"}
          </span>
          <button className="adm-icon" onClick={refreshAll} disabled={refreshing} aria-label="Refresh console">
            <RefreshCw size={15} className={refreshing ? "adm-spin" : ""} />
          </button>
          <div className="adm-me">
            {currentUser && <img src={avatarUrl(currentUser.name, currentUser.avatarPalette)} alt="" />}
            <span>{currentUser?.name ?? "Staff"}</span>
            <em>{role}</em>
          </div>
        </div>
      </header>

      <nav className="adm-rail" aria-label="Console sections">
        <div className="adm-rail-label">Backstage</div>
        {TABS.map((t) => (
          <button key={t.id} className={`adm-nav${tab === t.id ? " on" : ""}`} onClick={() => setTab(t.id)} aria-current={tab === t.id}>
            {t.icon}<span>{t.label}</span>
          </button>
        ))}
      </nav>

      <main className="adm-main">
        {/* ═══ OVERVIEW ═══ */}
        {tab === "overview" && (
          <>
            <div className="adm-head">
              <div>
                <h1 className="adm-h1">Platform <span>snapshot</span></h1>
<p className="adm-sub">Everything happening across I Love AI Music, right now.</p>
              </div>
              <div className="adm-head-right">
                <button className="adm-btn" onClick={() => setTab("creators")}><Users size={14} /> Manage creators</button>
                <button className="adm-btn primary" onClick={() => setTab("reports")}><Flag size={14} /> Review queue</button>
              </div>
            </div>

            {ovLoading ? (
              <>
                <div className="adm-stats">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="adm-skel" style={{ height: 122 }} />)}</div>
                <SkelRows n={4} />
              </>
            ) : ovErr ? (
              <Empty icon={<AlertTriangle size={24} />} title="Overview unavailable" body={ovErr}
                actions={<button className="adm-btn primary" onClick={loadOverview}><RefreshCw size={14} /> Try again</button>} />
            ) : ov ? (
              <>
                <div className="adm-stats">
<StatTile icon={<Users size={14} />} label="Creators" value={ov.totals.creators} tone="var(--cyan)" delta={ov.totals.creatorsToday} foot={`${ov.totals.unverified} unverified`} />
<StatTile icon={<Users size={14} />} label="Profile views" value={ov.totals.profileViews ?? 0} tone="var(--cyan)" foot="staff & bots excluded" />
<StatTile icon={<Play size={14} />} label="Total plays" value={liveMix?.plays ?? 0} tone="var(--violet)" foot="real plays · live catalog" />
<StatTile icon={<Eye size={14} />} label="Track page views" value={ov.totals.trackPageViews ?? 0} tone="var(--amber)" foot="page opens, not plays" />
                  <StatTile icon={<Music2 size={14} />} label="Live tracks" value={ov.totals.live} tone="var(--magenta)" delta={ov.totals.tracksToday} foot={`${ov.totals.tracks} total · ${ov.totals.hidden} hidden · ${ov.totals.deleted} deleted`} />
                  <StatTile icon={<Users size={14} />} label="Total Visitors" value={ov.totals.totalVisitors} tone="var(--cyan)" foot="unique visitors" />
                  <StatTile icon={<Heart size={14} />} label="Loves" value={ov.totals.likes} tone="var(--red)" foot="creator appreciation" />
                  <StatTile icon={<MessageCircle size={14} />} label="Comments" value={ov.totals.comments} tone="var(--lime)" foot="conversation volume" />
                  <StatTile icon={<Flag size={14} />} label="Open reports" value={ov.reports.pending} tone="var(--amber)" foot={`${ov.reports.total} lifetime`} />
                </div>

                <div className="adm-grid-2">
                  <section className="adm-panel">
                    <div className="adm-panel-head">
                      <h2 className="adm-panel-title"><TrendingUp size={16} /> Growth · last 30 days</h2>
                      <span className="adm-panel-note">{ov.series.reduce((a, s) => a + s.uploads, 0)} tracks published</span>
                    </div>
                    <GrowthChart series={ov.series} />
                  </section>

                  <section className="adm-panel">
                    <div className="adm-panel-head">
                      <h2 className="adm-panel-title"><Disc3 size={16} /> Source mix</h2>
                      <span className="adm-panel-note">live catalog only</span>
                    </div>
                    {mixLoading && !liveMix ? (
                      <div className="adm-donut-row">
                        <div className="adm-skel" style={{ width: 148, height: 148, borderRadius: "50%", flexShrink: 0 }} />
                        <div className="adm-donut-legend">
                          {[0, 1, 2].map((i) => <div key={i} className="adm-skel" style={{ height: 15 }} />)}
                        </div>
                      </div>
                    ) : mixErr ? (
                      <div className="adm-views-empty" style={{ padding: 18 }}>
                        {mixErr}
                        <button className="adm-btn sm" style={{ marginLeft: 8 }} onClick={() => void loadSourceMix()}>
                          <RefreshCw size={12} /> Retry
                        </button>
                      </div>
                    ) : liveMix ? (
                      <SourceDonut sources={liveMix.sources} total={liveMix.total} caption="LIVE" />
                    ) : null}
                    <div style={{ marginTop: 16, display: "flex", gap: 7, flexWrap: "wrap" }}>
                      <Pill kind="live">{ov.totals.live} live</Pill>
                      <Pill kind="hidden">{ov.totals.hidden} hidden</Pill>
                      <Pill kind="deleted">{ov.totals.deleted} deleted</Pill>
                      <Pill kind="official">{ov.totals.official} official</Pill>
                      {ov.totals.suspended > 0 && <Pill kind="suspended">{ov.totals.suspended} suspended</Pill>}
                    </div>
                  </section>
                </div>

                <div className="adm-grid-2">
                  <section className="adm-panel">
                    <div className="adm-panel-head">
                      <h2 className="adm-panel-title"><Star size={16} /> Top creators by plays</h2>
                      <button className="adm-btn sm" onClick={() => setTab("creators")}>See all <ChevronRight size={12} /></button>
                    </div>
                    {ov.topCreators.length === 0 ? (
                      <div className="adm-views-empty" style={{ padding: 20 }}>No creators yet.</div>
                    ) : (
                      <div className="adm-lead">
                        {ov.topCreators.map((c, i) => (
                          <button className="adm-lead-row" key={c.id} onClick={() => setDrawerCreator(c.id)}>
                            <span className={`adm-rank${i < 3 ? ` g${i + 1}` : ""}`}>{i + 1}</span>
                            <img src={avatarUrl(c.name, c.avatarPalette)} alt="" />
                            <span className="adm-lead-txt">
                              <strong>{c.name}{c.isOfficial && <Star size={11} color="var(--amber)" fill="var(--amber)" />}</strong>
                              <em>@{c.handle} · {c.stats.tracks} track{c.stats.tracks === 1 ? "" : "s"}</em>
                            </span>
                            <span className="adm-lead-num"><b>{nf(c.stats.plays)}</b><em>plays</em></span>
                          </button>
                        ))}
                      </div>
                    )}
                  </section>

                  <section className="adm-panel">
                    <div className="adm-panel-head"><h2 className="adm-panel-title"><Activity size={16} /> Live activity</h2></div>
                    {activity.length === 0 ? (
                      <div className="adm-views-empty" style={{ padding: 20 }}>Nothing has happened yet.</div>
                    ) : (
                      <div className="adm-feed">
                        {activity.map((a, i) => (
                          <Link className="adm-feed-row" key={i} href={a.href}>
                            <span className={`adm-feed-dot ${a.kind}`}>
                              {a.kind === "signup" ? <UserPlus size={11} /> : a.kind === "upload" ? <Music2 size={11} /> : <MessageCircle size={11} />}
                            </span>
                            <span className="adm-feed-txt">{a.label}<time>{timeAgo(a.at)}</time></span>
                          </Link>
                        ))}
                      </div>
                    )}
                  </section>
                </div>

                <section className="adm-panel">
                  <div className="adm-panel-head">
                    <h2 className="adm-panel-title"><Clock size={16} /> Freshest uploads</h2>
                    <button className="adm-btn sm" onClick={() => setTab("tracks")}>Moderate tracks <ChevronRight size={12} /></button>
                  </div>
                  {ov.recentTracks.length === 0 ? (
                    <div className="adm-views-empty" style={{ padding: 20 }}>The catalog is empty.</div>
                  ) : (
                    <div className="adm-table-wrap" style={{ border: "none", background: "transparent" }}>
                      <table className="adm-table" style={{ minWidth: 620 }}>
                        <thead><tr><th>Track</th><th>Source</th><th>State</th><th style={{ textAlign: "right" }}>Plays</th><th style={{ textAlign: "right" }}>Loves</th><th /></tr></thead>
                        <tbody>
                          {ov.recentTracks.map((t) => (
                            <tr key={t.id} onClick={() => setDrawerTrack(t)}>
                              <td>
                                <div className="adm-track-cell">
                                  <img className="adm-cover" src={coverUrl(t.coverSeed, t.coverPalette)} alt="" />
                                  <div className="adm-person-txt"><strong><span>{t.title}</span></strong><em>{t.artistName} · {timeAgo(t.createdAt)}</em></div>
                                </div>
                              </td>
                              <td><SourcePill source={t.source} /></td>
                              <td><Pill kind={t.state}>{t.state}</Pill></td>
                              <td className="adm-td-num">{nf(t.plays)}</td>
                              <td className="adm-td-num">{nf(t.likes)}</td>
                              <td><div className="adm-row-actions"><span className="adm-mini"><ChevronRight size={13} /></span></div></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              </>
            ) : null}
          </>
        )}

        {/* ═══ CREATORS ═══ */}
        {tab === "creators" && (
          <>
            <div className="adm-head">
              <div>
                <h1 className="adm-h1">Creator <span>roster</span></h1>
<p className="adm-sub">Every account, their catalog, and their standing. Click a row for the full drill-down.</p>
</div>
<div className="adm-head-right">
<button className="adm-btn" onClick={() => setTab("overview")}><ArrowLeft size={14} /> Back to overview</button>
                <ViewsMenu tab="creators" current={{ q: cQ, filter: cFilter, sort: cSort }} onApply={applyView} />
                <button className="adm-btn" onClick={() => loadCreators()} disabled={cLoading}><RefreshCw size={14} className={cLoading ? "adm-spin" : ""} /> Refresh</button>
              </div>
            </div>
          
            <div className="adm-toolbar">
              <div className="adm-chips">
                {[
                  { id: "all", label: "Everyone" }, { id: "active", label: "Publishing" }, { id: "empty", label: "No tracks" },
                  { id: "staff", label: "Staff" }, { id: "official", label: "Official" },
                  { id: "unverified", label: "Unverified" }, { id: "suspended", label: "Suspended" }
                ].map((f) => (
                  <button key={f.id} className={`adm-chip${cFilter === f.id ? " on" : ""}`} onClick={() => setCFilter(f.id)}>{f.label}</button>
                ))}
              </div>
              <div className="adm-toolbar-right">
                <div className="adm-search" style={{ maxWidth: 250 }}>
                  <Search size={14} />
                  <input value={cQ} onChange={(e) => setCQ(e.target.value)} placeholder="Name, handle, email…" aria-label="Filter creators" style={{ height: 32, paddingRight: 12 }} />
                </div>
                <select className="adm-select" value={cSort} onChange={(e) => setCSort(e.target.value)} aria-label="Sort creators">
                  <option value="plays">Most plays</option>
                  <option value="tracks">Most tracks</option>
                  <option value="likes">Most loves</option>
                  <option value="newest">Newest first</option>
                  <option value="oldest">Oldest first</option>
                  <option value="name">Name A–Z</option>
                </select>
              </div>
            </div>

            {cLoading && creators.length === 0 ? <SkelRows n={8} /> : cErr ? (
              <Empty icon={<AlertTriangle size={24} />} title="Roster unavailable" body={cErr}
                actions={<button className="adm-btn primary" onClick={() => loadCreators()}><RefreshCw size={14} /> Retry</button>} />
            ) : creators.length === 0 ? (
              <Empty icon={<Users size={24} />} title="No creators match" body="Loosen the filter or clear the search to see the full roster."
                actions={<button className="adm-btn primary" onClick={() => { setCQ(""); setCFilter("all"); }}>Clear filters</button>} />
            ) : (
              <>
                <div className="adm-table-wrap">
                  <table className="adm-table">
                    <thead>
                      <tr>
                        <th>Creator</th><th>Standing</th><th>Joined</th>
                        <th className="sortable" style={{ textAlign: "right" }} onClick={() => setCSort("tracks")}>Tracks{cSort === "tracks" && <span className="sortmark">▾</span>}</th>
                        <th className="sortable" style={{ textAlign: "right" }} onClick={() => setCSort("plays")}>Plays{cSort === "plays" && <span className="sortmark">▾</span>}</th>
                        <th className="sortable" style={{ textAlign: "right" }} onClick={() => setCSort("likes")}>Loves{cSort === "likes" && <span className="sortmark">▾</span>}</th>
                        <th style={{ textAlign: "right" }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {creators.map((c) => (
                        <tr key={c.id} className={c.suspended ? "dim" : ""} onClick={() => setDrawerCreator(c.id)}>
                          <td>
                            <div className="adm-person">
                              <img src={avatarUrl(c.name, c.avatarPalette)} alt="" />
                              <div className="adm-person-txt">
                                <strong>
                                  <span>{c.name}</span>
                                  {c.verified && <BadgeCheck size={13} color="var(--cyan)" />}
                                  {c.isOfficial && <Star size={12} color="var(--amber)" fill="var(--amber)" />}
                                </strong>
                                <em>@{c.handle}{c.email ? ` · ${c.email}` : ""}</em>
                              </div>
                            </div>
                          </td>
                          <td><RolePill c={c} /></td>
                          <td style={{ color: "var(--muted)", fontSize: 12, whiteSpace: "nowrap" }}>{timeAgo(c.createdAt)}</td>
                          <td className="adm-td-num">{nf(c.stats.tracks)}</td>
                          <td className="adm-td-num">{nf(c.stats.plays)}</td>
                          <td className="adm-td-num">{nf(c.stats.likes)}</td>
                          <td onClick={(e) => e.stopPropagation()}>
                            <div className="adm-row-actions">
                              <Link className="adm-mini" href={`/profile/${c.handle}`} target="_blank" aria-label={`Open ${c.name}'s profile`}><ExternalLink size={12} /></Link>
                              {canDestroy && (
                                <>
                                  <button className="adm-mini" onClick={() => creatorAction(c, c.verified ? "unverify" : "verify")} aria-label={c.verified ? "Unverify" : "Verify"}><BadgeCheck size={12} /></button>
                                  <button className="adm-mini" onClick={() => creatorAction(c, c.isOfficial ? "unofficial" : "official")} aria-label="Toggle official"><Star size={12} /></button>
                                  <button className={`adm-mini ${c.suspended ? "good" : "danger"}`} onClick={() => creatorAction(c, c.suspended ? "restore" : "suspend")} aria-label={c.suspended ? "Reinstate" : "Suspend"}>
                                    {c.suspended ? <RotateCcw size={12} /> : <Ban size={12} />}
                                  </button>
                                </>
                              )}
                              <button className="adm-mini" onClick={() => setDrawerCreator(c.id)} aria-label="Open detail"><ChevronRight size={13} /></button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <Pager page={cMeta.page} perPage={cMeta.perPage} total={cMeta.total} hasMore={cMeta.hasMore}
                  onPage={(p) => loadCreators(p)} onPerPage={(n) => setCMeta((m) => ({ ...m, perPage: n, page: 1 }))} />
              </>
            )}
          </>
        )}

{/* ═══ TRACKS ═══ */}
        {tab === "tracks" && (
          <>
            <div className="adm-head">
              <div>
                <h1 className="adm-h1">Catalog <span>moderation</span></h1>
                <p className="adm-sub">Hide, publish, delete and restore. Every action is reversible from the toast.</p>
              </div>
              <div className="adm-head-right">
                <button className="adm-btn" onClick={() => setTab("overview")}><ArrowLeft size={14} /> Back to overview</button>
                <ViewsMenu tab="tracks" current={{ q: tQ, filter: tFilter, sort: tSort, source: tSource }} onApply={applyView} />
                <button className="adm-btn" onClick={() => loadTracks()} disabled={tLoading}><RefreshCw size={14} className={tLoading ? "adm-spin" : ""} /> Refresh</button>
              </div>
            </div>

            <div className="adm-toolbar">
              <div className="adm-chips">
                {[{ id: "all", label: "All" }, { id: "live", label: "Live" }, { id: "hidden", label: "Hidden" }, { id: "deleted", label: "Deleted" }].map((f) => (
                  <button key={f.id} className={`adm-chip${tFilter === f.id ? " on" : ""}`} onClick={() => setTFilter(f.id)}>{f.label}</button>
                ))}
              </div>
              <div className="adm-chips">
                {[{ id: "all", label: "Any source" }, { id: "upload", label: "Uploads" }, { id: "synth", label: "Synth" }, { id: "youtube", label: "YouTube" }].map((f) => (
                  <button key={f.id} className={`adm-chip${tSource === f.id ? " on" : ""}`} onClick={() => setTSource(f.id)}>{f.label}</button>
                ))}
              </div>
              <div className="adm-toolbar-right">
                <div className="adm-search" style={{ maxWidth: 250 }}>
                  <Search size={14} />
                  <input value={tQ} onChange={(e) => setTQ(e.target.value)} placeholder="Title, artist, prompt…" aria-label="Filter tracks" style={{ height: 32, paddingRight: 12 }} />
                </div>
                <select className="adm-select" value={tSort} onChange={(e) => setTSort(e.target.value)} aria-label="Sort tracks">
                  <option value="newest">Newest first</option>
                  <option value="oldest">Oldest first</option>
                  <option value="plays">Most plays</option>
                  <option value="likes">Most loves</option>
                  <option value="comments">Most comments</option>
                  <option value="title">Title A–Z</option>
                </select>
              </div>
            </div>

            {sel.size > 0 && (
              <div className="adm-bulk">
                <Check size={16} />
                <strong>{sel.size} selected</strong>
                <div className="adm-bulk-actions">
                  <button className="adm-btn sm" onClick={() => setSel(new Set())}>Clear</button>
                  {canDestroy ? (
                    <>
                      <button className="adm-btn sm good" onClick={() => bulk("publish")}><Eye size={12} /> Publish</button>
                      <button className="adm-btn sm" onClick={() => bulk("hide")}><EyeOff size={12} /> Hide</button>
                      <button className="adm-btn sm danger" onClick={() => bulk("delete")}><Trash2 size={12} /> Delete</button>
                    </>
                  ) : <span style={{ fontSize: 12, color: "var(--muted)" }}>Admin rights needed for bulk actions.</span>}
                </div>
              </div>
            )}

            {tLoading && tracks.length === 0 ? <SkelRows n={8} /> : tErr ? (
              <Empty icon={<AlertTriangle size={24} />} title="Catalog unavailable" body={tErr}
                actions={<button className="adm-btn primary" onClick={() => loadTracks()}><RefreshCw size={14} /> Retry</button>} />
            ) : tracks.length === 0 ? (
              <Empty icon={<Music2 size={24} />} title="No tracks match" body="Try a different state, source, or search term."
                actions={<button className="adm-btn primary" onClick={() => { setTQ(""); setTFilter("all"); setTSource("all"); }}>Clear filters</button>} />
            ) : (
              <>
                <div className="adm-table-wrap">
                  <table className="adm-table">
                    <thead>
                      <tr>
                        <th style={{ width: 38 }}>
                          <input className="adm-check" type="checkbox" checked={allSelected} onChange={toggleAll} aria-label="Select all tracks on this page" />
                        </th>
                        <th>Track</th><th>Source</th><th>State</th>
                        <th className="sortable" style={{ textAlign: "right" }} onClick={() => setTSort("plays")}>Plays{tSort === "plays" && <span className="sortmark">▾</span>}</th>
                        <th className="sortable" style={{ textAlign: "right" }} onClick={() => setTSort("likes")}>Loves{tSort === "likes" && <span className="sortmark">▾</span>}</th>
                        <th className="sortable" style={{ textAlign: "right" }} onClick={() => setTSort("comments")}>Talk{tSort === "comments" && <span className="sortmark">▾</span>}</th>
                        <th>Published</th><th style={{ textAlign: "right" }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {tracks.map((t) => (
                        <tr key={t.id} className={`${sel.has(t.id) ? "sel" : ""}${t.state === "deleted" ? " dim" : ""}`} onClick={() => setDrawerTrack(t)}>
                          <td onClick={(e) => e.stopPropagation()}>
                            <input className="adm-check" type="checkbox" checked={sel.has(t.id)} onChange={() => toggleOne(t.id)} aria-label={`Select ${t.title}`} />
                          </td>
                          <td>
                            <div className="adm-track-cell">
                              <img className="adm-cover" src={coverUrl(t.coverSeed, t.coverPalette)} alt="" />
                              <div className="adm-person-txt"><strong><span>{t.title}</span></strong><em>{t.artistName} · @{t.artistHandle}</em></div>
                            </div>
                          </td>
                          <td><SourcePill source={t.source} /></td>
                          <td><Pill kind={t.state}>{t.state}</Pill></td>
                          <td className="adm-td-num">{nf(t.plays)}</td>
                          <td className="adm-td-num">{nf(t.likes)}</td>
                          <td className="adm-td-num">{nf(t.comments)}</td>
                          <td style={{ color: "var(--muted)", fontSize: 12, whiteSpace: "nowrap" }}>{timeAgo(t.createdAt)}</td>
                          <td onClick={(e) => e.stopPropagation()}>
                            <div className="adm-row-actions">
                              <Link className="adm-mini" href={`/${t.artistHandle}/${trackSlug(t.title)}`} target="_blank" aria-label={`Open ${t.title}`}><ExternalLink size={12} /></Link>
                              {canDestroy && t.state !== "deleted" && (
                                <button className="adm-mini" onClick={() => trackAction(t, t.state === "hidden" ? "publish" : "hide")} aria-label={t.state === "hidden" ? "Publish" : "Hide"}>
                                  {t.state === "hidden" ? <Eye size={12} /> : <EyeOff size={12} />}
                                </button>
                              )}
                              {canDestroy && (
                                <button className={`adm-mini ${t.state === "deleted" ? "good" : "danger"}`} onClick={() => trackAction(t, t.state === "deleted" ? "restore" : "delete")} aria-label={t.state === "deleted" ? "Restore" : "Delete"}>
                                  {t.state === "deleted" ? <RotateCcw size={12} /> : <Trash2 size={12} />}
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <Pager page={tMeta.page} perPage={tMeta.perPage} total={tMeta.total} hasMore={tMeta.hasMore}
                  onPage={(p) => loadTracks(p)} onPerPage={(n) => setTMeta((m) => ({ ...m, perPage: n, page: 1 }))} />
              </>
            )}
          </>
        )}

{/* ═══ PROFILE VIEWS ═══ */}
{tab === "profileviews" && <ProfileViewsTab />}
{/* ═══ REPORTS ═══ */}
{tab === "reports" && <ReportsTab />}

        {/* ═══ INSIGHTS ═══ */}
        {tab === "insights" && <InsightsTab />}

{/* ═══ SYSTEM ═══ */}
{tab === "system" && (<><SystemTab onBack={() => setTab("overview")} /><DigestPanel /></>)}

{/* ═══ PLATFORM PULSE ═══ */}
{tab === "pulse" && <PlatformPulseTab />}
{/* ═══ CHALLENGES ═══ */}
{tab === "challenges" && <ChallengesTab />}
</main>

<nav className="adm-tabs-mobile" aria-label="Console sections">
{TABS.map((t) => (
<button key={t.id} className={`adm-tab-m${tab === t.id ? " on" : ""}`} onClick={() => setTab(t.id)} aria-current={tab === t.id}>
{t.icon}<span>{t.short ?? t.label}</span>
</button>
))}
</nav>

      {drawerCreator && (
        <CreatorDrawer
          id={drawerCreator} canDestroy={canDestroy}
          onClose={() => { setDrawerCreator(null); if (tab === "creators") void loadCreators(); }}
          onCreatorAction={creatorAction} onTrackAction={trackAction}
        />
      )}
      {drawerTrack && <TrackDrawer track={drawerTrack} canDestroy={canDestroy} onClose={() => setDrawerTrack(null)} onAction={trackAction} />}

      <ConfirmDialog
        open={!!confirm} onClose={() => setConfirm(null)}
        onConfirm={() => { confirm?.run(); }}
        title={confirm?.title ?? ""} body={<p>{confirm?.body ?? ""}</p>}
        confirmLabel={confirm?.label ?? "Confirm"}
      />
    </>
  );
}