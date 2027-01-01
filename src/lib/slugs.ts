/**
 * Generates a deterministic, URL-safe slug from a track title.
 */
export function trackSlug(title: string): string {
  return title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "") // Strip diacritics
    .replace(/[^a-z0-9\s-]/g, "")    // Keep only letters, numbers, spaces, hyphens
    .trim()
    .replace(/\s+/g, "-")            // Spaces to hyphens
    .replace(/-+/g, "-")             // Collapse multiple hyphens
    .slice(0, 60)                    // Cap length for clean URLs
    .replace(/^-+|-+$/g, "");        // Trim edge hyphens
}

/**
 * Universal helper to get the canonical track URL.
 * Use this everywhere instead of hardcoding `/track/${id}`.
 */
export function getTrackUrl(artistHandle: string, trackTitle: string): string {
  return `/${encodeURIComponent(artistHandle)}/${trackSlug(trackTitle)}`;
}