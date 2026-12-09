"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Music2, Heart, Bookmark, ListMusic, Flame, Trophy, Play, ExternalLink, Clock } from "lucide-react";
import { coverUrl, avatarUrl } from "@/lib/covers";
import { formatCount, timeAgo } from "@/lib/utils";
import { PlayButton } from "@/components/play-button";

interface LibraryTrack {
  id: string;
  title: string;
  source?: string;
  coverSeed: string;
  coverPalette: number;
  plays: number;
  likeCount?: number;
  createdAt?: string;
  parentTrackId?: string | null;
  artistName?: string;
  artistHandle?: string;
}

interface LibraryPlaylist {
  id: string;
  title: string;
  description: string;
  coverSeed: string;
  coverPalette: number;
  trackCount: number;
  isPublic: boolean;
}

interface Milestone {
  id: string;
  type: string;
  value: number;
  achieved_at: string;
  track_id: string | null;
}

type Tab = "tracks" | "liked" | "saved" | "playlists" | "stats";

const TABS: { id: Tab; label: string; icon: React.ElementType }[] = [
  { id: "tracks", label: "My Tracks", icon: Music2 },
  { id: "liked", label: "Liked", icon: Heart },
  { id: "saved", label: "Saved", icon: Bookmark },
  { id: "playlists", label: "Playlists", icon: ListMusic },
  { id: "stats", label: "Stats", icon: Flame },
];

