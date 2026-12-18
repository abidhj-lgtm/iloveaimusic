"use client";

import React from "react";
import Link from "next/link";
import { Wand2, Headphones, Plus, Search, Activity } from "lucide-react";
import { Avatar } from "@/components/ui";
import { TrackCard } from "@/components/track-card";

/** Guarantee a valid palette number (0–15). Never returns undefined/NaN. */
function safePalette(v: any): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0;
  return Math.abs(Math.floor(n)) % 16;
}

/** Guarantee Avatar always receives every field it needs. */
function safeUser(u: any) {
  if (!u || typeof u !== "object") return null;
  return {
    ...u,
    id: String(u.id ?? u.legacy_id ?? u.handle ?? "user"),
    name: String(u.name ?? "Creator"),
    handle: String(u.handle ?? "unknown"),
    avatarPalette: safePalette(u.avatarPalette ?? u.avatar_palette),
    verified: !!u.verified,
    bio: u.bio ?? "",
    createdAt: u.createdAt ?? u.created_at ?? Date.now(),
  };
}

/** Guarantee TrackCard always receives a renderable track. */
function safeTrack(t: any) {
  if (!t || typeof t !== "object" || !t.id) return null;
  return {
    ...t,
    id: String(t.id),
    title: String(t.title ?? "Untitled"),
    userId: String(t.userId ?? t.user_id ?? ""),
    coverSeed: String(t.coverSeed ?? t.cover_seed ?? t.id ?? "seed"),
    coverPalette: safePalette(t.coverPalette ?? t.cover_palette),
    source: t.source === "youtube" ? "youtube" : "upload",
    youtubeId: t.youtubeId ?? t.youtube_id ?? undefined,
    background: String(t.background ?? ""),
    stylePrompt: String(t.stylePrompt ?? t.style_prompt ?? ""),
    lyrics: String(t.lyrics ?? ""),
    instrumental: !!t.instrumental,
    plays: Number(t.plays ?? 0) || 0,
    baseLikes: Number(t.baseLikes ?? t.like_count ?? 0) || 0,
    createdAt: Number(t.createdAt ?? (Date.parse(t.created_at ?? "") || Date.now())),
    duration: t.duration ?? undefined,
    live: !!t.live,
  };
}

