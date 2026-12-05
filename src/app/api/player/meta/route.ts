import { NextRequest, NextResponse } from "next/server";
import { getTrackBundle } from "@/server/content-service";
import { getRepo } from "@/server/store";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const ids = (req.nextUrl.searchParams.get("ids") ?? "")
    .split(",").map((s) => s.trim()).filter(Boolean).slice(0, 50);
  if (!ids.length) return NextResponse.json({ ok: true, tracks: [] });

  let profiles: any[] = [];
  try { profiles = await getRepo().listProfiles(); } catch { /* artist names degrade to "Unknown" */ }
  const byUser = new Map(profiles.map((p: any) => [String(p?.legacy_id ?? p?.id ?? ""), p]));

  const tracks: any[] = [];
  for (const id of ids) {
    try {
      const bundle = await getTrackBundle(id, null);
      const t: any = bundle?.track;
      if (!t?.id) continue;
      const owner: any = byUser.get(String(t.userId ?? "")) ?? null;
      const source = t.source === "youtube" ? "youtube" : t.preset ? "synth" : "upload";
      // Aggressively hunt for the audio URL
      // Build the audio URL — Supabase Storage paths become public object URLs
      const rawUrl = t.audioUrl ?? t.audio_url ?? t.audio_path ?? t.audioPath ?? t.url ?? t.file_url ?? null;
      let audioUrl = rawUrl;
      if (rawUrl && typeof rawUrl === 'string' && !rawUrl.startsWith('http') && !rawUrl.startsWith('blob:')) {
        const storageBase = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/+$/, "");
        const bucket = process.env.NEXT_PUBLIC_AUDIO_BUCKET ?? "audio-originals";
        const cleanPath = rawUrl.replace(/^\/+/, "");
        audioUrl = `${storageBase}/storage/v1/object/public/${bucket}/${cleanPath}`;
      }
      
      tracks.push({
        id: String(t.id),
        title: String(t.title ?? "Untitled"),
        artist: String(owner?.name ?? "Unknown artist"),
        handle: String(owner?.handle ?? "unknown"),
        coverSeed: String(t.coverSeed ?? t.id),
        coverPalette: Number(t.coverPalette ?? 0),
        source,
        youtubeId: t.youtubeId ?? null,
        audioUrl,
        duration: t.duration == null ? null : Number(t.duration),
        lyrics: t.lyrics ?? "",
        instrumental: !!t.instrumental
      });
    } catch { /* skip unresolvable ids */ }
  }

  return NextResponse.json({ ok: true, tracks }, { headers: { "Cache-Control": "no-store" } });
}