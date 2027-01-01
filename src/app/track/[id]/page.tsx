import { redirect, notFound } from "next/navigation";
import { getRepo } from "@/server/store";
import { trackSlug } from "@/lib/slugs";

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
  const slug = trackSlug(track.title);
  const newUrl = `/${profile.handle}/${slug}`;

  // 308 Permanent Redirect (tells search engines to transfer all SEO value)
  redirect(newUrl);
}