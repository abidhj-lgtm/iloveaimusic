"use client";

import { FreshDropsRail } from "./fresh-drops-rail";
import type { HomeData, HomeTrack } from "@/server/home-data";

interface HomeSectionsProps {
  data: HomeData;
}

export function HomeSections({ data }: HomeSectionsProps) {
  const { fresh, trending, quickPicks, artists, all } = data;

  // If completely empty (e.g., right after you wiped the DB)
  if (all.length === 0) {
    return (
      <div className="empty-state" style={{ padding: "80px 24px", textAlign: "center" }}>
        <h2 style={{ fontSize: "24px", fontWeight: 700, marginBottom: "12px" }}>The studio is quiet.</h2>
        <p style={{ color: "var(--muted)", marginBottom: "24px" }}>Be the first to upload a track and bring the feed to life.</p>
        <a href="/create" className="btn-primary">Create Track</a>
      </div>
    );
  }

  return (
    <div className="home-feed" style={{ display: "flex", flexDirection: "column", gap: "48px", padding: "24px 0" }}>
      
      {/* 1. Quick Picks (Dense, instant-play rows) */}
      {quickPicks.length > 0 && (
        <section>
          <h2 className="section-title" style={{ fontSize: "22px", fontWeight: 700, marginBottom: "16px" }}>⚡ Quick Picks</h2>
          <div className="quick-picks-list">
            {quickPicks.map((track) => (
              <QuickPickRow key={track.id} track={track} />
            ))}
          </div>
        </section>
      )}

      {/* 2. Fresh Drops (Your existing horizontal rail, now fed real data) */}
      {fresh.length > 0 && <FreshDropsRail tracks={fresh} />}

      {/* 3. Trending */}
      {trending.length > 0 && (
        <section>
          <h2 className="section-title" style={{ fontSize: "22px", fontWeight: 700, marginBottom: "16px" }}>🔥 Trending</h2>
          <FreshDropsRail tracks={trending} />
        </section>
      )}

      {/* 4. All Tracks Feed */}
      <section>
        <h2 className="section-title" style={{ fontSize: "22px", fontWeight: 700, marginBottom: "16px" }}>All Tracks</h2>
        <div className="track-grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: "24px" }}>
          {all.map((track) => (
            <div key={track.id} className="track-card">
              <a href={`/track/${track.id}`} style={{ textDecoration: "none", color: "inherit" }}>
                <div 
                  className="cover" 
                  style={{ 
                    aspectRatio: "1/1", 
                    background: `linear-gradient(135deg, hsl(${track.coverPalette * 36}, 70%, 20%), hsl(${track.coverPalette * 36 + 40}, 70%, 40%))`, 
                    borderRadius: "8px", 
                    marginBottom: "8px" 
                  }} 
                />
                <div className="title" style={{ fontWeight: 600, fontSize: "14px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {track.title}
                </div>
                <div className="artist" style={{ fontSize: "12px", color: "var(--muted)" }}>
                  {track.artistName}
                </div>
              </a>
            </div>
          ))}
        </div>
      </section>

    </div>
  );
}

// Simple inline component for Quick Picks
function QuickPickRow({ track }: { track: HomeTrack }) {
  return (
    <a 
      href={`/track/${track.id}`} 
      className="quick-pick-row" 
      style={{ 
        display: "flex", 
        alignItems: "center", 
        gap: "12px", 
        padding: "8px 0", 
        borderBottom: "1px solid rgba(255,255,255,0.05)", 
        textDecoration: "none", 
        color: "inherit" 
      }}
    >
      <div 
        className="cover" 
        style={{ 
          width: "48px", 
          height: "48px", 
          borderRadius: "4px", 
          background: `linear-gradient(135deg, hsl(${track.coverPalette * 36}, 70%, 20%), hsl(${track.coverPalette * 36 + 40}, 70%, 40%))`, 
          flexShrink: 0 
        }} 
      />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 500, fontSize: "14px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
          {track.title}
        </div>
        <div style={{ fontSize: "12px", color: "var(--muted)" }}>
          {track.artistName}
        </div>
      </div>
      <div style={{ fontSize: "12px", color: "var(--muted)", fontVariantNumeric: "tabular-nums" }}>
        {track.duration ? `${Math.floor(track.duration / 60)}:${String(Math.floor(track.duration % 60)).padStart(2, "0")}` : "--:--"}
      </div>
    </a>
  );
}