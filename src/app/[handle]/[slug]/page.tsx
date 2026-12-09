import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Wand2, BookOpen, Music2, Clock, Disc3, Headphones, Activity, GitBranch } from "lucide-react";
import { absoluteDate, trackTags, isoDuration } from "@/lib/catalog";
import { 
  SITE, pageMetadata, trackDescription, ogImageUrl, absoluteUrl,
  musicRecordingJsonLd, breadcrumbJsonLd, jsonLdScript,
  audioObjectJsonLd, personJsonLd, aggregateRatingJsonLd, 
  faqPageJsonLd, creativeWorkSeriesJsonLd 
} from "@/lib/seo";
import { avatarUrl, coverUrl } from "@/lib/covers";
import { ytThumb } from "@/lib/youtube";
import { formatDuration, formatCount } from "@/lib/utils";
import { TrackActions, TrackCoverIsland, TrackEmbed, TrackComments, TrackRelated, TrackPromptCopy, TrackClientOnly } from "@/components/track-island";
import { TrackTrust } from "@/components/track-trust";
import { PlayButton } from "@/components/play-button";
import { toPlayerTrack } from "@/components/player/track-registry";
import { getTrackBundle } from "@/server/content-service";
import { SUPABASE_URL, SUPABASE_KEY } from "@/server/env";
import { getRights } from "@/server/trust/service";
import { getRepo } from "@/server/store";
import { recordTrackView } from "@/server/analytics";
import { headers as nextHeaders, cookies } from "next/headers";
import type { Track, User } from "@/lib/types";
import { SimilarTracks } from "@/components/similar-tracks";
import { TrackAutoPlay } from "@/components/track-autoplay";

async function getFinishRate(trackId: string): Promise<{ finish_pct: number | null; plays: number; r100: number } | null> {
  try {
    const base = SUPABASE_URL.replace(/\/+$/, "");
    const res = await fetch(`${base}/rest/v1/rpc/get_track_finish_rate`, {
      method: "POST",
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ p_track_id: trackId }),
      next: { revalidate: 300 }
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data || typeof data !== "object") return null;
    return { finish_pct: data.finish_pct == null ? null : Number(data.finish_pct), plays: Number(data.plays ?? 0), r100: Number(data.r100 ?? 0) };
  } catch { return null; }
}

export const dynamic = "force-dynamic";
export const dynamicParams = true;
export function generateStaticParams() { return []; }

async function load(publicId: string): Promise<{ track: Track; artist: User; likeCount: number; parentTrack?: any; remixes?: any[] } | null> {
  try {
    const bundle = await getTrackBundle(publicId, null);
    if (!bundle) return null;
    const repo = getRepo();
    const profiles = await repo.listProfiles();
    const owner = profiles.find((p) => (p.legacy_id ?? p.id) === bundle.track.userId);
    if (!owner) return null;
    const artist: User = {
      id: owner.legacy_id ?? owner.id, name: owner.name, handle: owner.handle, email: "",
      verified: owner.verified, provider: owner.provider, bio: owner.bio,
      avatarPalette: owner.avatar_palette, createdAt: Date.parse(owner.created_at)
    };
    return { track: bundle.track, artist, likeCount: bundle.track.baseLikes, parentTrack: bundle.parentTrack, remixes: bundle.remixes };
  } catch { return null; }
}

