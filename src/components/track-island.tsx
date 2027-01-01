"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { startFinishTracking, updateFinishProgress, stopFinishTracking } from "@/lib/finish-tracker";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Play, Pause, Heart, Bookmark, Share2, Pencil, Trash2, Loader2, Youtube,
  Headphones, ArrowLeft, Wand2, BookOpen, Music2, MessageCircle, GitBranch
} from "lucide-react";
import { useStore, useToast } from "@/lib/store";
import { usePlayer } from "@/lib/player";
import { useTrackThumb, SourceBadge, LyricsView, CommentsPanel, CompactCard } from "@/components/track-card";
import { Avatar, SmartImg, CopyButton, ConfirmDialog, EmptyState } from "@/components/ui";
import { ReportDialog } from "@/components/report-dialog";
import { AddToPlaylistButton } from "@/components/playlist-ui";
import { toPlayerTrack } from "@/components/player/track-registry";
import { copyText, blip, formatCount, formatDuration, timeAgo } from "@/lib/utils";
import { getAutoplayEnabled } from "@/lib/autoplay";

/** Mirrors the canonical slug logic in /[handle]/[slug]/page.tsx. */
function slugify(title: string): string {
  return String(title ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
function canonicalTrackPath(track: { slug?: string | null; title: string }, handle?: string | null): string {
  return `/${handle || "unknown"}/${track.slug || slugify(track.title)}`;
}

function useGate() {
  const { currentUser } = useStore();
  const toast = useToast();
  const router = useRouter();
  return (what: string, next: string): boolean => {
    if (currentUser) return true;
    toast.push({ kind: "info", msg: `Log in to ${what}.`, action: { label: "Log in", fn: () => router.push(`/login?next=${encodeURIComponent(next)}`) } });
    return false;
  };
}

export function TrackActions({ trackId, plays }: { trackId: string; plays?: number }) {
  const store = useStore();
  const toast = useToast();
  const player = usePlayer();
  const router = useRouter();
  const gate = useGate();
  const { state, currentUser, userById, likeCount, isLiked, isSaved, isFollowing, toggleLike, toggleSave, toggleFollow, deleteTrack, commentsFor } = store;
  const track = state.tracks.find((t) => t.id === trackId);
  const [confirmDel, setConfirmDel] = useState(false);
  if (!track) return null;

  // The server-rendered count is authoritative. The store copy arrives from a
  // separate /api/tracks fetch and can lag behind or omit the column.
  const playCount = Number.isFinite(plays as number) ? Number(plays) : Number(track.plays ?? 0);

  const artist = userById(track.userId);
  const liked = isLiked(track.id);
  const saved = isSaved(track.id);
  const owner = currentUser?.id === track.userId;
  const isThis = player.track?.id === track.id;
  const playing = isThis && player.playing;

  // Canonical everywhere: /{handle}/{slug}, never /track/{id}.
  const path = canonicalTrackPath(track as any, artist?.handle);

  // 🔊 Convert store Track → PlayerTrack (resolves audioKey/audioPath into audioUrl)
  const playableQueue = [track, ...state.tracks.filter((t) => t.userId === track.userId && t.id !== track.id)]
    .map((t) => toPlayerTrack(t, userById(t.userId)));

  const share = async () => {
    const ok = await copyText(`${window.location.origin}${path}`);
    toast.push({ kind: ok ? "ok" : "err", msg: ok ? "Link copied — spread the sound." : "Couldn't copy the link." });
  };

  return (
    <>
      <div className="stat-row seo-stats">
        <span className="stat-plays" title={`${playCount.toLocaleString()} plays`}>
          <span className="stat-eq" aria-hidden><i /><i /><i /><i /></span>
          <strong>{formatCount(playCount)}</strong> plays
        </span>
        <span className={`stat-loves${liked ? " on" : ""}`} title={`${likeCount(track).toLocaleString()} loves`}>
          <Heart size={14} fill="currentColor" />
          <strong>{formatCount(likeCount(track))}</strong> loves
        </span>
        <span className="stat-talk" title={`${commentsFor(track.id).length} comments`}>
          <MessageCircle size={14} />
          <strong>{formatCount(commentsFor(track.id).length)}</strong> comments
        </span>
      </div>
      <div className="big-actions seo-actions">
        <button className="btn btn-brand" onClick={() => (isThis ? player.toggle() : player.playQueue(playableQueue, 0))}>
          {isThis && player.buffering ? <Loader2 size={17} className="spin" /> : playing ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}
          <span>{playing ? "Pause" : "Play track"}</span>
        </button>
        <button
          className={`btn btn-ghost icon-label love-btn${liked ? " liked" : ""}`}
          aria-pressed={liked}
          onClick={() => { if (gate("like music", path)) { toggleLike(track.id); if (!liked) blip(state.prefs.muted, 920); } }}
        >
          <span className="love-ico">
            <Heart size={17} fill={liked ? "currentColor" : "none"} />
          </span>
          <span>{liked ? "Loved" : "Love"}</span>
        </button>
        <button
          className={`btn btn-ghost icon-label save-btn${saved ? " saved" : ""}`}
          aria-pressed={saved}
          onClick={() => { if (gate("save music", path)) { toggleSave(track.id); toast.push({ kind: "ok", msg: saved ? "Removed from saved." : "Saved to your collection." }); } }}
        >
          <span className="save-ico">
            <Bookmark size={17} fill={liked ? "currentColor" : "none"} />
          </span>
          <span>{saved ? "Saved" : "Save"}</span>
        </button>
        <button className="btn btn-ghost icon-label" onClick={share}><Share2 size={17} /><span>Share</span></button>
        <AddToPlaylistButton trackId={track.id} title={track.title} />
        <Link href={`/create?remix=${track.id}`} className="btn btn-outline icon-label">
          <GitBranch size={17} /><span>Remix</span>
        </Link>
        {artist && !owner && (
          <button className={`btn ${isFollowing(artist.id) ? "btn-ghost" : "btn-outline"} icon-label`} onClick={() => { if (gate("follow artists", path)) { toggleFollow(artist.id); toast.push({ kind: "ok", msg: isFollowing(artist.id) ? `Unfollowed ${artist.name}.` : `Following ${artist.name}.` }); } }}>
            <span>{isFollowing(artist.id) ? "Following" : `Follow ${artist.name.split(" ")[0]}`}</span>
          </button>
        )}
        {owner && (
          <>
            <Link href={`/create?edit=${track.id}`} className="btn btn-ghost icon-label"><Pencil size={16} /><span>Edit</span></Link>
            <button className="btn btn-danger-ghost icon-label" onClick={() => setConfirmDel(true)}><Trash2 size={16} /><span>Delete</span></button>
          </>
        )}
      </div>

      <ConfirmDialog
        open={confirmDel} onClose={() => setConfirmDel(false)}
        onConfirm={() => {
          const undo = deleteTrack(track.id);
          toast.push({ kind: "info", msg: `“${track.title}” deleted.`, action: undo ? { label: "Undo", fn: undo } : undefined });
          router.push("/");
        }}
        title="Delete this track?"
        body={<p>“<strong>{track.title}</strong>” will be removed from the feed along with its comments and likes. You can undo for a few seconds.</p>}
      />
    </>
  );
}

export function TrackCoverIsland({ trackId }: { trackId: string }) {
  const { state, userById } = useStore();
  const player = usePlayer();
  const track = state.tracks.find((t) => t.id === trackId);
  const { src, fallback } = useTrackThumb(track ?? ({ coverSeed: trackId, coverPalette: 0, source: "upload" } as any));
  if (!track) return null;
  const isThis = player.track?.id === track.id;
  const playing = isThis && player.playing;

  return (
    <div className={`hero-cover${playing ? " spinning-glow" : ""}`}>
      <SmartImg src={src} fallback={fallback} alt={`Cover art for ${track.title}`} className="hero-cover-img" priority sizes="50vw" width={640} height={640} />
      <button
        className="hero-play"
        onClick={() => {
          if (isThis) { player.toggle(); return; }
          const q = [track, ...state.tracks.filter((t) => t.userId === track.userId && t.id !== track.id)]
            .map((t) => toPlayerTrack(t, userById(t.userId)));
          player.playQueue(q, 0);
        }}
        aria-label={playing ? "Pause" : "Play"}
      >
        {isThis && player.buffering ? <Loader2 size={30} className="spin" /> : playing ? <Pause size={30} fill="currentColor" /> : <Play size={30} fill="currentColor" className="nudge" />}
      </button>
      {track.live && <span className="live-badge corner"><i />LIVE</span>}
    </div>
  );
}

export function TrackEmbed({ trackId, youtubeId, autoplay = false, nextHref }: {
  trackId: string; youtubeId: string; autoplay?: boolean; nextHref?: string | null;
}) {
  const player = usePlayer();
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const ytPlayerRef = useRef<any>(null);
  const hasCountedRef = useRef(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const trackingRef = useRef(false);

  // Read through a ref so the YT callback never captures a stale href.
  const nextHrefRef = useRef<string | null>(nextHref ?? null);
  useEffect(() => { nextHrefRef.current = nextHref ?? null; }, [nextHref]);

  const active = player.track?.id === trackId && player.playing;

  const stopPoll = useCallback(() => {
    if (pollRef.current) { clearInterval(pollRef.current); pollRef.current = null; }
  }, []);

  // YouTube reports duration 0 until metadata lands, so retry until it is real.
  const beginTracking = useCallback((yt: any) => {
    if (trackingRef.current) return true;
    const dur = Number(yt?.getDuration?.() ?? 0);
    if (!Number.isFinite(dur) || dur < 1) return false;
    startFinishTracking(trackId, dur);
    trackingRef.current = true;
    return true;
  }, [trackId]);

  const startPoll = useCallback((yt: any) => {
    stopPoll();
    pollRef.current = setInterval(() => {
      try {
        if (!beginTracking(yt)) return;
        const t = Number(yt?.getCurrentTime?.() ?? 0);
        if (Number.isFinite(t)) updateFinishProgress(t, false);
      } catch { /* never block playback */ }
    }, 1000);
  }, [beginTracking, stopPoll]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const w = window as any;

    const initPlayer = () => {
      if (!containerRef.current || ytPlayerRef.current) return;

      ytPlayerRef.current = new w.YT.Player(containerRef.current, {
        videoId: youtubeId,
        playerVars: {
          playsinline: 1,
          controls: 1,
          rel: 0,
          modestbranding: 1,
          autoplay: autoplay ? 1 : 0,
          mute: autoplay ? 1 : 0
        },
        events: {
          onReady: (event: any) => {
            if (autoplay) {
              try { event.target.unMute(); } catch {}
              try { event.target.playVideo(); } catch {}
              if (beginTracking(event.target)) startPoll(event.target);
            }
          },
          onStateChange: (event: any) => {
            const yt = event.target;

            // 1 = Playing
            if (event.data === 1) {
              if (!hasCountedRef.current) {
                hasCountedRef.current = true;
                import("@/lib/analytics-client").then(({ trackPlay }) => {
                  trackPlay(trackId, "youtube_embed");
                });
              }
              beginTracking(yt);
              startPoll(yt);
            }

            // 2 = Paused — same listen, keep the flag and the milestone set.
            if (event.data === 2) stopPoll();

            // 0 = Ended — force the 100% milestone, then close the listen.
            if (event.data === 0) {
              stopPoll();
              try {
                const dur = Number(yt?.getDuration?.() ?? 0);
                if (trackingRef.current && dur >= 1) updateFinishProgress(dur, false);
              } catch {}
              stopFinishTracking();
              trackingRef.current = false;
              hasCountedRef.current = false;

              // This embed is a separate YT instance from the dock's engine,
              // so it can't advance the dock queue. Navigate instead and let
              // the next page's embed autoplay itself via ?autoplay=true.
              // (player.playNext() never existed — the TypeError was swallowed.)
              const href = nextHrefRef.current;
              if (getAutoplayEnabled() && href) router.push(href);
            }
          }
        }
      });
    };

    if (w.YT?.Player) {
      initPlayer();
    } else {
      const prev = typeof w.onYouTubeIframeAPIReady === "function" ? w.onYouTubeIframeAPIReady : null;
      w.onYouTubeIframeAPIReady = () => { prev?.(); initPlayer(); };
      if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
        const tag = document.createElement("script");
        tag.src = "https://www.youtube.com/iframe_api";
        tag.async = true;
        document.head.appendChild(tag);
      }
    }

    return () => {
      stopPoll();
      stopFinishTracking();
      trackingRef.current = false;
      hasCountedRef.current = false;
      if (ytPlayerRef.current) {
        try { ytPlayerRef.current.destroy(); } catch {}
        ytPlayerRef.current = null;
      }
    };
  }, [youtubeId, trackId, autoplay, beginTracking, startPoll, stopPoll]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (active && ytPlayerRef.current) {
      stopPoll();
      try { ytPlayerRef.current.pauseVideo(); } catch {}
    }
  }, [active, stopPoll]);

  return (
    <section className="section seo-section" id="watch">
      <h2 className="section-title"><Youtube size={18} />Watch on YouTube</h2>
      <div className="yt-embed-wrap big">
        <div ref={containerRef} id={`yt-player-${trackId}`} />
      </div>
    </section>
  );
}