export function LibraryClient({
  viewer,
  streak,
  longestStreak,
  milestones,
  userTracks,
  likedTracks,
  savedTracks,
  playlists,
}: {
  viewer: { id: string; name: string; handle: string };
  streak: number;
  longestStreak: number;
  milestones: Milestone[];
  userTracks: LibraryTrack[];
  likedTracks: LibraryTrack[];
  savedTracks: LibraryTrack[];
  playlists: LibraryPlaylist[];
}) {
  const [activeTab, setActiveTab] = useState<Tab>("tracks");

  const getMilestoneLabel = (type: string, value: number): string => {
    if (type.startsWith("streak_")) return `🔥 ${value}-Day Streak`;
    if (type.startsWith("plays_")) return `🎧 ${formatCount(value)} Plays`;
    if (type.startsWith("likes_")) return `❤️ ${formatCount(value)} Likes`;
    return `🏆 ${type}`;
  };

  return (
    <div className="seo-page">
      {/* Header */}
      <header className="seo-hero">
        <div style={{ display: "flex", alignItems: "center", gap: "16px", marginBottom: "16px" }}>
          <img
            src={avatarUrl(viewer.name, 0)}
            alt={viewer.name}
            style={{ width: "64px", height: "64px", borderRadius: "50%", border: "2px solid var(--vio)" }}
          />
          <div>
            <h1 style={{ margin: 0, fontSize: "28px" }}>Your Library</h1>
            <p style={{ margin: "4px 0 0", color: "var(--muted)" }}>
              @{viewer.handle} · {userTracks.length} track{userTracks.length !== 1 ? "s" : ""}
            </p>
          </div>
        </div>

        {/* Streak Badge */}
        {streak > 0 && (
          <div style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "8px",
            padding: "8px 16px",
            background: "linear-gradient(135deg, rgba(251, 146, 60, 0.15), rgba(239, 68, 68, 0.15))",
            border: "1px solid rgba(251, 146, 60, 0.3)",
            borderRadius: "99px",
            fontSize: "14px",
            fontWeight: 600,
            color: "#fdba74",
          }}>
            <Flame size={16} />
            {streak}-day streak{streak >= longestStreak && streak > 1 ? " · New record! 🎉" : ` · Best: ${longestStreak}`}
          </div>
        )}
      </header>

      {/* Tab Navigation */}
      <nav style={{
        display: "flex",
        gap: "4px",
        padding: "4px",
        background: "var(--panel)",
        borderRadius: "12px",
        marginBottom: "24px",
        overflowX: "auto",
      }}>
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const count = tab.id === "tracks" ? userTracks.length
            : tab.id === "liked" ? likedTracks.length
            : tab.id === "saved" ? savedTracks.length
            : tab.id === "playlists" ? playlists.length
            : milestones.length;
          
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                padding: "10px 16px",
                borderRadius: "8px",
                border: "none",
                cursor: "pointer",
                fontSize: "13px",
                fontWeight: activeTab === tab.id ? 700 : 500,
                color: activeTab === tab.id ? "#fff" : "var(--muted)",
                background: activeTab === tab.id ? "var(--vio)" : "transparent",
                transition: "all 0.2s",
                whiteSpace: "nowrap",
              }}
            >
              <Icon size={15} />
              {tab.label}
              {count > 0 && <span style={{ opacity: 0.7, fontSize: "11px" }}>({count})</span>}
            </button>
          );
        })}
      </nav>

      {/* Tab Content */}
      <div>
        {activeTab === "tracks" && (
          <TrackList tracks={userTracks} emptyMessage="You haven't created any tracks yet." emptyAction={<Link href="/create" className="btn btn-brand">Create your first track</Link>} showRemixBadge />
        )}

        {activeTab === "liked" && (
          <TrackList tracks={likedTracks} emptyMessage="No liked tracks yet. Tap the ❤️ on any track to save it here." />
        )}

        {activeTab === "saved" && (
          <TrackList tracks={savedTracks} emptyMessage="No saved tracks yet. Tap the bookmark icon to build your collection." />
        )}

        {activeTab === "playlists" && (
          playlists.length === 0 ? (
            <div className="empty" style={{ textAlign: "center", padding: "60px 20px" }}>
              <ListMusic size={40} style={{ color: "var(--muted)", marginBottom: "12px" }} />
              <h3>No playlists yet</h3>
              <p>Create a playlist to organize the music you love.</p>
              <Link href="/playlists" className="btn btn-brand" style={{ marginTop: "16px" }}>Create playlist</Link>
            </div>
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: "16px" }}>
              {playlists.map((p) => (
                <Link key={p.id} href={`/playlist/${p.id}`} style={{
                  display: "flex",
                  gap: "12px",
                  padding: "14px",
                  background: "var(--panel)",
                  border: "1px solid var(--line)",
                  borderRadius: "12px",
                  textDecoration: "none",
                  color: "inherit",
                  transition: "all 0.2s",
                }}>
                  <img src={coverUrl(p.coverSeed, p.coverPalette)} alt="" style={{ width: "56px", height: "56px", borderRadius: "8px", objectFit: "cover" }} />
                  <div style={{ minWidth: 0 }}>
                    <strong style={{ display: "block", fontSize: "14px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{p.title}</strong>
                    <span style={{ fontSize: "12px", color: "var(--muted)" }}>{p.trackCount} track{p.trackCount !== 1 ? "s" : ""} · {p.isPublic ? "Public" : "Private"}</span>
                  </div>
                </Link>
              ))}
            </div>
          )
        )}

        {activeTab === "stats" && (
          <div>
            {/* Streak Card */}
            <div style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
              gap: "16px",
              marginBottom: "24px",
            }}>
              <div style={{ padding: "20px", background: "var(--panel)", border: "1px solid var(--line)", borderRadius: "12px", textAlign: "center" }}>
                <Flame size={28} style={{ color: "#fb923c", marginBottom: "8px" }} />
                <strong style={{ display: "block", fontSize: "28px" }}>{streak}</strong>
                <span style={{ fontSize: "13px", color: "var(--muted)" }}>Current Streak</span>
              </div>
              <div style={{ padding: "20px", background: "var(--panel)", border: "1px solid var(--line)", borderRadius: "12px", textAlign: "center" }}>
                <Trophy size={28} style={{ color: "#fbbf24", marginBottom: "8px" }} />
                <strong style={{ display: "block", fontSize: "28px" }}>{longestStreak}</strong>
                <span style={{ fontSize: "13px", color: "var(--muted)" }}>Longest Streak</span>
              </div>
              <div style={{ padding: "20px", background: "var(--panel)", border: "1px solid var(--line)", borderRadius: "12px", textAlign: "center" }}>
                <Music2 size={28} style={{ color: "var(--vio)", marginBottom: "8px" }} />
                <strong style={{ display: "block", fontSize: "28px" }}>{userTracks.length}</strong>
                <span style={{ fontSize: "13px", color: "var(--muted)" }}>Tracks Created</span>
              </div>
            </div>

            {/* Milestones */}
            {milestones.length > 0 ? (
              <div>
                <h3 style={{ fontSize: "16px", marginBottom: "12px" }}>🏆 Milestones Earned</h3>
                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  {milestones.map((m) => (
                    <div key={m.id} style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      padding: "12px 16px",
                      background: "var(--panel)",
                      border: "1px solid var(--line)",
                      borderRadius: "8px",
                    }}>
                      <span style={{ fontWeight: 600, fontSize: "14px" }}>{getMilestoneLabel(m.type, m.value)}</span>
                      <span style={{ fontSize: "12px", color: "var(--muted)" }}>{timeAgo(Date.parse(m.achieved_at))}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div style={{ textAlign: "center", padding: "40px", color: "var(--muted)" }}>
                <Trophy size={32} style={{ marginBottom: "8px", opacity: 0.5 }} />
                <p>No milestones yet. Keep creating and engaging to earn badges!</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* ── Reusable Track List ── */
function TrackList({ tracks, emptyMessage, emptyAction, showRemixBadge }: {
  tracks: LibraryTrack[];
  emptyMessage: string;
  emptyAction?: React.ReactNode;
  showRemixBadge?: boolean;
}) {
  if (tracks.length === 0) {
    return (
      <div className="empty" style={{ textAlign: "center", padding: "60px 20px" }}>
        <Music2 size={40} style={{ color: "var(--muted)", marginBottom: "12px" }} />
        <h3>Nothing here yet</h3>
        <p>{emptyMessage}</p>
        {emptyAction && <div style={{ marginTop: "16px" }}>{emptyAction}</div>}
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
      {tracks.map((t, i) => (
        <div key={t.id} style={{
          display: "flex",
          alignItems: "center",
          gap: "12px",
          padding: "10px 12px",
          borderRadius: "10px",
          transition: "background 0.15s",
        }}>
          <span style={{ fontSize: "13px", color: "var(--muted)", width: "24px", textAlign: "center" }}>{i + 1}</span>
          <img src={coverUrl(t.coverSeed, t.coverPalette)} alt="" style={{ width: "44px", height: "44px", borderRadius: "6px", objectFit: "cover" }} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <Link href={`/track/${t.id}`} style={{ fontWeight: 600, fontSize: "14px", color: "var(--ink)", textDecoration: "none", display: "block", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              {t.title}
              {showRemixBadge && t.parentTrackId && <span style={{ marginLeft: "6px", fontSize: "11px", color: "var(--vio)" }}>🔀 Remix</span>}
            </Link>
            <span style={{ fontSize: "12px", color: "var(--muted)" }}>
              {t.artistName ? `${t.artistName} · ` : ""}{formatCount(t.plays)} plays
              {t.createdAt && <> · <Clock size={10} style={{ verticalAlign: "middle" }} /> {timeAgo(Date.parse(t.createdAt))}</>}
            </span>
          </div>
          <PlayButton trackId={t.id} size="sm" title={t.title} />
          <Link href={`/track/${t.id}`} style={{ color: "var(--muted)", padding: "6px" }} aria-label={`Open ${t.title}`}>
            <ExternalLink size={14} />
          </Link>
        </div>
      ))}
    </div>
  );
}