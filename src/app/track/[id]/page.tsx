import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Wand2, BookOpen, Music2, Clock, Disc3, Headphones, Activity, GitBranch } from "lucide-react";
import { CATALOG_TRACKS, absoluteDate, trackTags, isoDuration } from "@/lib/catalog";
import { SITE, pageMetadata, trackDescription, ogImageUrl, musicRecordingJsonLd, breadcrumbJsonLd, jsonLdScript } from "@/lib/seo";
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
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ p_track_id: trackId }),
      next: { revalidate: 300 } // Cache for 5 minutes, no need for no-store
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data || typeof data !== "object") return null;
    return {
      finish_pct: data.finish_pct == null ? null : Number(data.finish_pct),
      plays: Number(data.plays ?? 0),
      r100: Number(data.r100 ?? 0)
    };
  } catch {
    return null;
  }
}

// Explicitly tell Next.js 15 this page is fully dynamic (prevents DYNAMIC_SERVER_USAGE errors)
export const dynamic = "force-dynamic";
export const dynamicParams = true;

export function generateStaticParams() {
  return [];
}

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
    return { 
      track: bundle.track, 
      artist, 
      likeCount: bundle.track.baseLikes,
      parentTrack: bundle.parentTrack,
      remixes: bundle.remixes
    };
  } catch { return null; }
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const data = await load(id);
  if (!data) return pageMetadata({ title: "Track", description: `Listen to AI-generated music on ${SITE.name}.`, path: `/track/${id}`, noindex: true });
  const { track, artist } = data;
  return pageMetadata({
    title: `${track.title} — ${artist.name}`,
    description: trackDescription(track, artist),
    path: `/track/${track.id}`,
    image: ogImageUrl({ 
      title: track.title, 
      subtitle: artist.name, 
      kind: track.source === "youtube" ? "youtube" : "track",
      imageUrl: track.source === "youtube" && track.youtubeId ? ytThumb(track.youtubeId) : coverUrl(track.coverSeed, track.coverPalette)
    }),
    keywords: [...trackTags(track), artist.name, "AI music", `${artist.name} AI songs`],
    type: "music.song", publishedTime: track.createdAt, modifiedTime: track.updatedAt
  });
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

