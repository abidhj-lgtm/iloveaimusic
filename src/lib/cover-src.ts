import { coverUrl } from "@/lib/covers";

const URL_RE = /^(https?:|blob:|data:|\/)/i;
const MEDIA_RE = /\.(jpe?g|png|webp|avif|gif|svg)$/i;

function safePalette(v: unknown): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0;
  return Math.abs(Math.floor(n)) % 16;
}

/** Storage key or URL → something <img src> can load. */
function toCoverUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const key = raw.trim();
  if (!key) return null;
  if (URL_RE.test(key)) return key;
  return `/api/media/cover/${key.split("/").map(encodeURIComponent).join("/")}`;
}

/** The uploaded image only. Null when the track has none. */
export function uploadedCoverSrc(t: any): string | null {
  if (!t || typeof t !== "object") return null;
  return (
    toCoverUrl(t.thumbKey) ??
    toCoverUrl(t.thumb_key) ??
    toCoverUrl(t.coverPath) ??
    toCoverUrl(t.cover_path) ??
    toCoverUrl(t.coverUrl) ??
    toCoverUrl(t.cover_url) ??
    toCoverUrl(t.coverImage) ??
    toCoverUrl(t.cover_image) ??
    // some serializers fold the path into coverSeed
    (typeof t.coverSeed === "string" && MEDIA_RE.test(t.coverSeed) ? toCoverUrl(t.coverSeed) : null) ??
    (typeof t.cover_seed === "string" && MEDIA_RE.test(t.cover_seed) ? toCoverUrl(t.cover_seed) : null) ??
    null
  );
}

/** Uploaded image → YouTube thumb → procedural gradient. Always a string. */
export function trackCoverSrc(t: any): string {
  const uploaded = uploadedCoverSrc(t);
  if (uploaded) return uploaded;

  const yt = t?.youtubeId ?? t?.youtube_id;
  if (yt) return `https://img.youtube.com/vi/${yt}/maxresdefault.jpg`;

  const seed = String(t?.coverSeed ?? t?.cover_seed ?? t?.id ?? "seed");
  return coverUrl(seed, safePalette(t?.coverPalette ?? t?.cover_palette));
}

/** YouTube fallback chain for <img onError>. */
export function coverFallback(t: any): string | null {
  const yt = t?.youtubeId ?? t?.youtube_id;
  return yt ? `https://img.youtube.com/vi/${yt}/hqdefault.jpg` : null;
}