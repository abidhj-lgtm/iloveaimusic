"use client";

import Link from "next/link";
import { Play } from "lucide-react";
import { toPlayerTrack } from "@/components/player/track-registry";
import type { HomeTrack } from "@/server/home-data";

export function FreshDropsRail({ tracks, title = "🆕 Fresh Drops" }: { tracks: HomeTrack[]; title?: string }) {
  if (!tracks || tracks.length === 0) return null;

  const playerTracks = tracks.map((t) => toPlayerTrack(t, { name: t.artistName, handle: t.artistHandle }));

  const handlePlay = (e: React.MouseEvent, track: HomeTrack, index: number) => {
    e.preventDefault();
    e.stopPropagation();
    // TODO: Replace with your actual player trigger, e.g., usePlayer().play(playerTracks[index])
    console.log("Playing:", track.title, playerTracks[index]);
  };

  return (
    <section className="fresh-drops-rail">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
        <h2 style={{ fontSize: "22px", fontWeight: 700, color: "#fff", margin: 0 }}>{title}</h2>
        <Link href="/discover?sort=new" style={{ fontSize: "12px", fontWeight: 600, color: "#a1a1aa", textDecoration: "none", textTransform: "uppercase", letterSpacing: "0.05em" }}>
          Show all
        </Link>
      </div>

      <div style={{ display: "flex", gap: "24px", overflowX: "auto", paddingBottom: "16px", scrollbarWidth: "none" }}>
        {tracks.map((track, i) => {
          const coverBg = `linear-gradient(135deg, hsl(${track.coverPalette * 36}, 70%, 20%), hsl(${track.coverPalette * 36 + 40}, 70%, 40%))`;
          const coverUrl = track.thumbKey ? track.thumbKey : track.youtubeId ? `https://img.youtube.com/vi/${track.youtubeId}/maxresdefault.jpg` : null;
          const fallbackCoverUrl = track.youtubeId ? `https://img.youtube.com/vi/${track.youtubeId}/hqdefault.jpg` : null;

          return (
            <div key={track.id} style={{ flexShrink: 0, width: "180px" }}>
              <Link href={`/track/${track.id}`} style={{ textDecoration: "none", color: "inherit", display: "block" }}>
                <div style={{ position: "relative", aspectRatio: "1/1", borderRadius: "8px", overflow: "hidden", background: coverBg, transition: "transform 150ms ease-out" }}>
                  {/* THUMBNAIL IMAGE IS KEPT HERE */}
                  {coverUrl && (
                    <img 
                      src={coverUrl} 
                      alt={track.title} 
                      loading="lazy"
                      onError={(e: any) => { if (fallbackCoverUrl && e.currentTarget.src !== fallbackCoverUrl) e.currentTarget.src = fallbackCoverUrl; }}
                      style={{ width: "100%", height: "100%", objectFit: "cover", position: "absolute", top: 0, left: 0 }} 
                    />
                  )}
                  
                  {/* PLAY BUTTON (Lower-left, standard proportion) */}
                  <button
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      window.location.href = `/track/${track.id}?autoplay=true`;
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
                    aria-label={`Play ${track.title}`}
                  >
                    <Play size={18} fill="#fff" />
                  </button>
                  
                  {/* SOURCE LABEL BADGE REMOVED */}
                </div>
              </Link>
              <div style={{ marginTop: "12px" }}>
                <Link href={`/track/${track.id}`} style={{ textDecoration: "none", color: "inherit" }}>
                  <div style={{ fontWeight: 600, fontSize: "14px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", color: "#fff" }}>
                    {track.title}
                  </div>
                </Link>
                <Link href={`/profile/${track.artistHandle}`} style={{ textDecoration: "none", color: "inherit" }}>
                  <div style={{ fontSize: "12px", color: "#a1a1aa", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", marginTop: "4px" }}>
                    {track.artistName}
                  </div>
                </Link>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "8px", fontSize: "11px", color: "#71717a" }}>
                  <span>{track.plays.toLocaleString()} plays</span>
                  {track.duration && <span>• {Math.floor(track.duration / 60)}:{String(Math.floor(track.duration % 60)).padStart(2, "0")}</span>}
                </div>
              </div>
            </div>
            );
        })}
      </div>
    </section>
  );
}