export function HomeClient({ initialData }: { initialData?: any }) {
  const data = initialData && typeof initialData === "object" ? initialData : {};

  const currentUser = safeUser(data.currentUser);
  const tracks = (Array.isArray(data.tracks) ? data.tracks : [])
    .map(safeTrack)
    .filter(Boolean) as any[];
  const trendingTags = Array.isArray(data.trendingTags) ? data.trendingTags : [];
  const topCreators = (Array.isArray(data.topCreators) ? data.topCreators : [])
    .map(safeUser)
    .filter(Boolean) as any[];
  const dailyPrompt =
    typeof data.dailyPrompt === "string" && data.dailyPrompt.trim()
      ? data.dailyPrompt
      : "A cinematic synthwave track with heavy analog bass and nostalgic 80s drum machines.";

  return (
    <div className="home">
      <div className="feed-col">

        {/* Welcome Hero */}
        {currentUser ? (
          <div className="home-hero fade-up">
            <div className="home-hero-text">
              <h2>Welcome back, {currentUser.name.split(" ")[0]} 🎵</h2>
              <p>Ready to create your next masterpiece or discover new sounds?</p>
            </div>
            <div className="home-hero-actions">
              <Link href="/create" className="btn btn-brand"><Wand2 size={16} /> Create Track</Link>
              <Link href="/discover" className="btn btn-ghost"><Headphones size={16} /> Explore</Link>
            </div>
          </div>
        ) : (
          <div className="home-hero fade-up">
            <div className="home-hero-text">
              <h2>Discover AI-Generated Music</h2>
              <p>Listen, create, and share the future of sound with our community.</p>
            </div>
            <div className="home-hero-actions">
              <Link href="/signup" className="btn btn-brand">Get Started</Link>
              <Link href="/login" className="btn btn-ghost">Log In</Link>
            </div>
          </div>
        )}

        {/* Stories */}
        <div className="stories fade-up">
          <Link href={currentUser ? "/create" : "/signup"} className="story">
            <div className="story-add">
              {currentUser ? (
                <Avatar user={currentUser} size={62} />
              ) : (
                <div className="avatar-ring" style={{ width: 62, height: 62 }}>
                  <div style={{ width: 56, height: 56, borderRadius: "50%", background: "var(--surface2)" }} />
                </div>
              )}
              <div className="story-plus"><Plus size={14} /></div>
            </div>
            <em>You</em>
          </Link>
        </div>

        {/* Toolbar */}
        <div className="toolbar fade-up">
          <div className="search-box">
            <Search size={18} />
            <input type="text" placeholder="Search tracks, artists, or prompts..." />
          </div>
          <div className="toolbar-row">
            <div className="chips">
              <button className="chip active">All</button>
              <button className="chip">Synthwave</button>
              <button className="chip">Lo-Fi</button>
              <button className="chip">Ambient</button>
            </div>
            <div className="sort-wrap">
              <span>Sort by:</span>
              <select className="select">
                <option value="new">Newest</option>
                <option value="liked">Most Loved</option>
                <option value="played">Most Played</option>
              </select>
            </div>
          </div>
        </div>

        {/* Feed */}
        <div className="feed">
          {tracks.length > 0 ? (
            tracks.map((track, index) => (
              <TrackCard key={track.id} track={track} queue={tracks.map((t) => t.id)} index={index} />
            ))
          ) : (
            <div className="empty fade-up">
              <h3>No tracks yet</h3>
              <p>Be the first to create and share your AI-generated music!</p>
              <Link href="/create" className="btn btn-brand" style={{ marginTop: 12 }}>
                Create Your First Track
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Rail */}
      <aside className="rail">
        <div className="rail-card prompt-day">
          <div className="rail-title"><Wand2 size={14} /> Daily Prompt</div>
          <p className="prompt-day-text">{dailyPrompt}</p>
          <Link href={`/create?prompt=${encodeURIComponent(dailyPrompt)}`} className="btn btn-outline btn-sm wfull">
            Use This Prompt
          </Link>
        </div>

        <div className="rail-card">
          <div className="rail-title"><Activity size={14} /> Trending Now</div>
          <div className="tag-cloud">
            {trendingTags.length > 0 ? (
              trendingTags.map((tag: any, i: number) => {
                const name = typeof tag === "string" ? tag : String(tag?.name ?? tag?.tag ?? "");
                if (!name) return null;
                return (
                  <Link key={`tag-${i}`} href={`/discover?tag=${encodeURIComponent(name)}`} className="chip">
                    {name} <em>{tag?.count ?? 0}</em>
                  </Link>
                );
              })
            ) : (
              <>
                <Link href="/discover?tag=lofi" className="chip">lofi</Link>
                <Link href="/discover?tag=ambient" className="chip">ambient</Link>
                <Link href="/discover?tag=cyberpunk" className="chip">cyberpunk</Link>
                <Link href="/discover?tag=piano" className="chip">piano</Link>
              </>
            )}
          </div>
        </div>

        {/* ⚠️ NO fake Avatar objects here anymore — that was the crash */}
        {topCreators.length > 0 && (
          <div className="rail-card">
            <div className="rail-title"><Headphones size={14} /> Top Creators</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {topCreators.map((creator, i) => (
                <Link key={`creator-${i}`} href={`/profile/${creator.handle}`} className="suggest-row">
                  <div className="suggest-info">
                    <Avatar user={creator} size={36} />
                    <span>
                      <strong>{creator.name}</strong>
                      <em>@{creator.handle}</em>
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}