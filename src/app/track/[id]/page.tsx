// src/app/track/[id]/page.tsx

import { redirect, notFound } from "next/navigation";
import { getRepo } from "@/server/store";

export const dynamic = "force-dynamic";

export default async function OldTrackRedirect({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const repo = getRepo();

  // Resolve legacy ID or UUID
  const realId = id.startsWith("t-") ? (await repo.findTrackByLegacy(id))?.id : id;
  const track = realId ? await repo.findTrackById(realId) : null;

  if (!track || track.deleted_at) return notFound();

  // Get the artist's handle
  const profile = await repo.findProfileById(track.user_id);
  if (!profile) return notFound();

  // Generate the new canonical URL (safely)
  const safeTitle = track.title || "track";
  const slug = track.slug || safeTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const newUrl = `/${profile.handle}/${slug}`;

  // 308 Permanent Redirect
  redirect(newUrl);
}