// src/components/player/player-dock.tsx

"use client";

/* ══════════════════════════════════════════════════════════════
   I LOVE AI MUSIC · PERSISTENT PLAYER DOCK  (Phase 1 · Batch 2)
   One bar, every page. Uploads play through the store's <audio>;
   YouTube drives a hidden IFrame engine; synth ships with Batch 3.
   ══════════════════════════════════════════════════════════════ */

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Play, Pause, SkipBack, SkipForward, Shuffle, Repeat, Repeat1,
  Volume2, VolumeX, ListMusic, X, Loader2, Music2
} from "lucide-react";
import { usePlayer, type PlayerEngine, type PlayerTrack } from "@/lib/player";
import { coverUrl } from "@/lib/covers";
import { getAutoplayEnabled } from "@/lib/autoplay";
import dynamic from "next/dynamic";

// Deferred: its CSS module was being preloaded on every page but only used
// when the user opens the fullscreen view.
const FullscreenPlayer = dynamic(() => import("./fullscreen-player"), { ssr: false });
import s from "./player-dock.module.css";

/** Dispatch this from anywhere to start playback. Batch 3's PlayButton rewiring uses it. */
export const PLAY_EVENT = "iloveai:play";
export type PlayRequestDetail = { tracks: PlayerTrack[]; index?: number; startAt?: number };

const fmtTime = (t: number) => {
  if (!Number.isFinite(t) || t <= 0) return "0:00";
  const m = Math.floor(t / 60);
  const sec = Math.floor(t % 60);
  return `${m}:${String(sec).padStart(2, "0")}`;
};

/* ── YouTube IFrame API loader (lazy, singleton) ── */

let ytApiPromise: Promise<any> | null = null;
function loadYouTubeAPI(): Promise<any> {
  if (typeof window === "undefined") return Promise.reject(new Error("no-window"));
  const w = window as any;
  if (w.YT?.Player) return Promise.resolve(w.YT);
  if (ytApiPromise) return ytApiPromise;
  ytApiPromise = new Promise((resolve, reject) => {
    const prev = typeof w.onYouTubeIframeAPIReady === "function" ? w.onYouTubeIframeAPIReady : null;
    w.onYouTubeIframeAPIReady = () => { prev?.(); resolve(w.YT); };
    const tag = document.createElement("script");
    tag.src = "https://www.youtube.com/iframe_api";
    tag.async = true;
    tag.onerror = () => { ytApiPromise = null; reject(new Error("yt-sdk-failed")); };
    document.head.appendChild(tag);
  });
  return ytApiPromise;
}

const YT_STATE = { ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3 } as const;

