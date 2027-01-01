// src/server/home-data.ts

import "server-only";
import { SUPABASE_URL, SUPABASE_KEY, DB_MODE } from "./env";

export interface HomeTrack {
  id: string; uuid: string; userId: string; title: string; slug?: string;
  source: "upload" | "youtube"; youtubeId?: string; live?: boolean;
  preset?: string; audioKey?: string; audioUrl?: string; thumbKey?: string;
  audioPath?: string; coverPath?: string;
  coverSeed: string; coverPalette: number;
  duration?: number; plays: number; likeCount: number; commentCount: number;
  instrumental: boolean; stylePrompt: string; createdAt: number;
  artistName: string; artistHandle: string; artistAvatarPalette: number; artistVerified: boolean;
}

export interface HomeArtist {
  id: string; name: string; handle: string; avatarPalette: number;
  verified: boolean; trackCount: number; totalPlays: number;
}

export interface HomeData {
  mode: string; ok: boolean; error?: string;
  fresh: HomeTrack[]; trending: HomeTrack[]; quickPicks: HomeTrack[];
  artists: HomeArtist[]; all: HomeTrack[];
}

const rest = () => `${SUPABASE_URL.replace(/\/+$/, "")}/rest/v1`;
const H = () => ({
  apikey: SUPABASE_KEY,
  Authorization: `Bearer ${SUPABASE_KEY}`,
  Accept: "application/json"
});

const TRACK_COLS =
  "id,legacy_id,user_id,title,slug,source,youtube_id,is_live,preset,audio_path,cover_path," +
  "cover_seed,cover_palette,duration,plays,like_count,comment_count,instrumental," +
  "style_prompt,created_at";

/** Storage key → proxy URL. Encode per segment so slashes stay real. */
function mediaUrl(kind: "audio" | "cover", raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const key = raw.trim();
  if (!key) return undefined;
  if (/^(https?:|blob:|data:|\/)/i.test(key)) return key;
  return `/api/media/${kind}/${key.split("/").map(encodeURIComponent).join("/")}`;
}

async function fetchRows(path: string): Promise<any[]> {
  const res = await fetch(`${rest()}/${path}`, {
    headers: H(),
    next: { revalidate: 60, tags: ["home-data"] }
  });
  if (!res.ok) throw new Error(`${path.split("?")[0]} → ${res.status}`);
  return res.json();
}

export async function getHomeData(): Promise<HomeData> {
  const empty: HomeData = { mode: DB_MODE, ok: true, fresh: [], trending: [], quickPicks: [], artists: [], all: [] };
  if (DB_MODE !== "supabase") {
    return { ...empty, ok: false, error: "DB_MODE is local — set SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY" };
  }

  try {
    const trackQuery = new URLSearchParams({
      select: TRACK_COLS,
      status: "eq.published",
      visibility: "eq.public",
      deleted_at: "is.null",
      or: "(audio_path.not.is.null,youtube_id.not.is.null)",
      order: "created_at.desc",
      limit: "120"
    });

    const profileQuery = new URLSearchParams({
      select: "id,legacy_id,name,handle,avatar_palette,verified",
      limit: "200"
    });

    const [rows, profiles] = await Promise.all([
      fetchRows(`tracks?${trackQuery}`),
      fetchRows(`profiles?${profileQuery}`)
    ]);

    const byId = new Map<string, any>();
    for (const p of profiles) {
      byId.set(p.id, p);
      if (p.legacy_id) byId.set(p.legacy_id, p);
    }

    const all: HomeTrack[] = rows.map((r) => {
      const owner = byId.get(r.user_id);
      return {
        id: r.legacy_id ?? r.id,
        uuid: r.id,
        userId: owner?.legacy_id ?? owner?.id ?? r.user_id,
        title: r.title,
        slug: r.slug ?? undefined,
        source: r.source === "youtube" ? "youtube" : "upload",
        youtubeId: r.youtube_id ?? undefined,

        // ── every column below IS selected in TRACK_COLS — map it, don't drop it ──
        live: !!r.is_live,
        preset: r.preset ?? undefined,
        audioPath: r.audio_path ?? undefined,
        coverPath: r.cover_path ?? undefined,
        audioKey: mediaUrl("audio", r.audio_path),
        audioUrl: undefined,
        thumbKey: mediaUrl("cover", r.cover_path),
        instrumental: !!r.instrumental,
        stylePrompt: r.style_prompt ?? "",

        coverSeed: r.cover_seed,
        coverPalette: Number(r.cover_palette ?? 0) || 0,
        duration: r.duration == null ? undefined : Number(r.duration),
        plays: Number(r.plays ?? 0) || 0,
        likeCount: Number(r.like_count ?? 0) || 0,
        commentCount: Number(r.comment_count ?? 0) || 0,
        createdAt: Date.parse(r.created_at) || Date.now(),
        artistName: String(owner?.name ?? "Unknown artist"),
        artistHandle: String(owner?.handle ?? "unknown"),
        artistAvatarPalette: Number(owner?.avatar_palette ?? 0) || 0,
        artistVerified: !!owner?.verified
      };
    });

    const fresh = all.slice(0, 12);
    const trending = [...all].sort((a, b) => b.plays - a.plays).slice(0, 12);

    const now = Date.now();
    const score = (t: HomeTrack) => t.plays / ((now - t.createdAt) / 3_600_000 + 48);
    const quickPicks = [...all].sort((a, b) => score(b) - score(a)).slice(0, 36);

    const artistMap = new Map<string, HomeArtist>();
    for (const t of all) {
      const a = artistMap.get(t.userId) ?? {
        id: t.userId, name: t.artistName, handle: t.artistHandle,
        avatarPalette: t.artistAvatarPalette, verified: t.artistVerified,
        trackCount: 0, totalPlays: 0
      };
      a.trackCount++;
      a.totalPlays += t.plays;
      artistMap.set(t.userId, a);
    }
    const artists = [...artistMap.values()].sort((a, b) => b.totalPlays - a.totalPlays).slice(0, 8);

    return { mode: DB_MODE, ok: true, fresh, trending, quickPicks, artists, all };
  } catch (err: any) {
    console.error("[home-data] Fetch failed:", err);
    return { ...empty, ok: false, error: String(err?.message ?? err) };
  }
}