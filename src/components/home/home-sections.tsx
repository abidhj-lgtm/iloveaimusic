// src/components/home/home-sections.tsx

"use client";

import { useEffect, useRef, useState, useMemo } from "react";
import Link from "next/link";
import { ArrowDownAZ, Flame, Heart } from "lucide-react";
import { HomeHeader } from "./home-header";
import { FreshDropsRail } from "./fresh-drops-rail";
import { QuickPicks } from "./quick-picks";
import { TrackGridCard } from "./track-grid-card";
import { trackMatchesMood } from "@/lib/mood-aliases";
import type { HomeData, HomeTrack } from "@/server/home-data";

const PAGE_SIZE = 24;
type SortKey = "new" | "trending" | "liked";

function sortTracks(tracks: HomeTrack[], sort: SortKey): HomeTrack[] {
  const copy = [...tracks];
  switch (sort) {
    case "trending": return copy.sort((a, b) => (b.plays || 0) - (a.plays || 0));
    case "liked":    return copy.sort((a, b) => (b.likeCount || 0) - (a.likeCount || 0));
    default:         return copy.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  }
}

function SortControl({
  currentSort,
  onSortChange,
}: {
  currentSort: SortKey;
  onSortChange: (s: SortKey) => void;
}) {
  const options: { key: SortKey; label: string; icon: React.ElementType }[] = [
    { key: "new", label: "New", icon: ArrowDownAZ },
    { key: "trending", label: "Trending", icon: Flame },
    { key: "liked", label: "Most liked", icon: Heart },
  ];

  return (
    <div className="sc">
      {options.map((opt) => {
        const Icon = opt.icon;
        const active = currentSort === opt.key;
        return (
          <button
            key={opt.key}
            type="button"
            className={`sc-btn${active ? " on" : ""}`}
            onClick={() => onSortChange(opt.key)}
            aria-pressed={active}
          >
            <Icon size={13} /> {opt.label}
          </button>
        );
      })}
      <style jsx>{`
        .sc {
          display: flex; gap: 4px; padding: 4px;
          border-radius: 99px; background: rgba(255, 255, 255, 0.04);
        }
        .sc-btn {
          display: flex; align-items: center; gap: 6px;
          padding: 6px 12px; border-radius: 99px;
          font-family: inherit; font-size: 12px; font-weight: 650;
          border: none; cursor: pointer;
          background: transparent; color: #a99ec9;
          transition: background 0.15s, color 0.15s;
        }
        .sc-btn:hover { color: #f3eeff; }
        .sc-btn.on { background: rgba(255, 255, 255, 0.1); color: #fff; }
        .sc-btn:focus-visible { outline: 2px solid #22d3ee; outline-offset: 2px; }
      `}</style>
    </div>
  );
}

function FilteredSections({ data }: { data: HomeData }) {
  const [mood, setMood] = useState("all");
  const [sort, setSort] = useState<SortKey>("new");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const filtered = useMemo(
    () => (mood === "all" ? data.all : data.all.filter((t) => trackMatchesMood(t.stylePrompt, mood))),
    [data.all, mood]
  );

  const sorted = useMemo(() => sortTracks(filtered, sort), [filtered, sort]);

  useEffect(() => { setVisibleCount(PAGE_SIZE); }, [mood, sort]);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setVisibleCount((c) => Math.min(c + PAGE_SIZE, sorted.length));
        }
      },
      { rootMargin: "300px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [sorted.length]);

  const visible = sorted.slice(0, visibleCount);
  const hasMore = visibleCount < sorted.length;
  const isFiltered = mood !== "all";

  if (data.all.length === 0) {
    return (
      <div className="hs-empty">
        <h2>The studio is quiet.</h2>
        <p>Be the first to upload a track and bring the feed to life.</p>
        <Link href="/create" className="hs-cta">Create Track</Link>
        <style jsx>{`
          .hs-empty { width: 100%; padding: 80px 32px; text-align: center; color: #f3eeff; }
          .hs-empty h2 { font-size: 24px; font-weight: 800; margin: 0 0 12px; }
          .hs-empty p { color: #a99ec9; margin: 0 0 24px; }
          .hs-cta {
            display: inline-block; padding: 10px 20px; border-radius: 10px;
            background: linear-gradient(135deg, #8b5cf6, #ec4899);
            color: #fff; font-weight: 700; text-decoration: none;
          }
        `}</style>
      </div>
    );
  }

  return (
    <div className="hs">
      <HomeHeader mood={mood} onMood={setMood} />

      {!isFiltered && (
        <>
          {data.quickPicks.length > 0 && <QuickPicks tracks={data.quickPicks} />}
          {data.fresh.length > 0 && <FreshDropsRail tracks={data.fresh} title="🆕 Fresh Drops" />}
          {data.trending.length > 0 && <FreshDropsRail tracks={data.trending} title="🔥 Trending" />}
        </>
      )}

      <section className="hs-sec">
        <div className="hs-sec-head">
          <h2 className="hs-sec-title">
            {isFiltered ? `Results for “${mood}” (${filtered.length})` : "All Tracks"}
          </h2>
          <SortControl currentSort={sort} onSortChange={setSort} />
        </div>

        <div className="hs-grid">
          {visible.map((track, i) => (
            <TrackGridCard key={track.id} track={track} queue={visible} index={i} />
          ))}
        </div>

        {hasMore && <div ref={sentinelRef} className="hs-sentinel" aria-hidden />}
      </section>

      <style jsx>{`
        /* ── fluid: fills the desktop viewport, no 1240px cap ── */
        .hs {
          width: 100%;
          max-width: none;
          margin: 0;
          padding: 8px 32px 120px;
          display: flex;
          flex-direction: column;
          gap: 44px;
          color: #f3eeff;
          min-width: 0;
        }

        .hs-sec { min-width: 0; }
        .hs-sec-head {
          display: flex; align-items: center; justify-content: space-between;
          gap: 16px; flex-wrap: wrap; margin-bottom: 18px;
        }
        .hs-sec-title {
          margin: 0; font-size: 20px; font-weight: 800; letter-spacing: -0.02em;
        }

        /* auto-fill adds columns as the viewport widens */
        .hs-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
          gap: 24px;
        }
        .hs-sentinel { height: 40px; }

        @media (min-width: 2000px) {
          .hs { padding: 8px 48px 120px; gap: 52px; }
          .hs-grid { grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 28px; }
        }
        @media (max-width: 1024px) {
          .hs { padding: 8px 24px 120px; gap: 36px; }
          .hs-grid { gap: 18px; }
        }
        @media (max-width: 768px) {
          .hs { padding: 8px 16px 140px; gap: 32px; }
          .hs-grid { grid-template-columns: repeat(2, 1fr); gap: 16px; }
          .hs-sec-title { font-size: 17px; }
        }
        @media (max-width: 420px) {
          .hs-grid { grid-template-columns: 1fr; }
        }
      `}</style>
    </div>
  );
}

export function HomeSections({ data }: { data: HomeData }) {
  if (!data || !data.all) {
    return (
      <div style={{ width: "100%", padding: "80px 32px", textAlign: "center", color: "#f3eeff" }}>
        <h2 style={{ fontSize: 24, fontWeight: 800, marginBottom: 12 }}>Data unavailable.</h2>
        <p style={{ color: "#a99ec9" }}>Please try refreshing the page.</p>
      </div>
    );
  }
  return <FilteredSections data={data} />;
}