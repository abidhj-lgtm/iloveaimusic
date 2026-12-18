"use client";

import { useEffect, useRef, useState, useMemo } from "react";
import Link from "next/link";
import { Play, ArrowDownAZ, Flame, Heart } from "lucide-react";
import { HomeHeader } from "./home-header";
import { FreshDropsRail } from "./fresh-drops-rail";
import { toPlayerTrack } from "@/components/player/track-registry";
import { PLAY_EVENT, type PlayRequestDetail } from "@/components/player/player-dock";
import { trackMatchesMood } from "@/lib/mood-aliases";
import type { HomeData, HomeTrack } from "@/server/home-data";

const PAGE_SIZE = 20;
type SortKey = "new" | "trending" | "liked";

function sortTracks(tracks: HomeTrack[], sort: SortKey): HomeTrack[] {
  const copy = [...tracks];
  switch (sort) {
    case "trending": return copy.sort((a, b) => (b.plays || 0) - (a.plays || 0));
    case "liked": return copy.sort((a, b) => (b.likeCount || 0) - (a.likeCount || 0));
    case "new": default: return copy.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  }
}

/** Play through the persistent dock — never reload the page. */
function playNow(tracks: HomeTrack[], index: number) {
  const payload = tracks.map((t) =>
    toPlayerTrack(t, { name: t.artistName, handle: t.artistHandle })
  );
  if (!payload.length) return;
  window.dispatchEvent(
    new CustomEvent<PlayRequestDetail>(PLAY_EVENT, {
      detail: { tracks: payload, index: Math.max(0, index), startAt: 0 },
    })
  );
}

/** thumbKey may be a URL or a raw storage key — normalise both. */
function coverSrc(t: HomeTrack): string | null {
  const key = (t as any).thumbKey;
  if (typeof key === "string" && key) {
    if (/^(https?:|blob:|data:|\/)/.test(key)) return key;
    return `/api/media/cover/${encodeURIComponent(key)}`;
  }
  if (t.youtubeId) return `https://img.youtube.com/vi/${t.youtubeId}/maxresdefault.jpg`;
  return null;
}

function FilteredSections({ data }: { data: HomeData }) {
  const [currentMood, setCurrentMood] = useState("all");
  const [currentSort, setCurrentSort] = useState<SortKey>("new");

  // Read URL params on the client only, and re-read on back/forward.
  useEffect(() => {
    const read = () => {
      const params = new URLSearchParams(window.location.search);
      setCurrentMood(params.get("mood") || "all");
      setCurrentSort((params.get("sort") || "new") as SortKey);
    };
    read();
    window.addEventListener("popstate", read);
    return () => window.removeEventListener("popstate", read);
  }, []);

  const filteredByMood = useMemo(
    () => currentMood === "all" ? data.all : data.all.filter((t) => trackMatchesMood(t.stylePrompt, currentMood)),
    [data.all, currentMood]
  );

  const sorted = useMemo(() => sortTracks(filteredByMood, currentSort), [filteredByMood, currentSort]);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const sentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => { setVisibleCount(PAGE_SIZE); }, [currentMood, currentSort]);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel) return;
    const observer = new IntersectionObserver(
      (entries) => { if (entries[0].isIntersecting) setVisibleCount((c) => Math.min(c + PAGE_SIZE, sorted.length)); },
      { rootMargin: "200px" }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [sorted.length]);

  const visibleTracks = sorted.slice(0, visibleCount);
  const hasMore = visibleCount < sorted.length;
  const isFiltered = currentMood !== "all";

  const containerStyle = {
    maxWidth: "1240px",
    margin: "0",
    padding: "8px 24px 120px",
    display: "flex",
    flexDirection: "column",
    gap: "44px",
    color: "#f3eeff"
  };

  if (data.all.length === 0) {
    return (
      <div style={{ ...containerStyle, padding: "80px 24px", textAlign: "center" }}>
        <h2 style={{ fontSize: "24px", fontWeight: 700, marginBottom: "12px", color: "#fff" }}>The studio is quiet.</h2>
        <p style={{ color: "#a1a1aa", marginBottom: "24px" }}>Be the first to upload a track and bring the feed to life.</p>
        <Link href="/create" style={{ background: "linear-gradient(135deg, #8b5cf6, #ec4899)", color: "#fff", padding: "10px 20px", borderRadius: "8px", textDecoration: "none", fontWeight: 600, display: "inline-block" }}>Create Track</Link>
      </div>
    );
  }

  if (isFiltered) {
    return (
      <section style={containerStyle}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "24px" }}>
          <h2 style={{ fontSize: "20px", fontWeight: 800, color: "#f3eeff", margin: 0, letterSpacing: "-.02em" }}>Results for "{currentMood}" ({filteredByMood.length})</h2>
          <SortControl currentSort={currentSort} onSortChange={setCurrentSort} />
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: "24px" }}>
          {visibleTracks.map((track, i) => (
            <TrackCard key={track.id} track={track} queue={visibleTracks} index={i} />
          ))}
        </div>
        {hasMore && <div ref={sentinelRef} style={{ height: "40px" }} aria-hidden />}
      </section>
    );
  }

  return (
    <div style={containerStyle}>
      <HomeHeader />

      {data.quickPicks.length > 0 && (
        <section className="section">
          <h2 style={{ fontSize: "20px", fontWeight: 800, marginBottom: "16px", color: "#f3eeff", letterSpacing: "-.02em" }}>⚡ Quick Picks</h2>
          <div>
            {data.quickPicks.map((track, i) => (
              <QuickPickRow key={track.id} track={track} index={i} queue={data.quickPicks} />
            ))}
          </div>
        </section>
      )}

      {data.fresh.length > 0 && <FreshDropsRail tracks={data.fresh} title="🆕 Fresh Drops" />}
      {data.trending.length > 0 && <FreshDropsRail tracks={data.trending} title="🔥 Trending" />}

      <section className="section">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
          <h2 style={{ fontSize: "20px", fontWeight: 800, color: "#f3eeff", margin: 0, letterSpacing: "-.02em" }}>All Tracks</h2>
          <SortControl currentSort={currentSort} onSortChange={setCurrentSort} />
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: "24px" }}>
          {visibleTracks.map((track, i) => (
            <TrackCard key={track.id} track={track} queue={visibleTracks} index={i} />
          ))}
        </div>
        {hasMore && <div ref={sentinelRef} style={{ height: "40px" }} aria-hidden />}
      </section>
    </div>
  );
}

