/* ══════════════════════════════════════════════════════════════
   Track metadata registry + normalizer.
   Pure module (no "use client") — importable from server and client.
   ══════════════════════════════════════════════════════════════ */

import type { PlayerTrack, PlayerSource } from "@/lib/player";

const cache = new Map<string, PlayerTrack>();

export function normalizeSource(src: unknown, preset?: unknown, youtubeId?: string | null, hasAudio?: boolean): PlayerSource {
  if (src === "youtube" || (!src && youtubeId)) return "youtube";
  // A real audio file always wins — a preset tag must not hijack it to synth.
  if (hasAudio) return "upload";
  if (src === "synth" || preset) return "synth";
  return "upload";
}

/** Map any catalog-shaped object into the player's track shape. */
export function toPlayerTrack(t: Record<string, any>, artist?: { name?: string; handle?: string } | null): PlayerTrack {
  const rawUrl = t?.audioUrl ?? t?.audio_url ?? t?.audioPath ?? t?.audio_path ?? t?.url ?? t?.file_url ?? null;
  
  let audioUrl = rawUrl;
  if (rawUrl && typeof rawUrl === 'string' && !rawUrl.startsWith('http') && !rawUrl.startsWith('blob:')) {
    // Supabase Storage path — build the public object URL
    const storageBase = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/+$/, "");
    const bucket = process.env.NEXT_PUBLIC_AUDIO_BUCKET ?? "audio-originals";
    const cleanPath = rawUrl.replace(/^\/+/, "");
    audioUrl = `${storageBase}/storage/v1/object/public/${bucket}/${cleanPath}`;
  }

  const source = normalizeSource(t?.source, t?.preset, t?.youtubeId ?? null);
  
  // DEV WARNING: Catch missing audio for uploads
  if (process.env.NODE_ENV === 'development' && source === 'upload' && !audioUrl) {
    console.warn(`[Player] Track "${t?.title}" (ID: ${t?.id}) is an upload but has NO audioUrl. Fields checked:`, {
      audioUrl: t?.audioUrl,
      audio_url: t?.audio_url,
      audioPath: t?.audioPath,
      audio_path: t?.audio_path,
      url: t?.url,
      file_url: t?.file_url
    });
  }

  return {
    id: String(t?.id ?? ""),
    title: String(t?.title ?? "Untitled"),
    artist: String(artist?.name ?? t?.artistName ?? "Unknown artist"),
    handle: String(artist?.handle ?? t?.artistHandle ?? "unknown"),
    coverSeed: String(t?.coverSeed ?? t?.id ?? "seed"),
    coverPalette: Number(t?.coverPalette ?? 0),
    source: normalizeSource(t?.source, t?.preset, t?.youtubeId ?? t?.youtube_id ?? null, !!audioUrl),
    youtubeId: t?.youtubeId ?? t?.youtube_id ?? null,
    audioUrl,
    duration: t?.duration == null ? null : Number(t.duration),
    lyrics: t?.lyrics ?? "",
    instrumental: !!t?.instrumental
  };
}

export function registerTrack(t: PlayerTrack | null | undefined) {
  if (t?.id) cache.set(t.id, t);
}

export function lookupTrack(id: string): PlayerTrack | undefined {
  return cache.get(id);
}

/** Resolve a legacy id queue into full metadata, fetching only what's unknown. */
export async function resolveQueue(primaryId: string, ids: string[]): Promise<{ tracks: PlayerTrack[]; index: number }> {
  const order = Array.from(new Set(ids.includes(primaryId) ? ids : [primaryId, ...ids]));
  const missing = order.filter((id) => !cache.has(id));
  if (missing.length && typeof window !== "undefined") {
    try {
      const res = await fetch(`/api/player/meta?ids=${encodeURIComponent(missing.join(","))}`, { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        for (const t of d?.tracks ?? []) if (t?.id) cache.set(String(t.id), t);
      }
    } catch { /* offline — play whatever is already known */ }
  }
  const tracks = order.map((id) => cache.get(id)).filter((t): t is PlayerTrack => !!t);
  const index = Math.max(0, tracks.findIndex((t) => t.id === primaryId));
  return { tracks, index };
}