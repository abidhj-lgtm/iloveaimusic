import { coverUrl } from "@/lib/covers";

const URL_RE = /^(https?:|blob:|data:|\/)/i;

/** Turn a storage key or URL into something <img src> can load. */
function toCoverUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const key = raw.trim();
  if (!key) return null;
  if (URL_RE.test(key)) return key;
  // encode per segment so slashes stay real path separators
  return `/api/media/cover/${key.split("/").map(encodeURIComponent).join("/")}`;
}

/** The uploaded image only — null when the track has none. */
export function uploadedCoverSrc(t: any): string | null {
  if (!t || typeof t !== "object") return null;
  return (
    toCoverUrl(t.thumbKey) ??
    toCoverUrl(t.thumb_key) ??
    toCoverUrl(t.coverPath) ??
    toCoverUrl(t.cover_path) ??
    toCoverUrl(t.coverUrl) ??
    toCoverUrl(t.cover_url) ??
    null
  );
}

/** Uploaded image → YouTube thumb → procedural gradient. Always returns a string. */
export function trackCoverSrc(t: any): string {
  const uploaded = uploadedCoverSrc(t);
  if (uploaded) return uploaded;
  if (t?.source === "youtube" && t?.youtubeId) {
    return `https://img.youtube.com/vi/${t.youtubeId}/maxresdefault.jpg`;
  }
  const seed = String(t?.coverSeed ?? t?.cover_seed ?? t?.id ?? "seed");
  const palette = Number(t?.coverPalette ?? t?.cover_palette ?? 0) || 0;
  return coverUrl(seed, palette);
}