function SortControl({ currentSort, onSortChange }: { currentSort: SortKey; onSortChange: (sort: SortKey) => void }) {
  const options: { key: SortKey; label: string; icon: React.ElementType }[] = [
    { key: "new", label: "New", icon: ArrowDownAZ },
    { key: "trending", label: "Trending", icon: Flame },
    { key: "liked", label: "Most liked", icon: Heart },
  ];

  return (
    <div style={{ display: "flex", gap: "4px", background: "rgba(255,255,255,0.04)", borderRadius: "999px", padding: "4px" }}>
      {options.map((opt) => {
        const isActive = currentSort === opt.key;
        const Icon = opt.icon;
        return (
          <button
            key={opt.key}
            onClick={() => onSortChange(opt.key)}
            style={{
              display: "flex", alignItems: "center", gap: "6px", padding: "6px 12px", borderRadius: "999px",
              fontSize: "12px", fontWeight: 600, textDecoration: "none", border: "none", cursor: "pointer",
              background: isActive ? "rgba(255,255,255,0.1)" : "transparent",
              color: isActive ? "#fff" : "#a1a1aa", transition: "background 150ms, color 150ms"
            }}>
            <Icon size={13} /> {opt.label}
          </button>
        );
      })}
    </div>
  );
}

function TrackCard({ track, queue, index = 0 }: { track: HomeTrack; queue?: HomeTrack[]; index?: number }) {
  const palette = Number(track.coverPalette ?? 0);
  const coverBg = `linear-gradient(135deg, hsl(${palette * 36}, 70%, 20%), hsl(${palette * 36 + 40}, 70%, 40%))`;
  const cover = coverSrc(track);
  const fallbackCoverUrl = track.youtubeId ? `https://img.youtube.com/vi/${track.youtubeId}/hqdefault.jpg` : null;

  return (
    <div style={{ position: "relative" }}>
      <Link href={`/track/${track.id}`} style={{ textDecoration: "none", color: "inherit", display: "block" }}>
        <div style={{ position: "relative", aspectRatio: "1/1", borderRadius: "8px", overflow: "hidden", background: coverBg, transition: "transform 150ms ease-out" }}>
          {cover && (
            <img src={cover} alt={track.title || "Track"} loading="lazy"
              onError={(e: any) => { if (fallbackCoverUrl && e.currentTarget.src !== fallbackCoverUrl) e.currentTarget.src = fallbackCoverUrl; }}
              style={{ width: "100%", height: "100%", objectFit: "cover", position: "absolute", top: 0, left: 0 }} />
          )}
          <button
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              playNow(queue && queue.length ? queue : [track], queue && queue.length ? index : 0);
            }}
            style={{
              position: "absolute",
              bottom: "10px",
              left: "10px",
              width: "40px",
              height: "40px",
              borderRadius: "999px",
              background: "rgba(0, 0, 0, 0.7)",
              backdropFilter: "blur(8px)",
              border: "1.5px solid rgba(255, 255, 255, 0.25)",
              color: "#fff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              transition: "transform 150ms ease-out, background 150ms ease-out",
              boxShadow: "0 6px 12px rgba(0, 0, 0, 0.4)"
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = "scale(1.08)";
              e.currentTarget.style.background = "linear-gradient(135deg, #8b5cf6, #ec4899)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = "scale(1)";
              e.currentTarget.style.background = "rgba(0, 0, 0, 0.7)";
            }}
            aria-label={`Play ${track.title}`}>
            <Play size={18} fill="#fff" />
          </button>
        </div>
      </Link>
      <div style={{ marginTop: "12px", minWidth: "0", maxWidth: "100%", overflow: "hidden" }}>
        <Link href={`/track/${track.id}`} style={{ textDecoration: "none", color: "inherit", display: "block", overflow: "hidden" }}>
          <div style={{ fontWeight: 750, fontSize: "13.5px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", color: "#f3eeff", width: "100%" }}>
            {track.title || "Untitled"}
          </div>
        </Link>
        <Link href={`/profile/${track.artistHandle || "unknown"}`} style={{ textDecoration: "none", color: "inherit", display: "block", marginTop: "4px", overflow: "hidden" }}>
          <div style={{ fontSize: "11.5px", fontWeight: 600, color: "#a99ec9", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", width: "100%" }}>
            {track.artistName || "Unknown artist"}
          </div>
        </Link>
      </div>
    </div>
  );
}