export async function generateMetadata({ params }: { params: Promise<{ handle: string; slug: string }> }): Promise<Metadata> {
  const { handle, slug } = await params;
  const repo = getRepo();
  const profile = await repo.findProfileByHandle(handle);
  if (!profile) return pageMetadata({ title: "Track", description: `Listen to AI-generated music on ${SITE.name}.`, path: `/track/not-found`, noindex: true });
  
  const tracks = await repo.tracksByUser(profile.id);
  const track = tracks.find((t) => (t.slug && t.slug === slug) || t.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') === slug);
  if (!track) return pageMetadata({ title: "Track", description: `Listen to AI-generated music on ${SITE.name}.`, path: `/track/not-found`, noindex: true });

  const data = await load(track.legacy_id ?? track.id);
  if (!data) return pageMetadata({ title: "Track", description: `Listen to AI-generated music on ${SITE.name}.`, path: `/track/not-found`, noindex: true });
  
  const { track: t, artist } = data;
  const coverImage = t.source === "youtube" && t.youtubeId ? ytThumb(t.youtubeId) : coverUrl(t.coverSeed, t.coverPalette);

  return {
    ...pageMetadata({
      title: `${t.title} — ${artist.name}`,
      description: trackDescription(t, artist),
      path: `/${artist.handle}/${t.slug || t.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      image: ogImageUrl({ title: t.title, subtitle: artist.name, kind: t.source === "youtube" ? "youtube" : "track", imageUrl: coverImage }),
      keywords: [...trackTags(t), artist.name, "AI music", `${artist.name} AI songs`],
      type: "music.song", publishedTime: t.createdAt, modifiedTime: t.updatedAt
    }),
    other: { 'link': `<${coverImage}>; rel=preload; as=image` }
  };
}

function LyricBlocks({ lyrics }: { lyrics: string }) {
  return (
    <div className="lyrics">
      {lyrics.replace(/\r/g, "").split(/\n{2,}/).map((block, bi) => (
        <div className="stanza" key={bi}>
          {block.split("\n").map((line, li) => {
            const m = line.trim().match(/^\[(.+)\]$/);
            if (m) return <span className="sec-marker" key={li}>{m[1]}</span>;
            return <span className="lyric-line" key={li}>{line || "\u00A0"}</span>;
          })}
        </div>
      ))}
    </div>
  );
}

export default async function TrackPage({ params, searchParams }: { params: Promise<{ handle: string; slug: string }>, searchParams: Promise<{ autoplay?: string }> }) {
  const { handle, slug } = await params;
  const { autoplay } = await searchParams;
  const repo = getRepo();

  const profile = await repo.findProfileByHandle(handle);
  if (!profile) return notFound();
  
  const tracks = await repo.tracksByUser(profile.id);
  const track = tracks.find((t) => (t.slug && t.slug === slug) || t.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') === slug);

  if (!track || track.deleted_at) return notFound();

  // Canonical redirect: If the requested slug doesn't match the actual slug, 308 redirect to the correct one
  const canonicalSlug = track.slug || track.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  if (slug !== canonicalSlug) {
    redirect(`/${handle}/${canonicalSlug}`, 308);
  }

  // Reuse existing load logic with the resolved public ID
  const publicId = track.legacy_id ?? track.id;
  const data = await load(publicId);
  if (!data) return <TrackClientOnly trackId={publicId} />;

  const headersList = await nextHeaders();
  const cookieStore = await cookies();
  void recordTrackView(publicId, new Request("http://internal", { headers: Object.fromEntries(headersList.entries()) }), cookieStore.get("session")?.value ?? null, "track_page");

  const { track: t, artist, likeCount, parentTrack, remixes } = data;
  const rights = await getRights(t.id).catch(() => null);
  const tags = trackTags(t);
  const cover = t.source === "youtube" && t.youtubeId ? ytThumb(t.youtubeId) : coverUrl(t.coverSeed, t.coverPalette);
  const finishRate = await getFinishRate(t.id);

  let related: Track[] = [];
  try {
    const profiles = await repo.listProfiles();
    const ownerRow = profiles.find((p) => (p.legacy_id ?? p.id) === artist.id);
    if (ownerRow) {
      const rows = await repo.tracksByUser(ownerRow.id);
      related = rows.filter((r) => (r.legacy_id ?? r.id) !== t.id).slice(0, 6).map((r) => ({
        id: r.legacy_id ?? r.id, userId: artist.id, title: r.title, source: r.source,
        youtubeId: r.youtube_id ?? undefined, coverSeed: r.cover_seed, coverPalette: r.cover_palette,
        background: r.background, stylePrompt: r.style_prompt, lyrics: r.lyrics,
        instrumental: r.instrumental, duration: r.duration ?? undefined,
        plays: r.plays, baseLikes: r.like_count, createdAt: Date.parse(r.created_at)
      }));
    }
  } catch { /* keep empty */ }

  const crumbs = [
    { name: "Home", path: "/" }, { name: "Discover", path: "/discover" },
    { name: artist.name, path: `/profile/${artist.handle}` }, { name: t.title, path: `/${artist.handle}/${canonicalSlug}` }
  ];

  return (
    <div className="detail-page">
      {autoplay === "true" && <TrackAutoPlay track={t} artist={artist} />}
      
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdScript(musicRecordingJsonLd(t, artist))} />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdScript(breadcrumbJsonLd(crumbs))} />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdScript(audioObjectJsonLd(t, artist, absoluteUrl(`/${artist.handle}/${canonicalSlug}`)))} />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdScript(personJsonLd(artist))} />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdScript(aggregateRatingJsonLd(likeCount, t.plays))} />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdScript(faqPageJsonLd(t, artist, rights))} />
      {creativeWorkSeriesJsonLd(t, parentTrack, remixes) && (
        <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdScript(creativeWorkSeriesJsonLd(t, parentTrack, remixes))} />
      )}

      <nav className="seo-crumbs" aria-label="Breadcrumb">
        <Link href="/" className="back-link"><ArrowLeft size={16} />Feed</Link>
        <span aria-hidden>/</span><Link href="/discover">Discover</Link>
        <span aria-hidden>/</span><Link href={`/profile/${artist.handle}`}>{artist.name}</Link>
        <span aria-hidden>/</span><span aria-current="page">{t.title}</span>
      </nav>

      <article className="track-hero fade-up">
        <TrackCoverIsland trackId={t.id} />
        <div className="hero-info">
          <div className="hero-badges">
            <span className={`src-badge ${t.source === "youtube" ? "yt" : t.preset ? "gen" : "up"}`}>
              {t.source === "youtube" ? (t.live ? "YouTube · Live" : "YouTube") : t.preset ? "Synthesized" : "Upload"}
            </span>
            {t.duration && <span className="src-badge neutral"><Clock size={13} />{formatDuration(t.duration)}</span>}
            <span className="src-badge neutral">{t.instrumental ? "Instrumental" : "Vocal"}</span>
          </div>
          <h1 className="hero-title">{t.title}</h1>
          <div className="artist-row">
            <Link href={`/profile/${artist.handle}`} className="artist-link">
              <span className="avatar-ring" style={{ width: 48, height: 48 }}>
                <img className="avatar-img" src={avatarUrl(artist.name, artist.avatarPalette)} alt={artist.name} width={42} height={42} />
              </span>
              <span><strong>{artist.name}</strong><em>@{artist.handle} · <time dateTime={new Date(t.createdAt).toISOString()}>{absoluteDate(t.createdAt)}</time></em></span>
            </Link>
          </div>
          {t.background && <p className="seo-lead">{t.background.split(". ")[0]}.</p>}
          <TrackActions trackId={t.id} />
          <dl className="seo-facts">
            <div><dt>Artist</dt><dd><Link href={`/profile/${artist.handle}`}>{artist.name}</Link></dd></div>
            <div><dt>Published</dt><dd><time dateTime={new Date(t.createdAt).toISOString()}>{absoluteDate(t.createdAt)}</time></dd></div>
            <div><dt>Source</dt><dd>{t.source === "youtube" ? "YouTube embed" : t.preset ? "Browser-synthesized audio" : "Direct upload"}</dd></div>
            {isoDuration(t.duration) && <div><dt>Duration</dt><dd>{formatDuration(t.duration)}</dd></div>}
            <div><dt>Plays</dt><dd>{formatCount(t.plays)}</dd></div>
            {finishRate && finishRate.plays >= 10 && finishRate.finish_pct !== null && (
              <div><dt>Finish Rate</dt><dd><span className="finish-badge" title={`${finishRate.r100} of ${finishRate.plays} listeners finished this track`}><Activity size={12} /> {finishRate.finish_pct.toFixed(0)}% finish</span></dd></div>
            )}
            <div><dt>Likes</dt><dd>{formatCount(likeCount)}</dd></div>
            <div><dt>Lyrics</dt><dd>{t.instrumental ? "Instrumental" : "Full lyrics published"}</dd></div>
          </dl>
        </div>
      </article>

      {t.source === "youtube" && t.youtubeId && <TrackEmbed trackId={t.id} youtubeId={t.youtubeId} />}
      <TrackTrust trackId={t.id} title={t.title} ownerPublicId={artist.id} initialRights={rights} />

      {t.stylePrompt && (
        <section className="section seo-section" id="prompt">
          <h2 className="section-title"><Wand2 size={18} />Style / Prompt</h2>
          <div className="prompt-block"><p>{t.stylePrompt}</p><TrackPromptCopy prompt={t.stylePrompt} /></div>
          {tags.length > 0 && <div className="seo-tagrow">{tags.map((tag) => <Link key={tag} className="chip" href={`/discover?tag=${encodeURIComponent(tag)}`}>{tag}</Link>)}</div>}
        </section>
      )}
      {t.background && (
        <section className="section seo-section" id="background">
          <h2 className="section-title"><BookOpen size={18} />Background — the story behind {t.title}</h2>
          <p className="prose">{t.background}</p>
        </section>
      )}
      <section className="section seo-section" id="lyrics">
        <h2 className="section-title"><Music2 size={18} />Lyrics</h2>
        {t.instrumental || !t.lyrics.trim() ? (
          <div className="instru"><Disc3 size={34} className="slow-spin" /><div><strong>Instrumental</strong><p>No lyrics — let the frequencies do the talking.</p></div></div>
        ) : <LyricBlocks lyrics={t.lyrics} />}
      </section>

      {(parentTrack || (remixes && remixes.length > 0)) && (
        <section className="section seo-section" id="family-tree">
          <h2 className="section-title"><GitBranch size={18} />Family Tree</h2>
          {parentTrack && (
            <div style={{ marginBottom: "24px", padding: "16px", background: "rgba(139, 92, 246, 0.08)", border: "1px solid rgba(139, 92, 246, 0.2)", borderRadius: "12px" }}>
              <p style={{ fontSize: "13px", color: "var(--muted)", marginBottom: "8px", fontWeight: 600 }}>↪ Remixed from</p>
              <Link href={`/${parentTrack.artistHandle || 'artist'}/${parentTrack.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`} style={{ display: "flex", alignItems: "center", gap: "12px", textDecoration: "none", color: "inherit" }}>
                <img src={coverUrl(parentTrack.coverSeed, parentTrack.coverPalette)} alt="" style={{ width: "48px", height: "48px", borderRadius: "8px", objectFit: "cover" }} />
                <div><strong style={{ fontSize: "15px", color: "var(--ink)" }}>{parentTrack.title}</strong><em style={{ display: "block", fontSize: "12px", color: "var(--muted)" }}>Original track</em></div>
              </Link>
            </div>
          )}
          {remixes && remixes.length > 0 && (
            <div>
              <p style={{ fontSize: "13px", color: "var(--muted)", marginBottom: "12px", fontWeight: 600 }}>🔀 {remixes.length} Remix{remixes.length === 1 ? "" : "es"} of this track</p>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: "16px" }}>
                {remixes.map((remix: any) => (
                  <Link key={remix.id} href={`/${remix.artistHandle || 'artist'}/${remix.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`} style={{ display: "flex", flexDirection: "column", gap: "8px", textDecoration: "none", color: "inherit", padding: "12px", background: "var(--panel, rgba(255,255,255,0.03))", border: "1px solid var(--line, rgba(255,255,255,0.08))", borderRadius: "12px", transition: "all 0.2s" }}>
                    <img src={coverUrl(remix.coverSeed, remix.coverPalette)} alt="" loading="lazy" decoding="async" style={{ width: "100%", aspectRatio: "1/1", borderRadius: "8px", objectFit: "cover" }} />
                    <strong style={{ fontSize: "14px", color: "var(--ink, #fff)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{remix.title}</strong>
                    <span style={{ fontSize: "12px", color: "var(--muted, #a1a1aa)" }}>{formatCount(remix.plays)} plays</span>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      <SimilarTracks trackId={t.id} />
      <TrackComments trackId={t.id} />

      {related.length > 0 && (
        <section className="section seo-section" id="related">
          <h2 className="section-title"><Headphones size={18} />More from {artist.name}</h2>
          <ul className="seo-tracklist">
            {related.map((r) => (
              <li key={r.id}>
                <PlayButton trackId={r.id} size="sm" title={r.title} meta={toPlayerTrack(r, artist)} tracks={[t, ...related].map((x) => toPlayerTrack(x, artist))} />
                <div>
                  <Link href={`/${artist.handle}/${r.slug || r.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`} className="seo-tracklist-title">{r.title}</Link>
                  <p>{r.stylePrompt}</p>
                </div>
                <span className="seo-tracklist-meta">{r.instrumental ? "Instrumental" : "Vocal"} · {formatCount(r.plays)} plays</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <TrackRelated trackId={t.id} />

      <section className="seo-context">
        <h2>About this track</h2>
        <p><strong>{t.title}</strong> is an {t.instrumental ? "instrumental" : "AI-assisted vocal"} track published by <Link href={`/profile/${artist.handle}`}>{artist.name}</Link> on {SITE.name}. The provenance panel above records the licence, the AI tool used and the creator&apos;s human contribution.</p>
        <p><Link href="/discover">Browse the catalog</Link> · <Link href="/legal/dmca">Copyright &amp; takedown policy</Link> · <Link href="/create">Post your own track</Link></p>
      </section>
    </div>
  );
}