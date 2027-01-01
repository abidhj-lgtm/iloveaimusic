/**
 * SINGLE SOURCE OF TRUTH for track URLs.
 * Must stay identical to the matcher in /[handle]/[slug]/page.tsx.
 * No length cap — truncation caused the 404s.
 */
export function trackSlug(title: string): string {
  const s = String(title ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return s || "track";
}

/** DB slug wins; otherwise derive from the title. */
export function canonicalSlug(t: { slug?: string | null; title?: string | null }): string {
  const s = typeof t?.slug === "string" ? t.slug.trim() : "";
  return s || trackSlug(t?.title ?? "");
}

/** Canonical href. Accepts HomeTrack (artistHandle) or RecipeItem (handle). */
export function trackPath(t: {
  slug?: string | null;
  title?: string | null;
  artistHandle?: string | null;
  handle?: string | null;
}): string {
  const handle = t?.artistHandle || t?.handle || "unknown";
  return `/${handle}/${canonicalSlug(t)}`;
}

/** Tolerant lookup for old/truncated URLs — used by the track page. */
export function resolveBySlug<T extends { slug?: string | null; title?: string | null }>(
  rows: T[],
  incoming: string
): { row: T; slug: string; exact: boolean } | null {
  let want = String(incoming ?? "").toLowerCase();
  try { want = decodeURIComponent(want); } catch { /* malformed % — use raw */ }
  want = want.replace(/^-+|-+$/g, "");
  if (!want) return null;

  for (const row of rows) {
    const s = canonicalSlug(row);
    if (s === want) return { row, slug: s, exact: true };
  }

  if (want.length >= 12) {
    const hits = rows.filter((r) => canonicalSlug(r).startsWith(want));
    if (hits.length === 1) return { row: hits[0], slug: canonicalSlug(hits[0]), exact: false };
  }

  const squash = (s: string) => s.replace(/-/g, "");
  const alt = rows.filter((r) => squash(canonicalSlug(r)) === squash(want));
  if (alt.length === 1) return { row: alt[0], slug: canonicalSlug(alt[0]), exact: false };

  return null;
}