export function TrackComments({ trackId }: { trackId: string }) {
  const { state, commentsFor } = useStore();
  const track = state.tracks.find((t) => t.id === trackId);
  if (!track) return null;
  return (
    <section className="section seo-section" id="comments">
      <h2 className="section-title"><MessageCircle size={18} />Comments · {commentsFor(trackId).length}</h2>
      <div className="comments-full"><CommentsPanel track={track} /></div>
    </section>
  );
}

export function TrackRelated({ trackId }: { trackId: string }) {
  const { state, userById } = useStore();
  const track = state.tracks.find((t) => t.id === trackId);
  if (!track) return null;
  const artist = userById(track.userId);
  const more = state.tracks.filter((t) => t.userId === track.userId && t.id !== track.id).slice(0, 6);
  if (!more.length || !artist) return null;
  return (
    <section className="section seo-section" id="more">
      <h2 className="section-title"><Headphones size={18} />More from {artist.name}</h2>
      {/* CompactCard expects Track[], not string[] */}
      <div className="grid3">{more.map((t) => <CompactCard key={t.id} track={t} queue={[track, ...more]} />)}</div>
    </section>
  );
}

export function TrackPromptCopy({ prompt }: { prompt: string }) {
  return <CopyButton text={prompt} label="Copy prompt" />;
}

