import { permanentRedirect, notFound } from "next/navigation";
import { getRepo } from "@/server/store";
import { canonicalSlug } from "@/lib/slugs";

export const dynamic = "force-dynamic";

export default async function OldTrackRedirect({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const repo = getRepo();

  // Resolve legacy ID or UUID
  const realId = id.startsWith("t-") ? (await repo.findTrackByLegacy(id))?.id : id;
  const track = realId ? await repo.findTrackById(realId) : null;

  if (!track || track.deleted_at) return notFound();

  // Get the artist's current handle
  const profile = await repo.findProfileById(track.user_id);
  if (!profile) return notFound();

  // Generate the current canonical URL
  const newUrl = `/${profile.handle}/${canonicalSlug(track)}`;

  // 308 Permanent Redirect — transfers all SEO value to the canonical URL.
  permanentRedirect(newUrl);
}