function QuickPickRow({ track, index, queue }: { track: HomeTrack; index: number; queue?: HomeTrack[] }) {
  const palette = Number(track.coverPalette ?? 0);
  const coverBg = `linear-gradient(135deg, hsl(${palette * 36}, 70%, 20%), hsl(${palette * 36 + 40}, 70%, 40%))`;
  const cover = coverSrc(track);
  const fallbackCoverUrl = track.youtubeId ? `https://img.youtube.com/vi/${track.youtubeId}/hqdefault.jpg` : null;
  const durationSec = Number(track.duration ?? 0);
  const durationStr = durationSec > 0 ? `${Math.floor(durationSec / 60)}:${String(Math.floor(durationSec % 60)).padStart(2, "0")}` : "--:--";
  const [hover, setHover] = useState(false);

  const handlePlay = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    playNow(queue && queue.length ? queue : [track], queue && queue.length ? index : 0);
  };

  return (
    <div
      style={{
        display: "flex", alignItems: "center", gap: "12px", padding: "8px 10px", borderRadius: "12px",
        transition: "background .15s ease, border-color .15s ease",
        border: `1px solid ${hover ? "rgba(255,255,255,.07)" : "transparent"}`,
        background: hover ? "rgba(255,255,255,.04)" : "transparent",
        cursor: "pointer"
      }}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}>
      <div style={{ position: "relative", width: "44px", height: "44px", borderRadius: "9px", background: coverBg, flexShrink: 0, overflow: "hidden" }}>
        {cover && (
          <img src={cover} alt={track.title || "Track"} loading="lazy"
            onError={(e: any) => { if (fallbackCoverUrl && e.currentTarget.src !== fallbackCoverUrl) e.currentTarget.src = fallbackCoverUrl; }}
            style={{ width: "100%", height: "100%", objectFit: "cover", position: "absolute", top: 0, left: 0 }} />
        )}
        <button onClick={handlePlay}
          aria-label={`Play ${track.title}`}
          style={{
            position: "absolute", inset: 0, margin: "auto",
            width: "32px", height: "32px", borderRadius: "999px",
            background: "linear-gradient(135deg, #8b5cf6, #ec4899)",
            border: "none", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center",
            cursor: "pointer", opacity: hover ? 1 : 0.85,
            transform: hover ? "scale(1.06)" : "scale(1)",
            transition: "opacity 150ms ease-out, transform 150ms ease-out",
            boxShadow: "0 4px 10px rgba(0,0,0,.45)"
          }}>
          <Play size={16} fill="#fff" />
        </button>
      </div>
      <Link href={`/track/${track.id}`} style={{ flex: 1, minWidth: 0, textDecoration: "none", color: "inherit", display: "flex", flexDirection: "column", gap: "2px" }}>
        <div style={{ fontWeight: 750, fontSize: "13.5px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", color: "#f3eeff" }}>
          {track.title || "Untitled"}
        </div>
        <div style={{ fontSize: "11.5px", fontWeight: 600, color: "#7a6f9c", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
          {track.artistName || "Unknown artist"}
        </div>
      </Link>
      <div style={{ fontSize: "11px", color: "#7a6f9c", fontVariantNumeric: "tabular-nums", flexShrink: 0, fontWeight: 800 }}>
        {durationStr}
      </div>
    </div>
  );
}

export function HomeSections({ data }: { data: HomeData }) {
  if (!data || !data.all) {
    return (
      <div style={{ padding: "80px 24px", textAlign: "center" }}>
        <h2 style={{ fontSize: "24px", fontWeight: 700, color: "#fff", marginBottom: "12px" }}>Data unavailable.</h2>
        <p style={{ color: "#a1a1aa" }}>Please try refreshing the page.</p>
      </div>
    );
  }
  return <FilteredSections data={data} />;
}