// ── YouTube-style Sidebar Components ──

export function TrackRelatedSidebar({ related, currentArtistHandle }: { related: any[]; currentArtistHandle: string }) {
  if (!related || related.length === 0) return null;

  return (
    <div className="related-sidebar-list">
      {related.map((t) => (
        <SidebarTrackCard key={t.id} track={t} artistHandle={currentArtistHandle} />
      ))}
    </div>
  );
}

function SidebarTrackCard({ track, artistHandle }: { track: any; artistHandle: string }) {
  const player = usePlayer();
  const { userById, likeCount } = useStore();
  const { src, fallback } = useTrackThumb(track);
  const artist = userById(track.userId);
  const isThis = player.track?.id === track.id;

  const trackUrl = canonicalTrackPath(track, artistHandle);

  return (
    <Link href={trackUrl} className="sidebar-track-card">
      <div className="sidebar-track-thumb">
        <SmartImg src={src} fallback={fallback} alt="" className="sidebar-thumb-img" />
        {track.duration && <span className="sidebar-track-dur">{formatDuration(track.duration)}</span>}
        {isThis && player.playing && <span className="sidebar-playing-indicator">Playing</span>}
      </div>
      <div className="sidebar-track-info">
        <h4 className="sidebar-track-title">{track.title}</h4>
        <p className="sidebar-track-artist">{artist?.name || 'Unknown Artist'}</p>
        <div className="sidebar-track-meta">
          <span>{formatCount(likeCount(track))} loves</span>
          <span>·</span>
          <span>{formatCount(track.plays)} plays</span>
        </div>
      </div>
    </Link>
  );
}

