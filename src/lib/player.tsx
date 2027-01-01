// src/lib/player.tsx

"use client";

/* ══════════════════════════════════════════════════════════════
   I LOVE AI MUSIC · GLOBAL PLAYER STORE
   One player, three sources, survives navigation.
   · upload         → owned <audio> element
   · youtube/synth  → dock attaches an engine, engine reports back
   ══════════════════════════════════════════════════════════════ */

import React, {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState
} from "react";
import { coverUrl } from "@/lib/covers";
import { trackPlay } from "@/lib/analytics-client";
import {
  startFinishTracking,
  stopFinishTracking,
  updateFinishProgress,
  flushOnUnload
} from "@/lib/finish-tracker";
import { getAutoplayEnabled } from "@/lib/autoplay";


export type PlayerSource = "upload" | "youtube" | "synth";
export type RepeatMode = "off" | "all" | "one";

export interface PlayerTrack {
  id: string;
  title: string;
  artist: string;
  handle: string;
  slug?: string; // <-- Added for autoplay navigation
  coverSeed: string;
  coverPalette: number;
  source: PlayerSource;
  youtubeId?: string | null;
  audioUrl?: string | null;
  duration?: number | null;
  lyrics?: string;
  instrumental?: boolean;
}

/** Implemented by the dock for non-upload sources (YouTube IFrame, browser synth). */
export interface PlayerEngine {
  load(track: PlayerTrack, autoplay: boolean): void;
  play(): void;
  pause(): void;
  seek(t: number): void;
  setVolume(v: number, muted: boolean): void;
}

interface PlayerCtx {
  ready: boolean;
  track: PlayerTrack | null;
  queue: PlayerTrack[];
  index: number;
  playing: boolean;
  buffering: boolean;
  time: number;
  duration: number;
  volume: number;
  muted: boolean;
  repeat: RepeatMode;
  shuffle: boolean;
  error: string | null;
  hasQueue: boolean;
  playTrack(t: PlayerTrack, startAt?: number): void;
  playQueue(tracks: PlayerTrack[], startIndex?: number, startAt?: number): void;
  setupQueue(tracks: PlayerTrack[], startIndex?: number): void; // Loads queue without autoplay
  syncQueue(tracks: PlayerTrack[], primaryId: string): void;    // Tops up queue mid-playback
  toggle(): void;
  next(): void;
  prev(): void;
  seek(t: number): void;
  setVolume(v: number): void;
  toggleMute(): void;
  cycleRepeat(): void;
  toggleShuffle(): void;
  queueAdd(t: PlayerTrack, where?: "next" | "last"): void;
  removeFromQueue(i: number): void;
  clearQueue(): void;
  attachEngine(e: PlayerEngine | null): void;
  reportTime(t: number): void;
  reportDuration(d: number): void;
  reportPlaying(p: boolean): void;
  reportEnded(): void;
  reportBuffering(b: boolean): void;
  dismissError(): void;
  preview: PlayerTrack | null;
  startPreview(t: PlayerTrack): void;
  stopPreview(): void;
}

const K_SESSION = "iloveai:player:session";
const K_PREFS = "iloveai:player:prefs";

const Ctx = createContext<PlayerCtx | null>(null);

