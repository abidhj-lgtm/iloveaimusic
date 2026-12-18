"use client";

/* ══════════════════════════════════════════════════════════════
   THE STAGE — one track owns the viewport, the page takes its color.
   ══════════════════════════════════════════════════════════════ */

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Play, Pause, Copy, Check, Wand2, X } from "lucide-react";
import { usePlayer, type PlayerTrack } from "@/lib/player";
import { PLAY_EVENT, type PlayRequestDetail } from "@/components/player/player-dock";
import { coverUrl, avatarUrl } from "@/lib/covers";
import { trackCoverSrc } from "@/lib/cover-src";
import s from "./stage.module.css";
import { formatCount } from "@/lib/utils";

const formatDuration = (seconds: number | null) => {
  if (!seconds) return "0:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
};

export interface StageTrack {
  id: string;
  title: string;
  artist: string;
  handle: string;
  avatarPalette: number;
  coverSeed: string;
  coverPalette: number;
  coverPath?: string | null;
  source: "upload" | "youtube" | "synth";
  youtubeId: string | null;
  duration: number | null;
  instrumental: boolean;
  plays: number;
  likes: number;
  prompt: string;
  tags: string[];
}

const SESSION_KEY = "iloveai:player:session";

export default function Stage({ track }: { track: StageTrack }) {
  const p = usePlayer();
  const cover = trackCoverSrc(track);
  const isCurrent = p.track?.id === track.id;
  const isPlaying = isCurrent && p.playing;

  const [dateLabel, setDateLabel] = useState("");
  const [copied, setCopied] = useState(false);
  const [resume, setResume] = useState<{ queue: PlayerTrack[]; index: number; time: number } | null>(null);
  const [sameResumeAt, setSameResumeAt] = useState(0);

  /* Room color comes from the track itself. */
  const hue = (Number(track.coverPalette || 0) * 47 + 265) % 360;
  const hue2 = (hue + 70) % 360;
  const vars = { ["--hue" as any]: String(hue), ["--hue2" as any]: String(hue2) };

  /* Deterministic waveform shape per track. */
  const bars = useMemo(() => {
    let seed = 0;
    for (const c of track.id) seed = (seed * 31 + c.charCodeAt(0)) >>> 0;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return (seed >>> 8) / 16777216; };
    return Array.from({ length: 48 }, () => 0.18 + 0.82 * rnd());
  }, [track.id]);

  useEffect(() => {
    setDateLabel(new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" }));
  }, []);

  /* Returning visitors: offer to continue exactly where they stopped. */
  useEffect(() => {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (!raw) return;
      const sess = JSON.parse(raw);
      const q = sess?.queue;
      const i = sess?.index;
      if (!Array.isArray(q) || !q.length || !Number.isInteger(i) || i < 0 || i >= q.length) return;
      const t = typeof sess.time === "number" ? sess.time : 0;
      if (q[i].id === track.id) { if (t > 15) setSameResumeAt(t); return; }
      if (t < 15) return;
      setResume({ queue: q, index: i, time: t });
    } catch { /* no usable session */ }
  }, [track.id]);

  const toPlayerTrack = (): PlayerTrack => ({
    id: track.id, title: track.title, artist: track.artist, handle: track.handle,
    coverSeed: track.coverSeed, coverPalette: track.coverPalette,
    source: track.source, youtubeId: track.youtubeId, audioUrl: null, duration: track.duration
  });

  const dispatch = (detail: PlayRequestDetail) => {
    window.dispatchEvent(new CustomEvent<PlayRequestDetail>(PLAY_EVENT, { detail }));
  };

  const onPlay = () => {
    if (isCurrent) { p.toggle(); return; }
    dispatch({ tracks: [toPlayerTrack()], index: 0, startAt: sameResumeAt });
  };

  const onResume = () => {
    if (!resume) return;
    dispatch({ tracks: resume.queue, index: resume.index, startAt: resume.time });
  };

  const copyPrompt = async () => {
    const text = track.prompt;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy"); setCopied(true); } catch { /* clipboard unavailable */ }
      ta.remove();
    }
    window.setTimeout(() => setCopied(false), 2000);
  };

  const scrollOn = () => {
    window.scrollBy({ top: window.innerHeight - 120, behavior: "smooth" });
  };

  return (
    <section id="stage" className={s.stage} style={vars} aria-label="Today's featured track">
      {/* ── atmosphere ── */}
      <div className={s.backdrop} aria-hidden>
        <div className={s.backdropImg} style={{ backgroundImage: `url(${cover})` }} />
        <div className={s.backdropMesh} />
        <div className={s.backdropGrain} />
        <div className={s.backdropFade} />
      </div>

      <div className={s.inner}>
        {/* ── left: the story ── */}
        <div className={s.copy}>
          <p className={s.eyebrow}>
            <i className={s.dot} />
            Today&apos;s drop{dateLabel ? ` · ${dateLabel}` : ""}
          </p>

          <h2 className={s.title}>{track.title}</h2>

          <div className={s.artistRow}>
            <Link href={`/profile/${track.handle}`} className={s.artist}>
              <img src={avatarUrl(track.artist, track.avatarPalette)} alt="" />
              <span>{track.artist}</span>
              <em>@{track.handle}</em>
            </Link>
          </div>

          {track.prompt && (
            <div className={s.recipe}>
              <div className={s.recipeHead}>
                <span className={s.recipeTitle}><Wand2 size={13} /> The recipe</span>
                <span className={s.recipeActs}>
                  <button type="button" onClick={copyPrompt} aria-label="Copy the prompt">
                    {copied ? <Check size={12} /> : <Copy size={12} />} {copied ? "Copied" : "Copy"}
                  </button>
                  <Link href={`/create?prompt=${encodeURIComponent(track.prompt.slice(0, 400))}`}>
                    Remix this →
                  </Link>
                </span>
              </div>
              <p className={s.recipeText} title={track.prompt}>{track.prompt}</p>
            </div>
          )}

          <div className={s.metaRow}>
            <button
              type="button"
              className={`${s.playBig}${isPlaying ? ` ${s.playing}` : ""}`}
              onClick={onPlay}
              aria-label={isPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
            >
              {isPlaying ? <Pause size={26} /> : <Play size={26} className={s.nudge} />}
            </button>
            <div className={s.metaStats}>
              {track.duration != null && <span><b>{formatDuration(track.duration)}</b> runtime</span>}
              <span><b>{formatCount(track.plays)}</b> plays</span>
              <span><b>{formatCount(track.likes)}</b> loves</span>
              {sameResumeAt > 0 && !isCurrent && <span className={s.resumeHint}>resumes at {formatDuration(sameResumeAt)}</span>}
            </div>
          </div>

          {track.tags.length > 0 && (
            <div className={s.chips}>
              {track.tags.map((t) => (
                <Link key={t} className={s.chip} href={`/discover?tag=${encodeURIComponent(t)}`}>{t}</Link>
              ))}
            </div>
          )}

          {resume && (
            <div className={s.resume}>
              <img src={coverUrl(resume.queue[resume.index].coverSeed, resume.queue[resume.index].coverPalette)} alt="" />
              <div className={s.resumeTxt}>
                <em>Continue listening</em>
                <strong>{resume.queue[resume.index].title}</strong>
              </div>
              <span className={s.resumePos}>{formatDuration(resume.time)}</span>
              <button type="button" className={s.resumePlay} onClick={onResume}>
                <Play size={13} /> Play
              </button>
              <button type="button" className={s.resumeX} onClick={() => setResume(null)} aria-label="Dismiss">
                <X size={13} />
              </button>
            </div>
          )}
        </div>

        {/* ── right: the visual ── */}
        <div className={s.visual}>
          <div className={s.coverWrap}>
            <img className={s.cover} src={cover} alt={`${track.title} cover art`} />
          </div>
          <div className={`${s.wave}${isPlaying ? ` ${s.waveOn}` : ""}`} aria-hidden>
            {bars.map((h, i) => (
              <span key={i} style={{ height: `${Math.round(h * 100)}%`, animationDelay: `${(i % 12) * 60}ms` }} />
            ))}
          </div>
        </div>
      </div>

      <button type="button" className={s.cue} onClick={scrollOn} aria-label="Scroll to the feed">
        <span className={s.cueLine} />
        Scroll
      </button>
    </section>
  );
}