export function ReportTrackButton({ trackId, trackTitle }: { trackId: string; trackTitle: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        className="btn btn-ghost btn-sm"
        onClick={() => setOpen(true)}
        style={{ flexShrink: 0 }}
      >
        Report this track
      </button>
      {open && typeof window !== "undefined" && (
        <ReportDialog
          open={open}
          onClose={() => setOpen(false)}
          trackId={trackId}
          targetLabel={trackTitle}
        />
      )}
    </>
  );
}

/** Renders tracks that exist only in this browser (created after the demo seed). */
export function TrackClientOnly({ trackId }: { trackId: string }) {
  const store = useStore();
  const player = usePlayer();
  const toast = useToast();
  const router = useRouter();
  const gate = useGate();
  const { state, currentUser, userById, likeCount, isLiked, isSaved, toggleLike, toggleSave, commentsFor } = store;
  const track = state.tracks.find((t) => t.id === trackId);
  const { src, fallback } = useTrackThumb(track ?? ({ coverSeed: trackId, coverPalette: 0, source: "upload" } as any));
  const [confirmDel, setConfirmDel] = useState(false);

  useEffect(() => {
    if (window.location.hash) {
      const el = document.querySelector(window.location.hash);
      if (el) setTimeout(() => el.scrollIntoView({ behavior: "smooth", block: "start" }), 90);
    }
  }, [trackId]);

  if (!track) {
    return (
      <div className="detail-page">
        <EmptyState icon={<Headphones size={32} />} title="This track faded out"
          body="It may have been deleted, or it only exists in another browser's local studio. The feed still has plenty of sound."
          action={<Link href="/" className="btn btn-brand"><ArrowLeft size={16} />Back to the feed</Link>} />
      </div>
    );
  }

  const artist = userById(track.userId)!;
  const liked = isLiked(track.id);
  const saved = isSaved(track.id);
  const owner = currentUser?.id === track.userId;
  const isThis = player.track?.id === track.id;
  const playing = isThis && player.playing;
  const more = state.tracks.filter((t) => t.userId === track.userId && t.id !== track.id).slice(0, 6);
  const path = canonicalTrackPath(track as any, artist?.handle);

  // 🔊 This was missing — the button below referenced an undefined variable.
  const playableQueue = [track, ...state.tracks.filter((t) => t.userId === track.userId && t.id !== track.id)]
    .map((t) => toPlayerTrack(t, userById(t.userId)));

  return (
    <div className="detail-page">
      <Link href="/" className="back-link"><ArrowLeft size={16} />Back to feed</Link>
      <div className="track-hero fade-up">
        <div className={`hero-cover${playing ? " spinning-glow" : ""}`}>
          <SmartImg src={src} fallback={fallback} alt={`Cover art for ${track.title}`} className="hero-cover-img" priority sizes="50vw" width={640} height={640} />
          <button className="hero-play" onClick={() => (isThis ? player.toggle() : player.playQueue(playableQueue, 0))} aria-label={playing ? "Pause" : "Play"}>
            {isThis && player.buffering ? <Loader2 size={30} className="spin" /> : playing ? <Pause size={30} fill="currentColor" /> : <Play size={30} fill="currentColor" className="nudge" />}
          </button>
        </div>
        <div className="hero-info">
          <div className="hero-badges"><SourceBadge t={track} /><span className="src-badge neutral">Local studio track</span></div>
          <h1 className="hero-title">{track.title}</h1>
          <div className="artist-row">
            <Link href={`/profile/${artist.handle}`} className="artist-link">
              <Avatar user={artist} size={42} ring />
              <span><strong>{artist.name}</strong><em>@{artist.handle} · {timeAgo(track.createdAt)}</em></span>
            </Link>
          </div>
          <div className="stat-row">
            <span><Play size={14} fill="currentColor" /><strong>{formatCount(track.plays)}</strong> plays</span>
            <span><Heart size={14} fill="currentColor" /><strong>{formatCount(likeCount(track))}</strong> likes</span>
            <span><MessageCircle size={14} /><strong>{commentsFor(track.id).length}</strong> comments</span>
          </div>
          <div className="big-actions">
            <button className="btn btn-brand" onClick={() => (isThis ? player.toggle() : player.playQueue(playableQueue, 0))}>
              {playing ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}<span>{playing ? "Pause" : "Play track"}</span>
            </button>
            <button className={`btn btn-ghost icon-label${liked ? " liked" : ""}`} onClick={() => { if (gate("like music", path)) toggleLike(track.id); }}>
              <Heart size={17} fill={liked ? "currentColor" : "none"} /><span>{liked ? "Liked" : "Like"}</span>
            </button>
            <button className={`btn btn-ghost icon-label${saved ? " saved" : ""}`} onClick={() => { if (gate("save music", path)) toggleSave(track.id); }}>
              <Bookmark size={17} fill={saved ? "currentColor" : "none"} /><span>{saved ? "Saved" : "Save"}</span>
            </button>
            <button className="btn btn-ghost icon-label" onClick={async () => { const ok = await copyText(`${window.location.origin}${path}`); toast.push({ kind: ok ? "ok" : "err", msg: ok ? "Link copied." : "Couldn't copy." }); }}>
              <Share2 size={17} /><span>Share</span>
            </button>
            {owner && <Link href={`/create?edit=${track.id}`} className="btn btn-ghost icon-label"><Pencil size={16} /><span>Edit</span></Link>}
            {owner && <button className="btn btn-danger-ghost icon-label" onClick={() => setConfirmDel(true)}><Trash2 size={16} /><span>Delete</span></button>}
          </div>
        </div>
      </div>

      {track.stylePrompt && (
        <section className="section" id="prompt">
          <h2 className="section-title"><Wand2 size={18} />Style / Prompt</h2>
          <div className="prompt-block"><p>{track.stylePrompt}</p><CopyButton text={track.stylePrompt} label="Copy prompt" /></div>
        </section>
      )}
      {track.background && (
        <section className="section" id="background">
          <h2 className="section-title"><BookOpen size={18} />Background</h2>
          <p className="prose">{track.background}</p>
        </section>
      )}
      <section className="section" id="lyrics">
        <h2 className="section-title"><Music2 size={18} />Lyrics</h2>
        <LyricsView track={track} />
      </section>
      <TrackComments trackId={track.id} />
      <TrackRelated trackId={track.id} />

      <ConfirmDialog open={confirmDel} onClose={() => setConfirmDel(false)}
        onConfirm={() => { const undo = store.deleteTrack(track.id); toast.push({ kind: "info", msg: `“${track.title}” deleted.`, action: undo ? { label: "Undo", fn: undo } : undefined }); router.push("/"); }}
        title="Delete this track?" body={<p>“<strong>{track.title}</strong>” will be removed from the feed. You can undo for a few seconds.</p>} />
    </div>
  );
}