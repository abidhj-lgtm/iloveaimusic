//  src/components/player/track-registry.ts

/* ══════════════════════════════════════════════════════════════
   Track metadata registry + normalizer.
   Pure module (no "use client") — importable from server and client.
   ══════════════════════════════════════════════════════════════ */

import type { PlayerTrack, PlayerSource } from "@/lib/player";

const cache = new Map<string, PlayerTrack>();

export function normalizeSource(src: unknown, preset?: unknown, youtubeId?: string | null, hasAudio?: boolean): PlayerSource {
  if (src === "youtube" || (!src && youtubeId)) return "youtube";
  if (hasAudio) return "upload";
  if (src === "synth" || preset) return "synth";
  return "upload";
}

/** Turn any audio reference into a URL the <audio> element can play. */
function resolveAudioUrl(t: Record<string, any>): string | null {
  // 1. audioKey — the app's own media proxy URL (already correct, private-bucket safe)
  const key = t?.audioKey ?? t?.audio_key ?? null;
  if (typeof key === "string" && key) return key;

  // 2. Explicit URL fields
  const raw = t?.audioUrl ?? t?.audio_url ?? t?.url ?? t?.file_url ?? null;
  if (typeof raw === "string" && raw) {
    if (raw.startsWith("http") || raw.startsWith("blob:") || raw.startsWith("/")) return raw;
    return `/api/media/audio/${encodeURIComponent(raw)}`;
  }

  // 3. Raw storage path from a DB row → route through the same proxy
  const p = t?.audioPath ?? t?.audio_path ?? null;
  if (typeof p === "string" && p) {
    if (p.startsWith("http") || p.startsWith("/")) return p;
    return `/api/media/audio/${encodeURIComponent(p)}`;
  }

  return null;
}

/** Map any catalog-shaped object into the player's track shape. */
export function toPlayerTrack(t: Record<string, any>, artist?: { name?: string; handle?: string } | null): PlayerTrack {
  const audioUrl = resolveAudioUrl(t);
  const youtubeId = t?.youtubeId ?? t?.youtube_id ?? null;
  const source = normalizeSource(t?.source, t?.preset, youtubeId, !!audioUrl);

  if (process.env.NODE_ENV === "development" && source === "upload" && !audioUrl) {
    console.warn(`[Player] "${t?.title}" (${t?.id}) has no playable audio reference.`);
  }

  return {
    id: String(t?.id ?? ""),
    title: String(t?.title ?? "Untitled"),
    artist: String(artist?.name ?? t?.artistName ?? "Unknown artist"),
    handle: String(artist?.handle ?? t?.artistHandle ?? "unknown"),
    slug: String(t?.slug ?? "") ||
      String(t?.title ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
    coverSeed: String(t?.coverSeed ?? t?.cover_seed ?? t?.id ?? "seed"),
    coverPalette: Number(t?.coverPalette ?? t?.cover_palette ?? 0),
    source,
    youtubeId,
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