import type { Metadata } from "next";
import Link from "next/link";
import { Music2, Heart, Bookmark, ListMusic, Flame, Trophy, LogIn } from "lucide-react";
import { pageMetadata, SITE } from "@/lib/seo";
import { resolveSession } from "@/server/session";
import { headers } from "next/headers";
import { getRepo } from "@/server/store";
import { LibraryClient } from "@/components/library-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = pageMetadata({
  title: "Your Library",
  description: `Your personal music collection on ${SITE.name} — tracks you've created, liked, saved, and curated into playlists.`,
  path: "/library",
});

export default async function LibraryPage() {
  // Read session from cookies on the server
  const headersList = await headers();
  const cookie = headersList.get("cookie") ?? "";
  const viewer = await resolveSession(cookie);

  // Show login screen if not authenticated
  if (!viewer) {
    return (
      <div className="seo-page">
        <div className="empty" style={{ textAlign: "center", padding: "80px 20px" }}>
          <div className="empty-icon"><LogIn size={40} /></div>
          <h2>Log in to access your Library</h2>
          <p>Your tracks, likes, saves, and playlists live here.</p>
          <Link href={`/login?next=/library`} className="btn btn-brand" style={{ marginTop: "16px" }}>
            Log in
          </Link>
        </div>
      </div>
    );
  }

  const repo = getRepo();

  // Fetch all library data in parallel
  const [userTracks, likedIds, savedIds, playlistsResult, profile] = await Promise.all([
    repo.tracksByUser(viewer.id),
    repo.likedTrackIds(viewer.id),
    repo.savedTrackIds(viewer.id),
    (repo as any).playlistsByUser ? (repo as any).playlistsByUser(viewer.id).catch(() => []) : Promise.resolve([]),
    repo.findProfileById(viewer.id),
  ]);

  const allTrackIds = [...new Set([
    ...userTracks.map((t: any) => t.id),
    ...likedIds,
    ...savedIds,
  ])];

  const allTracks = allTrackIds.length > 0 ? await repo.tracksByIds(allTrackIds) : [];
  const artistIds = [...new Set(allTracks.map((t: any) => t.user_id))];
  const artists = artistIds.length > 0 ? await repo.profilesByIds(artistIds) : [];

  const streak = Number((profile as any)?.current_streak ?? 0);
  const longestStreak = Number((profile as any)?.longest_streak ?? 0);
  
  let milestones: any[] = [];
  if (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    try {
      const restUrl = process.env.SUPABASE_URL.replace(/\/+$/, "") + "/rest/v1";
      const H = { 
        apikey: process.env.SUPABASE_SERVICE_ROLE_KEY, 
        Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`, 
        Accept: "application/json" 
      };
      const mRes = await fetch(`${restUrl}/milestones?user_id=eq.${viewer.id}&order=achieved_at.desc&limit=20`, { headers: H, cache: "no-store" });
      if (mRes.ok) milestones = await mRes.json();
    } catch { /* ignore */ }
  }

  return (
    <LibraryClient
      viewer={{ id: viewer.id, name: viewer.name, handle: viewer.handle }}
      streak={streak}
      longestStreak={longestStreak}
      milestones={milestones}
      userTracks={userTracks.map((t: any) => ({
        id: t.legacy_id ?? t.id,
        title: t.title,
        source: t.source,
        coverSeed: t.cover_seed,
        coverPalette: t.cover_palette,
        plays: t.plays ?? 0,
        likeCount: t.like_count ?? 0,
        createdAt: t.created_at,
        parentTrackId: t.parent_track_id ?? null,
      }))}
      likedTracks={likedIds.map((id: string) => {
        const t = allTracks.find((tr: any) => tr.id === id);
        if (!t) return null;
        const artist = artists.find((a: any) => a.id === t.user_id);
        return {
          id: t.legacy_id ?? t.id,
          title: t.title,
          artistName: artist?.name ?? "Unknown",
          artistHandle: artist?.handle ?? "unknown",
          coverSeed: t.cover_seed,
          coverPalette: t.cover_palette,
          plays: t.plays ?? 0,
        };
      }).filter(Boolean)}
      savedTracks={savedIds.map((id: string) => {
        const t = allTracks.find((tr: any) => tr.id === id);
        if (!t) return null;
        const artist = artists.find((a: any) => a.id === t.user_id);
        return {
          id: t.legacy_id ?? t.id,
          title: t.title,
          artistName: artist?.name ?? "Unknown",
          artistHandle: artist?.handle ?? "unknown",
          coverSeed: t.cover_seed,
          coverPalette: t.cover_palette,
          plays: t.plays ?? 0,
        };
      }).filter(Boolean)}
      playlists={(playlistsResult || []).map((p: any) => ({
        id: p.id,
        title: p.title,
        description: p.description ?? "",
        coverSeed: p.cover_seed ?? p.id,
        coverPalette: p.cover_palette ?? 0,
        trackCount: p.track_count ?? 0,
        isPublic: p.is_public ?? false,
      }))}
    />
  );
}