export function PlayerProvider({ children }: { children: React.ReactNode }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const engineRef = useRef<PlayerEngine | null>(null);
  const intentRef = useRef<{ autoplay: boolean; context: string }>({ autoplay: false, context: "player" });
  const firedRef = useRef("");
  const loadSeqRef = useRef(0);
  const pendingSeekRef = useRef(0);
  const historyRef = useRef<number[]>([]);
  const lastSaveRef = useRef(0);

  const [ready, setReady] = useState(false);
  const [queue, setQueue] = useState<PlayerTrack[]>([]);
  const [index, setIndex] = useState(-1);
  const [loadNonce, setLoadNonce] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [buffering, setBuffering] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(0.9);
  const [muted, setMuted] = useState(false);
  const [repeat, setRepeat] = useState<RepeatMode>("off");
  const [shuffle, setShuffle] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<PlayerTrack | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const PREVIEW_VOLUME = 0.38;

  const track = index >= 0 && index < queue.length ? queue[index] : null;

  /* Live mirror so audio callbacks never see stale closures. */
  const liveRef = useRef({ queue, index, track, time, playing, repeat, shuffle, preview });
  liveRef.current = { queue, index, track, time, playing, repeat, shuffle, preview };

  /* ── persistence ── */

  const savePrefs = useCallback((p: { volume?: number; muted?: boolean; repeat?: RepeatMode; shuffle?: boolean }) => {
    try {
      const cur = JSON.parse(localStorage.getItem(K_PREFS) ?? "{}");
      localStorage.setItem(K_PREFS, JSON.stringify({ ...cur, ...p }));
    } catch { /* private mode */ }
  }, []);

  const saveSession = useCallback(() => {
    try {
      const { queue, index, time, track } = liveRef.current;
      if (!track) return;
      lastSaveRef.current = Date.now();
      localStorage.setItem(K_SESSION, JSON.stringify({ queue, index, time, savedAt: Date.now() }));
    } catch { /* quota */ }
  }, []);

  /* ── analytics: one play per track start ── */

  const firePlay = useCallback(() => {
    const { track } = liveRef.current;
    if (!track) return;
    const key = `${track.id}:${loadSeqRef.current}`;
    if (firedRef.current === key) return;
    firedRef.current = key;
    try { trackPlay(track.id, intentRef.current.context); } catch { /* never block playback */ }
    // Start finish-rate tracking with the track's known duration
    const dur = track.duration && track.duration > 0 ? track.duration : 0;
    if (dur > 0) startFinishTracking(track.id, dur);
  }, []);

  /* ── transport internals ── */

  const seekTo = useCallback((t: number) => {
    const { track } = liveRef.current;
    if (!track) return;
    const max = liveRef.current.track?.duration ? Math.max(liveRef.current.track.duration, 0) : Infinity;
    const v = Math.max(0, Math.min(t, Number.isFinite(max) ? max : t));
    setTime(v);
    if (track.source === "upload") {
      const a = audioRef.current;
      if (a) { try { a.currentTime = v; } catch { /* metadata not ready */ } }
    } else {
      engineRef.current?.seek(v);
    }
  }, []);

  const playInternal = useCallback(() => {
    const { track } = liveRef.current;
    if (!track) return;
    if (track.source === "upload") {
      const a = audioRef.current;
      if (!a) return;
      a.play().catch(() => {
        setError("Your browser blocked autoplay — press play once to continue.");
        setPlaying(false);
      });
    } else {
      engineRef.current?.play();
    }
  }, []);

  const pauseInternal = useCallback(() => {
    const { track } = liveRef.current;
    if (!track) return;
    if (track.source === "upload") audioRef.current?.pause();
    else engineRef.current?.pause();
  }, []);

  const advance = useCallback((manual: boolean) => {
    const { queue, index, repeat, shuffle } = liveRef.current;
    if (!queue.length) return;

    let ni: number;
    if (shuffle && queue.length > 1) {
      do { ni = Math.floor(Math.random() * queue.length); } while (ni === index);
    } else {
      ni = index + 1;
      if (ni >= queue.length) {
        // Autoplay ON wraps past the last track instead of stopping.
        if (repeat === "all" || (!manual && getAutoplayEnabled())) {
          ni = 0;
        } else {
          setPlaying(false);
          saveSession();
          return;
        }
      }
    }

    const nextTrack = queue[ni];
    if (nextTrack?.handle && nextTrack?.slug) {
      try {
        window.dispatchEvent(new CustomEvent("iloveai:autoplay-next", {
          detail: { handle: nextTrack.handle, slug: nextTrack.slug }
        }));
      } catch { /* navigation is best-effort */ }
    }

    historyRef.current.push(index);
    intentRef.current = { autoplay: true, context: manual ? "player" : "autoplay" };
    loadSeqRef.current += 1;
    setIndex(ni);
    setLoadNonce((n) => n + 1);
  }, [saveSession]);

  const handleEnded = useCallback(() => {
    // Track reached 100% — updateFinishProgress will fire the milestone
    // on the next timeupdate, but we can also force it here for safety
    const { track } = liveRef.current;
    if (track?.duration && track.duration > 0) {
      updateFinishProgress(track.duration, false);
    }
    stopFinishTracking();
    if (liveRef.current.repeat === "one") {
      seekTo(0);
      playInternal();
      return;
    }
    
    // 🎵 Auto-advance to next track ONLY if Autoplay is ON
    if (getAutoplayEnabled()) {
      advance(false);
    } else {
      // Autoplay is OFF: just stop playing and don't advance
      setPlaying(false);
      saveSession();
    }
  }, [advance, playInternal, seekTo, saveSession]);

  /* ── owned <audio> element for uploads ── */

  useEffect(() => {
    const a = new Audio();
    a.preload = "metadata";
    audioRef.current = a;

    const onTime = () => {
      const t = a.currentTime;
      setTime(t);
      if (Date.now() - lastSaveRef.current > 5000) saveSession();
      // Finish-rate tracking: only for real plays, never previews
      updateFinishProgress(t, false);
    };
    const onDur = () => { if (Number.isFinite(a.duration) && a.duration > 0) setDuration(a.duration); };
    const onMeta = () => {
      if (pendingSeekRef.current > 0) {
        try { a.currentTime = Math.min(pendingSeekRef.current, Math.max((a.duration || 1) - 1, 0)); } catch { /* not ready */ }
        pendingSeekRef.current = 0;
      }
    };
    const onPlaying = () => { setBuffering(false); firePlay(); };
    const onPlay = () => setPlaying(true);
    const onPause = () => { setPlaying(false); saveSession(); };
    const onWaiting = () => setBuffering(true);
    const onCanPlay = () => setBuffering(false);
    const onEnded = () => handleEnded();
    const onErr = () => {
      setError("This track could not be played right now.");
      setPlaying(false);
      setBuffering(false);
    };

    a.addEventListener("timeupdate", onTime);
    a.addEventListener("durationchange", onDur);
    a.addEventListener("loadedmetadata", onMeta);
    a.addEventListener("playing", onPlaying);
    a.addEventListener("play", onPlay);
    a.addEventListener("pause", onPause);
    a.addEventListener("waiting", onWaiting);
    a.addEventListener("canplay", onCanPlay);
    a.addEventListener("ended", onEnded);
    a.addEventListener("error", onErr);

    return () => {
      a.pause();
      stopFinishTracking();
      if (previewAudioRef.current) {
        try { previewAudioRef.current.pause(); previewAudioRef.current.removeAttribute("src"); } catch { /* ignore */ }
        previewAudioRef.current = null;
      }
      a.removeEventListener("timeupdate", onTime);
      a.removeEventListener("durationchange", onDur);
      a.removeEventListener("loadedmetadata", onMeta);
      a.removeEventListener("playing", onPlaying);
      a.removeEventListener("play", onPlay);
      a.removeEventListener("pause", onPause);
      a.removeEventListener("waiting", onWaiting);
      a.removeEventListener("canplay", onCanPlay);
      a.removeEventListener("ended", onEnded);
      a.removeEventListener("error", onErr);
      audioRef.current = null;
    };
  }, [firePlay, handleEnded, saveSession]);

  /* ── hydration: prefs only. Session is saved but never auto-loaded. ── */

  useEffect(() => {
    try {
      const prefs = JSON.parse(localStorage.getItem(K_PREFS) ?? "{}");
      if (typeof prefs.volume === "number") setVolumeState(Math.max(0, Math.min(1, prefs.volume)));
      if (typeof prefs.muted === "boolean") setMuted(prefs.muted);
      if (prefs.repeat === "off" || prefs.repeat === "all" || prefs.repeat === "one") setRepeat(prefs.repeat);
      if (typeof prefs.shuffle === "boolean") setShuffle(prefs.shuffle);
    } catch { /* fresh start */ }

    // Deliberately NOT restoring queue/index from K_SESSION.
    // Restoring a YouTube track boots the whole IFrame SDK on every page load,
    // paused and hidden. saveSession() still writes it, and the Stage's
    // "Continue listening" card still reads it, so resume remains available.
    pendingSeekRef.current = 0;
    setReady(true);
  }, []);

  /* ── apply volume/mute to whatever is sounding ── */

  useEffect(() => {
    const a = audioRef.current;
    if (a) { a.volume = volume; a.muted = muted; }
    engineRef.current?.setVolume(volume, muted);
  }, [volume, muted, ready]);

  /* ── load the current track whenever it changes ── */

  useEffect(() => {
    if (!ready || !track) return;
    setError(null);
    setTime(pendingSeekRef.current || 0);
    setDuration(track.duration ?? 0);
    firedRef.current = "";

    if (track.source === "upload") {
      const a = audioRef.current;
      if (!a) return;
      if (track.audioUrl) {
        a.src = track.audioUrl;
        a.load();
        if (intentRef.current.autoplay) playInternal();
      } else {
        setError("This upload has no playable audio yet.");
      }
    } else if (engineRef.current) {
      engineRef.current.load(track, intentRef.current.autoplay);
    }
    saveSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [track?.id, loadNonce, ready]);

  /* ── flush position on hide/unload ── */

  useEffect(() => {
    const onHide = () => { if (document.hidden) saveSession(); };
    const onUnload = () => saveSession();
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("beforeunload", onUnload);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("beforeunload", onUnload);
    };
  }, [saveSession]);

  /* ── media session: lock-screen + hardware keys ── */

  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
    try {
      if (!track) { navigator.mediaSession.metadata = null; return; }
      navigator.mediaSession.metadata = new MediaMetadata({
        title: track.title,
        artist: track.artist,
        album: "I Love AI Music",
        artwork: [{ src: coverUrl(track.coverSeed, track.coverPalette), sizes: "512x512" }]
      });
      navigator.mediaSession.setActionHandler("play", () => playInternal());
      navigator.mediaSession.setActionHandler("pause", () => pauseInternal());
      navigator.mediaSession.setActionHandler("previoustrack", () => prevAction());
      navigator.mediaSession.setActionHandler("nexttrack", () => advance(true));
      navigator.mediaSession.setActionHandler("seekto", (d) => { if (typeof d.seekTime === "number") seekTo(d.seekTime); });
    } catch { /* unsupported */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [track?.id]);

  /* ── public actions ── */

  const playQueue = useCallback((tracks: PlayerTrack[], startIndex = 0, startAt = 0) => {
    stopPreview();
    stopFinishTracking();
    const clean = (tracks ?? []).filter((t) => t && t.id);
    if (!clean.length) return;
    const i = Math.max(0, Math.min(startIndex, clean.length - 1));
    historyRef.current = [];
    pendingSeekRef.current = Math.max(0, startAt);
    intentRef.current = { autoplay: true, context: "player" };
    loadSeqRef.current += 1;
    setQueue(clean);
    setIndex(i);
    setLoadNonce((n) => n + 1);
  }, []);

  const setupQueue = useCallback((tracks: PlayerTrack[], startIndex = 0) => {
    stopPreview();
    stopFinishTracking();
    const clean = (tracks ?? []).filter((t) => t && t.id);
    if (!clean.length) return;
    const i = Math.max(0, Math.min(startIndex, clean.length - 1));
    historyRef.current = [];
    pendingSeekRef.current = 0;
    intentRef.current = { autoplay: false, context: "player" }; // Crucial: do not autoplay
    loadSeqRef.current += 1;
    setQueue(clean);
    setIndex(i);
    setLoadNonce((n) => n + 1);
  }, []);

  /**
   * Swap in an authoritative queue while a track is already sounding.
   * Deliberately does NOT bump loadNonce: the load effect keys on
   * [track?.id, loadNonce, ready], so an unchanged id means no reload
   * and no audible restart.
   */
  const syncQueue = useCallback((tracks: PlayerTrack[], primaryId: string) => {
    const clean = (tracks ?? []).filter((t) => t && t.id);
    if (!clean.length) return;
    const live = liveRef.current;
    const activeId = live.track?.id ?? primaryId;

    // Already a healthy queue containing the active track — leave it alone.
    if (live.queue.length > 1 && live.queue.some((t) => t.id === activeId)) return;

    const finalQueue = clean.some((t) => t.id === activeId) || !live.track
      ? clean
      : [live.track, ...clean];

    const i = Math.max(0, finalQueue.findIndex((t) => t.id === activeId));
    setQueue(finalQueue);
    setIndex(i);
  }, []);

  const playTrack = useCallback((t: PlayerTrack, startAt = 0) => playQueue([t], 0, startAt), [playQueue]);

  const toggle = useCallback(() => {
    if (!liveRef.current.track) return;
    if (liveRef.current.playing) pauseInternal();
    else {
      intentRef.current = { autoplay: true, context: "player" };
      playInternal();
    }
  }, [pauseInternal, playInternal]);

  const nextAction = useCallback(() => advance(true), [advance]);

  const prevAction = useCallback(() => {
    const { index } = liveRef.current;
    if (liveRef.current.time > 4) { seekTo(0); return; }
    const h = historyRef.current;
    if (h.length) {
      intentRef.current = { autoplay: true, context: "player" };
      loadSeqRef.current += 1;
      setIndex(h.pop() as number);
      setLoadNonce((n) => n + 1);
      return;
    }
    if (index > 0) {
      intentRef.current = { autoplay: true, context: "player" };
      loadSeqRef.current += 1;
      setIndex(index - 1);
      setLoadNonce((n) => n + 1);
    } else seekTo(0);
  }, [seekTo]);

  const seek = useCallback((t: number) => seekTo(t), [seekTo]);

  const setVolume = useCallback((v: number) => {
    const c = Math.max(0, Math.min(1, v));
    setVolumeState(c);
    if (c > 0 && liveRef.current) setMuted(false);
    savePrefs({ volume: c, muted: false });
  }, [savePrefs]);

  const toggleMute = useCallback(() => {
    setMuted((m) => { savePrefs({ muted: !m }); return !m; });
  }, [savePrefs]);

  const cycleRepeat = useCallback(() => {
    setRepeat((r) => {
      const nx: RepeatMode = r === "off" ? "all" : r === "all" ? "one" : "off";
      savePrefs({ repeat: nx });
      return nx;
    });
  }, [savePrefs]);

  const toggleShuffle = useCallback(() => {
    setShuffle((s) => { savePrefs({ shuffle: !s }); return !s; });
    historyRef.current = [];
  }, [savePrefs]);

  const queueAdd = useCallback((t: PlayerTrack, where: "next" | "last" = "last") => {
    if (!t?.id) return;
    setQueue((q) => {
      const nq = [...q];
      if (where === "next") nq.splice(liveRef.current.index + 1, 0, t);
      else nq.push(t);
      return nq;
    });
  }, []);

  const removeFromQueue = useCallback((i: number) => {
    setQueue((q) => {
      if (i < 0 || i >= q.length) return q;
      const nq = q.filter((_, k) => k !== i);
      const cur = liveRef.current.index;
      if (i === cur) {
        if (!nq.length) { setIndex(-1); pauseInternal(); }
        else { loadSeqRef.current += 1; setIndex(Math.min(i, nq.length - 1)); setLoadNonce((n) => n + 1); }
      } else if (i < cur) setIndex(cur - 1);
      return nq;
    });
    historyRef.current = [];
  }, [pauseInternal]);

  const clearQueue = useCallback(() => {
    pauseInternal();
    setQueue([]);
    setIndex(-1);
    setTime(0);
    setPlaying(false);
    historyRef.current = [];
    try { localStorage.removeItem(K_SESSION); } catch { /* ignore */ }
  }, [pauseInternal]);

  const attachEngine = useCallback((e: PlayerEngine | null) => {
    engineRef.current = e;
    const { track } = liveRef.current;
    if (e && track && track.source !== "upload") e.load(track, false);
  }, []);

  /* Engine reporting API (YouTube / synth drivers call these). */
  const reportTime = useCallback((t: number) => {
    setTime(t);
    if (Date.now() - lastSaveRef.current > 5000) saveSession();
    // Finish-rate tracking for non-upload sources (YouTube, synth)
    updateFinishProgress(t, !!liveRef.current.preview);
  }, [saveSession]);
  const reportDuration = useCallback((d: number) => { if (Number.isFinite(d) && d > 0) setDuration(d); }, []);
  const reportPlaying = useCallback((p: boolean) => {
    setPlaying(p);
    setBuffering(false);
    if (p) firePlay();
  }, [firePlay]);
  const reportEnded = useCallback(() => handleEnded(), [handleEnded]);
  const reportBuffering = useCallback((b: boolean) => setBuffering(b), []);
  const dismissError = useCallback(() => setError(null), []);

  /* ── preview: separate audio, never fires trackPlay ── */
  const stopPreview = useCallback(() => {
    const a = previewAudioRef.current;
    if (a) {
      try {
        a.pause();
        a.removeAttribute("src");
        a.load();
      } catch { /* ignore */ }
      previewAudioRef.current = null;
    }
    setPreview(null);
  }, []);

  const startPreview = useCallback((t: PlayerTrack) => {
    if (!t?.id || t.source !== "upload" || !t.audioUrl) return;
    // Don't preview the track that's already playing
    if (liveRef.current.track?.id === t.id && liveRef.current.playing) return;
    // Don't restart if already previewing this track
    if (liveRef.current.preview?.id === t.id) return;

    stopPreview();

    const a = new Audio();
    a.preload = "auto";
    a.volume = PREVIEW_VOLUME;
    a.src = t.audioUrl;
    a.addEventListener("ended", () => {
      try { a.currentTime = 0; void a.play(); } catch { /* ignore */ }
    });
    previewAudioRef.current = a;
    setPreview(t);
    a.play().catch(() => {
      // Autoplay blocked — silently drop, no error toast
      previewAudioRef.current = null;
      setPreview(null);
    });
  }, [stopPreview]);

  const value = useMemo<PlayerCtx>(() => ({
    ready, track, queue, index, playing, buffering, time, duration,
    volume, muted, repeat, shuffle, error, hasQueue: queue.length > 0,
    playTrack, playQueue, setupQueue, syncQueue, toggle, next: nextAction, prev: prevAction,
    seek, setVolume, toggleMute, cycleRepeat, toggleShuffle,
    queueAdd, removeFromQueue, clearQueue, attachEngine,
    reportTime, reportDuration, reportPlaying, reportEnded, reportBuffering, dismissError,
    preview, startPreview, stopPreview
  }), [
    ready, track, queue, index, playing, buffering, time, duration,
    volume, muted, repeat, shuffle, error, preview,
  playTrack, playQueue, setupQueue, syncQueue, toggle, nextAction, prevAction, seek, setVolume,
    toggleMute, cycleRepeat, toggleShuffle, queueAdd, removeFromQueue, clearQueue,
    attachEngine, reportTime, reportDuration, reportPlaying, reportEnded, reportBuffering, dismissError,
    startPreview, stopPreview
  ]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function usePlayer(): PlayerCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("usePlayer must be used inside <PlayerProvider>");
  return ctx;
}