export default function PlayerDock() {
  const p = usePlayer();
  const pathname = usePathname();
  const isAdminRoute = pathname?.startsWith("/admin") ?? false;

  const [queueOpen, setQueueOpen] = useState(false);
  // The IFrame SDK is only fetched after the user asks for playback.
  const [armed, setArmed] = useState(false);
  const pendingPlayRef = useRef(false);
  const arm = useCallback((wantPlay: boolean) => {
    if (wantPlay) pendingPlayRef.current = true;
    setArmed(true);
  }, []);
  const [scrub, setScrub] = useState<number | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const seekRef = useRef<HTMLDivElement | null>(null);
  const queueRef = useRef<HTMLDivElement | null>(null);

  const { track, queue, index, playing, buffering, time, duration } = p;
  const shown = scrub ?? time;
  const fillPct = duration > 0 ? Math.max(0, Math.min(100, (shown / duration) * 100)) : 0;
  const volPct = Math.round(p.volume * 100);

  /* ── external play requests (the permanent seam) ── */

  useEffect(() => {
    const onPlay = (e: Event) => {
      const d = (e as CustomEvent<PlayRequestDetail>).detail;
      if (d?.tracks?.length) {
        arm(true);
        p.playQueue(d.tracks, d.index ?? 0, d.startAt ?? 0);
      }
    };
    window.addEventListener(PLAY_EVENT, onPlay);
    return () => window.removeEventListener(PLAY_EVENT, onPlay);
  }, [p.playQueue]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ── YouTube engine: lazy-init on the first youtube track ── */

  const ytPlayerRef = useRef<any>(null);
  const ytInitRef = useRef(false);
  const ytHostRef = useRef<HTMLDivElement | null>(null);
  const pollRef = useRef<number | null>(null);
  const volRef = useRef({ v: p.volume, m: p.muted });
  useEffect(() => { volRef.current = { v: p.volume, m: p.muted }; }, [p.volume, p.muted]);

  const stopPoll = useCallback(() => {
    if (pollRef.current != null) { window.clearInterval(pollRef.current); pollRef.current = null; }
  }, []);

  const startPoll = useCallback(() => {
    stopPoll();
    pollRef.current = window.setInterval(() => {
      const yt = ytPlayerRef.current;
      try {
        if (!yt?.getCurrentTime) return;
        p.reportTime(yt.getCurrentTime() ?? 0);
        const d = yt.getDuration?.();
        if (d) p.reportDuration(d);
      } catch { /* destroyed mid-poll */ }
    }, 500);
  }, [p.reportTime, p.reportDuration, stopPoll]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!armed) return;
    if (!track || track.source !== "youtube" || !track.youtubeId) return;
    if (ytInitRef.current || ytPlayerRef.current || typeof window === "undefined") return;
    ytInitRef.current = true;
    let cancelled = false;

    (async () => {
      let YT: any;
      try { YT = await loadYouTubeAPI(); }
      catch { ytInitRef.current = false; return; }
      if (cancelled || !ytHostRef.current || ytPlayerRef.current) return;

      ytPlayerRef.current = new YT.Player(ytHostRef.current, {
        width: "1",
        height: "1",
        playerVars: { playsinline: 1, controls: 0, disablekb: 1, rel: 0, iv_load_policy: 3, origin: window.location.origin },
        events: {
          onReady: () => {
            const engine: PlayerEngine = {
              load: (t, autoplay) => {
                try {
                  if (!t.youtubeId) return;
                  if (autoplay) ytPlayerRef.current.loadVideoById(t.youtubeId);
                  else ytPlayerRef.current.cueVideoById(t.youtubeId);
                } catch { /* ignore */ }
              },
              play: () => { try { ytPlayerRef.current?.playVideo(); } catch { /* ignore */ } },
              pause: () => { try { ytPlayerRef.current?.pauseVideo(); } catch { /* ignore */ } },
              seek: (t) => { try { ytPlayerRef.current?.seekTo(t, true); } catch { /* ignore */ } },
              setVolume: (v, muted) => {
                try {
                  ytPlayerRef.current?.setVolume(Math.round(v * 100));
                  if (muted) ytPlayerRef.current?.mute();
                  else ytPlayerRef.current?.unMute();
                } catch { /* ignore */ }
              }
            };
            p.attachEngine(engine);
            engine.setVolume(volRef.current.v, volRef.current.m);
            const wantPlay = pendingPlayRef.current;
            pendingPlayRef.current = false;
            if (track?.youtubeId) engine.load(track, wantPlay);
            if (wantPlay) engine.play();
          },
          onStateChange: (e: any) => {
            if (e.data === YT_STATE.PLAYING) { p.reportBuffering(false); p.reportPlaying(true); startPoll(); }
            else if (e.data === YT_STATE.PAUSED) { p.reportPlaying(false); stopPoll(); }
            else if (e.data === YT_STATE.ENDED) {
              stopPoll();
              p.reportPlaying(false);
              // reportEnded() → handleEnded() already advances when Autoplay is ON.
              // Calling p.next() here too skipped every other track.
              p.reportEnded();
            }
            else if (e.data === YT_STATE.BUFFERING) { p.reportBuffering(true); }
          },
          onError: () => { stopPoll(); p.reportPlaying(false); }
        }
      });
    })();

    return () => { cancelled = true; };
  }, [armed, track?.id, track?.source, track?.youtubeId]); // eslint-disable-line react-hooks/exhaustive-deps

  /* Engine teardown on unmount. */
  useEffect(() => () => {
    stopPoll();
    try { ytPlayerRef.current?.destroy(); } catch { /* ignore */ }
    ytPlayerRef.current = null;
    p.attachEngine(null);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  /* ── seek bar (pointer + keyboard) ── */

  const posFromClientX = useCallback((clientX: number) => {
    const el = seekRef.current;
    if (!el || !duration) return 0;
    const r = el.getBoundingClientRect();
    return Math.max(0, Math.min(1, (clientX - r.left) / r.width));
  }, [duration]);

  const onSeekDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!duration) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setScrub(posFromClientX(e.clientX) * duration);
  };
  const onSeekMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (scrub !== null) setScrub(posFromClientX(e.clientX) * duration);
  };
  const onSeekUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (scrub !== null) { p.seek(posFromClientX(e.clientX) * duration); setScrub(null); }
  };
  const onSeekKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!duration) return;
    if (e.key === "ArrowRight") { e.preventDefault(); p.seek(Math.min(duration, time + 5)); }
    if (e.key === "ArrowLeft") { e.preventDefault(); p.seek(Math.max(0, time - 5)); }
  };

  /* ── queue panel behavior ── */

  useEffect(() => {
    if (!queueOpen) return;
    const down = (e: MouseEvent) => {
      if (queueRef.current && !queueRef.current.contains(e.target as Node)) setQueueOpen(false);
    };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setQueueOpen(false); };
    document.addEventListener("mousedown", down);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", down); document.removeEventListener("keydown", key); };
  }, [queueOpen]);

  if (!p.ready) return null;

  const isSynthWaiting = track?.source === "synth";

  return (
    <>
      {/* No spacer: the page already reserves bottom padding, so a restored
          session must not push content down after hydration. */}

      <div
        className={`${s.pdDock}${track ? ` ${s.on}` : ""}${isAdminRoute ? ` ${s.adminRoute}` : ""}`}
        role="region"
        aria-label="Music player"
        aria-hidden={!track}
      >
        <div className={s.pdInner}>

          {/* ── left: now playing ── */}
          <div className={s.pdLeft}>
            {track ? (
              <>
                <button
  type="button"
  className={s.pdCover}
  onClick={() => setFullscreen(true)}
  aria-label="Open full-screen player"
>
  <img src={coverUrl(track.coverSeed, track.coverPalette)} alt="" />
</button>
                <div className={s.pdMeta}>
                  <Link href={`/track/${track.id}`} className={s.pdTitle} title={track.title}>{track.title}</Link>
                  <Link href={`/profile/${track.handle}`} className={s.pdArtist} title={`@${track.handle}`}>{track.artist}</Link>
                  {p.error && (
                    <div className={s.pdError}>
                      <span>{p.error}</span>
                      <button onClick={p.dismissError} aria-label="Dismiss error"><X size={11} /></button>
                    </div>
                  )}
                  {!p.error && isSynthWaiting && (
                    <div className={s.pdSynth}>Synthesized track · open the track page to play</div>
                  )}
                </div>
              </>
            ) : (
              <div className={s.pdIdle}><Music2 size={16} /> Pick a track and the stage lights up</div>
            )}
          </div>

          {/* ── center: transport + seek ── */}
          <div className={s.pdCenter}>
            <div className={s.pdTransport}>
              <button
                className={`${s.pdTBtn}${p.shuffle ? ` ${s.tOn}` : ""}`}
                onClick={p.toggleShuffle}
                disabled={!track}
                aria-pressed={p.shuffle}
                aria-label="Shuffle"
                title="Shuffle"
              >
                <Shuffle size={15} />
              </button>
              <button className={s.pdTBtn} onClick={() => { arm(true); p.prev(); }} disabled={!track} aria-label="Previous track" title="Previous">
                <SkipBack size={17} />
              </button>
              <button
                className={s.pdPlay}
                onClick={() => { arm(!playing); p.toggle(); }}
                disabled={!track}
                aria-label={playing ? "Pause" : "Play"}
                title={playing ? "Pause" : "Play"}
              >
                {buffering ? <Loader2 size={18} className={s.spin} /> : playing ? <Pause size={18} /> : <Play size={18} className={s.playNudge} />}
              </button>
              <button className={s.pdTBtn} onClick={() => { arm(true); p.next(); }} disabled={!track} aria-label="Next track" title="Next">
                <SkipForward size={17} />
              </button>
              <button
                className={`${s.pdTBtn}${p.repeat !== "off" ? ` ${s.tOn}` : ""}`}
                onClick={p.cycleRepeat}
                disabled={!track}
                aria-label={`Repeat: ${p.repeat}`}
                title={`Repeat: ${p.repeat}`}
              >
                {p.repeat === "one" ? <Repeat1 size={15} /> : <Repeat size={15} />}
              </button>
            </div>

            <div className={s.pdSeekRow}>
              <span className={s.pdTime}>{fmtTime(shown)}</span>
              <div
                ref={seekRef}
                className={s.pdSeek}
                role="slider"
                tabIndex={track ? 0 : -1}
                aria-label="Seek position"
                aria-valuemin={0}
                aria-valuemax={Math.round(duration)}
                aria-valuenow={Math.round(shown)}
                aria-valuetext={`${fmtTime(shown)} of ${fmtTime(duration)}`}
                onPointerDown={onSeekDown}
                onPointerMove={onSeekMove}
                onPointerUp={onSeekUp}
                onPointerCancel={() => setScrub(null)}
                onKeyDown={onSeekKey}
              >
                <div className={s.pdSeekTrack}><div className={s.pdSeekFill} style={{ width: `${fillPct}%` }} /></div>
                <div className={s.pdSeekThumb} style={{ left: `${fillPct}%` }} />
              </div>
              <span className={s.pdTime}>{fmtTime(duration)}</span>
            </div>
          </div>

          {/* ── right: volume + queue ── */}
          <div className={s.pdRight}>
            <button
              className={s.pdTBtn}
              onClick={p.toggleMute}
              aria-label={p.muted || p.volume === 0 ? "Unmute" : "Mute"}
              title={p.muted || p.volume === 0 ? "Unmute" : "Mute"}
            >
              {p.muted || p.volume === 0 ? <VolumeX size={16} /> : <Volume2 size={16} />}
            </button>
            <input
              className={s.pdVol}
              type="range"
              min={0}
              max={100}
              value={p.muted ? 0 : volPct}
              onChange={(e) => p.setVolume(Number(e.target.value) / 100)}
              style={{ ["--fill" as any]: `${p.muted ? 0 : volPct}%` }}
              aria-label="Volume"
            />
            <button
              className={`${s.pdQueueBtn}${queueOpen ? ` ${s.tOn}` : ""}`}
              onClick={() => setQueueOpen((o) => !o)}
              aria-expanded={queueOpen}
              aria-label="Play queue"
              title="Play queue"
            >
              <ListMusic size={17} />
              {queue.length > 0 && <em>{queue.length}</em>}
            </button>
          </div>
        </div>

{/* mobile progress hairline */}
<div className={s.pdMProg} aria-hidden style={{ display: track && duration > 0 ? 'block' : 'none' }}>
  <div style={{ width: `${fillPct}%` }} />
</div>

        {/* ── queue panel ── */}
        {queueOpen && (
          <div className={s.pdQueue} ref={queueRef} role="dialog" aria-label="Play queue">
            <div className={s.pdQueueHead}>
              <b>Play queue</b>
              <span>{queue.length} track{queue.length === 1 ? "" : "s"}</span>
              <div className={s.pdQueueActs}>
                {queue.length > 0 && (
                  <button onClick={() => { p.clearQueue(); setQueueOpen(false); }}>Clear</button>
                )}
                <button onClick={() => setQueueOpen(false)} aria-label="Close queue"><X size={14} /></button>
              </div>
            </div>
            {queue.length === 0 ? (
              <div className={s.pdQueueEmpty}>Nothing queued yet — play any track and it lands here.</div>
            ) : (
              <ul className={s.pdQueueList}>
                {queue.map((t, i) => (
                  <li key={`${t.id}-${i}`} className={i === index ? s.pdQCur : ""}>
                    <button className={s.pdQRow} onClick={() => { p.playQueue(queue, i); }} title={`Play ${t.title}`}>
                      <img src={coverUrl(t.coverSeed, t.coverPalette)} alt="" />
                      <span className={s.pdQTxt}>
                        <strong>{t.title}</strong>
                        <em>{t.artist}{i === index && playing ? " · playing" : ""}</em>
                      </span>
                      <span className={s.pdQSrc}>{t.source === "youtube" ? "YT" : t.source === "synth" ? "SYN" : "UP"}</span>
                    </button>
                    <button className={s.pdQDel} onClick={() => p.removeFromQueue(i)} aria-label={`Remove ${t.title} from queue`}>
                      <X size={13} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* hidden host for the YouTube engine */}
        <div className={s.pdYtHost} ref={ytHostRef} aria-hidden />
      </div>

      {fullscreen && (
        <FullscreenPlayer onClose={() => setFullscreen(false)} />
      )}
    </>
  );
}