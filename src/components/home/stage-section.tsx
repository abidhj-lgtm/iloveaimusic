// src/components/home/stage-section.tsx

import { CATALOG_TRACKS, trackTags } from "@/lib/catalog";
import { getTrackBundle } from "@/server/content-service";
import { getRepo } from "@/server/store";
import Stage from "./stage";

/** Daily-rotating featured track, verified live before it reaches the Stage. */
export default async function StageSection() {
  try {
    const catalog: any[] = Array.isArray(CATALOG_TRACKS) ? CATALOG_TRACKS : [];
    if (!catalog.length) return null;

    const day = Math.floor(Date.now() / 86_400_000);
    let track: any = null;
    for (let k = 0; k < catalog.length; k++) {
      const cand = catalog[(day + k) % catalog.length];
      if (!cand?.id) continue;
      try {
        const bundle = await getTrackBundle(String(cand.id), null);
        if (bundle?.track) { track = bundle.track; break; }
      } catch { /* rotate to the next candidate */ }
    }
    if (!track) return null;

    let artist = { name: "I Love AI Music", handle: "iloveaimusic", avatarPalette: 0 };
    try {
      const profiles = await getRepo().listProfiles();
      const owner: any = profiles.find((p: any) => (p.legacy_id ?? p.id) === track.userId);
      if (owner) artist = { name: owner.name, handle: owner.handle, avatarPalette: owner.avatar_palette ?? 0 };
    } catch { /* fallback artist */ }

    const payload = {
      id: String(track.id),
      title: String(track.title ?? "Untitled"),
      artist: artist.name,
      handle: artist.handle,
      avatarPalette: Number(artist.avatarPalette ?? 0),
      coverSeed: String(track.coverSeed ?? track.id),
      coverPalette: Number(track.coverPalette ?? 0),
      coverPath: (track as any).coverPath ?? (track as any).cover_path ?? (track as any).thumbKey ?? null,
      source: (track.source === "youtube" ? "youtube" : track.preset ? "synth" : "upload") as "upload" | "youtube" | "synth",
      youtubeId: track.youtubeId ?? null,
      duration: track.duration == null ? null : Number(track.duration),
      instrumental: !!track.instrumental,
      plays: Number(track.plays ?? 0),
      likes: Number(track.baseLikes ?? 0),
      prompt: String(track.stylePrompt ?? ""),
      tags: trackTags(track).slice(0, 4)
    };

    return <Stage track={payload} />;
  } catch {
    return null;
  }
}