export default async function TrackPage({ 
  params, 
  searchParams 
}: { 
  params: Promise<{ id: string }>,
  searchParams: Promise<{ autoplay?: string }> 
}) {
  const { id } = await params;
  const { autoplay } = await searchParams;
  const data = await load(id);
  if (!data) return <TrackClientOnly trackId={id} />;

  // ── Track view analytics (fire-and-forget) ──
  const headersList = await nextHeaders();
  const cookieStore = await cookies();
  // Note: viewerId is null here because resolving the session in this component 
  // would require refactoring `load`. Bot filtering, country detection, and 
  // new visitor tracking still work perfectly.
  void recordTrackView(id, new Request("http://internal", {
    headers: Object.fromEntries(headersList.entries())
  }), cookieStore.get("session")?.value ?? null, "track_page");

  const { track, artist, likeCount, parentTrack, remixes } = data;
  const rights = await getRights(track.id).catch(() => null);
  const tags = trackTags(track);
  const cover = track.source === "youtube" && track.youtubeId ? ytThumb(track.youtubeId) : coverUrl(track.coverSeed, track.coverPalette);
  const finishRate = await getFinishRate(track.id);

  let related: Track[] = [];
  try {
    const repo = getRepo();
    const profiles = await repo.listProfiles();
    const ownerRow = profiles.find((p) => (p.legacy_id ?? p.id) === artist.id);
    if (ownerRow) {
      const rows = await repo.tracksByUser(ownerRow.id);
      related = rows.filter((r) => (r.legacy_id ?? r.id) !== track.id).slice(0, 6).map((r) => ({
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
    { name: artist.name, path: `/profile/${artist.handle}` }, { name: track.title, path: `/track/${track.id}` }
  ];

  void cover;

  return (
    <div className="detail-page">
      {/* Auto-play trigger when coming from homepage play button */}
      {autoplay === "true" && <TrackAutoPlay track={track} artist={artist} />}
      
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdScript(musicRecordingJsonLd(track, artist))} />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdScript(breadcrumbJsonLd(crumbs))} />

      <nav className="seo-crumbs" aria-label="Breadcrumb">
        <Link href="/" className="back-link"><ArrowLeft size={16} />Feed</Link>
        <span aria-hidden>/</span><Link href="/discover">Discover</Link>
        <span aria-hidden>/</span><Link href={`/profile/${artist.handle}`}>{artist.name}</Link>
        <span aria-hidden>/</span><span aria-current="page">{track.title}</span>
      </nav>

      <article className="track-hero fade-up">
        <TrackCoverIsland trackId={track.id} />
        <div className="hero-info">
          <div className="hero-badges">
            <span className={`src-badge ${track.source === "youtube" ? "yt" : track.preset ? "gen" : "up"}`}>
              {track.source === "youtube" ? (track.live ? "YouTube · Live" : "YouTube") : track.preset ? "Synthesized" : "Upload"}
            </span>
            {track.duration && <span className="src-badge neutral"><Clock size={13} />{formatDuration(track.duration)}</span>}
            <span className="src-badge neutral">{track.instrumental ? "Instrumental" : "Vocal"}</span>
          </div>

          <h1 className="hero-title">{track.title}</h1>

          <div className="artist-row">
            <Link href={`/profile/${artist.handle}`} className="artist-link">
              <span className="avatar-ring" style={{ width: 48, height: 48 }}>
                <img className="avatar-img" src={avatarUrl(artist.name, artist.avatarPalette)} alt={artist.name} width={42} height={42} />
              </span>
              <span>
                <strong>{artist.name}</strong>
                <em>@{artist.handle} · <time dateTime={new Date(track.createdAt).toISOString()}>{absoluteDate(track.createdAt)}</time></em>
              </span>
            </Link>
          </div>

          {track.background && <p className="seo-lead">{track.background.split(". ")[0]}.</p>}
          <TrackActions trackId={track.id} />

          <dl className="seo-facts">
            <div><dt>Artist</dt><dd><Link href={`/profile/${artist.handle}`}>{artist.name}</Link></dd></div>
            <div><dt>Published</dt><dd><time dateTime={new Date(track.createdAt).toISOString()}>{absoluteDate(track.createdAt)}</time></dd></div>
            <div><dt>Source</dt><dd>{track.source === "youtube" ? "YouTube embed" : track.preset ? "Browser-synthesized audio" : "Direct upload"}</dd></div>
            {isoDuration(track.duration) && <div><dt>Duration</dt><dd>{formatDuration(track.duration)}</dd></div>}
            <div><dt>Plays</dt><dd>{formatCount(track.plays)}</dd></div>
            {finishRate && finishRate.plays >= 10 && finishRate.finish_pct !== null && (
              <div><dt>Finish Rate</dt><dd><span className="finish-badge" title={`${finishRate.r100} of ${finishRate.plays} listeners finished this track`}><Activity size={12} /> {finishRate.finish_pct.toFixed(0)}% finish</span></dd></div>
            )}
            <div><dt>Likes</dt><dd>{formatCount(likeCount)}</dd></div>
            <div><dt>Lyrics</dt><dd>{track.instrumental ? "Instrumental" : "Full lyrics published"}</dd></div>
          </dl>
        </div>
      </article>

      {track.source === "youtube" && track.youtubeId && <TrackEmbed trackId={track.id} youtubeId={track.youtubeId} />}

      <TrackTrust trackId={track.id} title={track.title} ownerPublicId={artist.id} initialRights={rights} />

      {track.stylePrompt && (
        <section className="section seo-section" id="prompt">
          <h2 className="section-title"><Wand2 size={18} />Style / Prompt</h2>
          <div className="prompt-block"><p>{track.stylePrompt}</p><TrackPromptCopy prompt={track.stylePrompt} /></div>
          {tags.length > 0 && <div className="seo-tagrow">{tags.map((t) => <Link key={t} className="chip" href={`/discover?tag=${encodeURIComponent(t)}`}>{t}</Link>)}</div>}
        </section>
      )}

      {track.background && (
        <section className="section seo-section" id="background">
          <h2 className="section-title"><BookOpen size={18} />Background — the story behind {track.title}</h2>
          <p className="prose">{track.background}</p>
        </section>
      )}

      <section className="section seo-section" id="lyrics">
        <h2 className="section-title"><Music2 size={18} />Lyrics</h2>
        {track.instrumental || !track.lyrics.trim() ? (
          <div className="instru"><Disc3 size={34} className="slow-spin" /><div><strong>Instrumental</strong><p>No lyrics — let the frequencies do the talking.</p></div></div>
        ) : <LyricBlocks lyrics={track.lyrics} />}
      </section>

      {/* ── Family Tree (Remixes) ── */}
      {(parentTrack || (remixes && remixes.length > 0)) && (
        <section className="section seo-section" id="family-tree">
          <h2 className="section-title"><GitBranch size={18} />Family Tree</h2>
          
          {parentTrack && (
            <div style={{ marginBottom: "24px", padding: "16px", background: "rgba(139, 92, 246, 0.08)", border: "1px solid rgba(139, 92, 246, 0.2)", borderRadius: "12px" }}>
              <p style={{ fontSize: "13px", color: "var(--muted)", marginBottom: "8px", fontWeight: 600 }}>↪ Remixed from</p>
              <Link href={`/track/${parentTrack.id}`} style={{ display: "flex", alignItems: "center", gap: "12px", textDecoration: "none", color: "inherit" }}>
                <img src={coverUrl(parentTrack.coverSeed, parentTrack.coverPalette)} alt="" style={{ width: "48px", height: "48px", borderRadius: "8px", objectFit: "cover" }} />
                <div>
                  <strong style={{ fontSize: "15px", color: "var(--ink)" }}>{parentTrack.title}</strong>
                  <em style={{ display: "block", fontSize: "12px", color: "var(--muted)" }}>Original track</em>
                </div>
              </Link>
            </div>
          )}

          {remixes && remixes.length > 0 && (
            <div>
              <p style={{ fontSize: "13px", color: "var(--muted)", marginBottom: "12px", fontWeight: 600 }}>🔀 {remixes.length} Remix{remixes.length === 1 ? "" : "es"} of this track</p>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: "16px" }}>
                {remixes.map((remix: any) => (
                  <Link key={remix.id} href={`/track/${remix.id}`} style={{ display: "flex", flexDirection: "column", gap: "8px", textDecoration: "none", color: "inherit", padding: "12px", background: "var(--panel, rgba(255,255,255,0.03))", border: "1px solid var(--line, rgba(255,255,255,0.08))", borderRadius: "12px", transition: "all 0.2s" }}>
                    <img src={coverUrl(remix.coverSeed, remix.coverPalette)} alt="" style={{ width: "100%", aspectRatio: "1/1", borderRadius: "8px", objectFit: "cover" }} />
                    <strong style={{ fontSize: "14px", color: "var(--ink, #fff)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{remix.title}</strong>
                    <span style={{ fontSize: "12px", color: "var(--muted, #a1a1aa)" }}>{formatCount(remix.plays)} plays</span>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      <SimilarTracks trackId={track.id} />
      <TrackComments trackId={track.id} />

      {related.length > 0 && (
        <section className="section seo-section" id="related">
          <h2 className="section-title"><Headphones size={18} />More from {artist.name}</h2>
          <ul className="seo-tracklist">
            {related.map((t) => (
              <li key={t.id}>
                <PlayButton
  trackId={t.id}
  size="sm"
  title={t.title}
  meta={toPlayerTrack(t, artist)}
  tracks={[track, ...related].map((x) => toPlayerTrack(x, artist))}
/>
                <div>
                  <Link href={`/track/${t.id}`} className="seo-tracklist-title">{t.title}</Link>
                  <p>{t.stylePrompt}</p>
                </div>
                <span className="seo-tracklist-meta">{t.instrumental ? "Instrumental" : "Vocal"} · {formatCount(t.plays)} plays</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <TrackRelated trackId={track.id} />

      <section className="seo-context">
        <h2>About this track</h2>
        <p>
          <strong>{track.title}</strong> is an {track.instrumental ? "instrumental" : "AI-assisted vocal"} track published by{" "}
          <Link href={`/profile/${artist.handle}`}>{artist.name}</Link> on {SITE.name}. The provenance panel above records the
          licence, the AI tool used and the creator&apos;s human contribution. The style prompt is copyable so other producers can
          study the wording and hear how small changes move the result.
        </p>
        <p>
          <Link href="/discover">Browse the catalog</Link> · <Link href="/legal/dmca">Copyright &amp; takedown policy</Link> · <Link href="/create">Post your own track</Link>
        </p>
      </section>
    </div>
  );
}