// src/components/player/fullscreen-player.tsx

"use client";

/* ══════════════════════════════════════════════════════════════
   FULL-SCREEN PLAYER · synced lyrics
   Lines are distributed evenly across the track duration.
   Real LRC support can drop in later without changing the API.
   ══════════════════════════════════════════════════════════════ */

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  X, Play, Pause, SkipBack, SkipForward, Loader2, Disc3, Music2, Volume2, VolumeX
} from "lucide-react";
import { usePlayer } from "@/lib/player";
import { coverUrl } from "@/lib/covers";
import { formatCount } from "@/lib/utils";
import s from "./fullscreen-player.module.css";

interface LyricLine {
  text: string;
  section: string | null; // "Verse", "Chorus", "Bridge", etc.
  index: number;
}

function parseLyrics(raw: string): LyricLine[] {
  if (!raw) return [];
  const lines: LyricLine[] = [];
  let currentSection: string | null = null;
  let idx = 0;

  for (const rawLine of raw.replace(/\r/g, "").split("\n")) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    const marker = trimmed.match(/^\[(.+)\]$/);
    if (marker) {
      currentSection = marker[1];
      continue;
    }

    lines.push({ text: trimmed, section: currentSection, index: idx });
    idx += 1;
    currentSection = null; // section label only applies to the first line after it
  }
  return lines;
}

const fmtTime = (t: number) => {
  if (!Number.isFinite(t) || t <= 0) return "0:00";
  const m = Math.floor(t / 60);
  const sec = Math.floor(t % 60);
  return `${m}:${String(sec).padStart(2, "0")}`;
};

export default function FullscreenPlayer({ onClose }: { onClose: () => void }) {
  const p = usePlayer();
  const { track, time, duration, playing, buffering } = p;
  const lyricsRef = useRef<HTMLDivElement | null>(null);
  const lineRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  const [seeking, setSeeking] = useState<number | null>(null);
  const seekRef = useRef<HTMLDivElement | null>(null);

  const lines = useMemo(() => (track ? parseLyrics((track as any).lyrics ?? "") : []), [track?.id]);
  const isInstrumental = !!(track as any)?.instrumental || lines.length === 0;

  // Active line: evenly distributed across duration
  const activeIdx = useMemo(() => {
    if (lines.length === 0 || !duration || duration <= 0) return -1;
    const shown = seeking ?? time;
    const idx = Math.floor((shown / duration) * lines.length);
    return Math.max(0, Math.min(lines.length - 1, idx));
  }, [lines.length, duration, time, seeking]);

  // Auto-scroll active line into view
  useEffect(() => {
    if (activeIdx < 0) return;
    const el = lineRefs.current.get(activeIdx);
    if (el && lyricsRef.current) {
      const container = lyricsRef.current;
      const elTop = el.offsetTop - container.offsetTop;
      const target = elTop - container.clientHeight / 2 + el.clientHeight / 2;
      container.scrollTo({ top: target, behavior: "smooth" });
    }
  }, [activeIdx]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { onClose(); return; }
      if (e.key === " " && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        p.toggle();
      }
      if (e.key === "ArrowRight") { e.preventDefault(); p.seek(Math.min(duration, time + 5)); }
      if (e.key === "ArrowLeft") { e.preventDefault(); p.seek(Math.max(0, time - 5)); }
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose, p, duration, time]);

  // Seek bar interaction
  const posFromClientX = (clientX: number) => {
    const el = seekRef.current;
    if (!el || !duration) return 0;
    const r = el.getBoundingClientRect();
    return Math.max(0, Math.min(1, (clientX - r.left) / r.width));
  };
  const onSeekDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!duration) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setSeeking(posFromClientX(e.clientX) * duration);
  };
  const onSeekMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (seeking !== null) setSeeking(posFromClientX(e.clientX) * duration);
  };
  const onSeekUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (seeking !== null) {
      p.seek(posFromClientX(e.clientX) * duration);
      setSeeking(null);
    }
  };

  if (!track) return null;

  const cover = coverUrl(track.coverSeed, track.coverPalette);
  const hue = (Number(track.coverPalette || 0) * 47 + 265) % 360;
  const hue2 = (hue + 70) % 360;
  const shown = seeking ?? time;
  const fillPct = duration > 0 ? Math.max(0, Math.min(100, (shown / duration) * 100)) : 0;

  // Group lines by section for rendering
  let lastSection: string | null = null;

  return (
    <div
      className={s.fs}
      style={{
        ["--hue" as any]: String(hue),
        ["--hue2" as any]: String(hue2)
      }}
      role="dialog"
      aria-modal="true"
      aria-label={`Now playing: ${track.title}`}
    >
      {/* ── atmosphere ── */}
      <div className={s.bg} aria-hidden>
        <div className={s.bgCover} style={{ backgroundImage: `url(${cover})` }} />
        <div className={s.bgMesh} />
        <div className={s.bgGrain} />
        <div className={s.bgFade} />
      </div>

      {/* ── top bar ── */}
      <div className={s.topbar}>
        <Link href={`/track/${track.id}`} className={s.topbarTrack} onClick={onClose}>
          <img src={cover} alt="" />
          <div className={s.topbarMeta}>
            <strong>{track.title}</strong>
            <em>{track.artist}</em>
          </div>
        </Link>
        <button className={s.closeBtn} onClick={onClose} aria-label="Close full-screen player">
          <X size={20} />
        </button>
      </div>

      {/* ── lyrics column ── */}
      <div className={s.lyricsWrap} ref={lyricsRef}>
        {isInstrumental ? (
          <div className={s.instrumental}>
            <Disc3 size={44} className={s.spin} />
            <h3>Instrumental</h3>
            <p>No lyrics — let the frequencies do the talking.</p>
          </div>
        ) : (
          <div className={s.lyrics}>
            {/* Padding so first/last lines can center */}
            <div className={s.lyricsPad} />
            {lines.map((line) => {
              const showSection = line.section && line.section !== lastSection;
              lastSection = line.section;
              const isActive = line.index === activeIdx;
              const distance = Math.abs(line.index - activeIdx);
              const dim = distance > 3;

              return (
                <React.Fragment key={line.index}>
                  {showSection && (
                    <div className={s.section}>{line.section}</div>
                  )}
                  <div
                    ref={(el) => {
                      if (el) lineRefs.current.set(line.index, el);
                      else lineRefs.current.delete(line.index);
                    }}
                    className={`${s.line}${isActive ? ` ${s.active}` : ""}${dim ? ` ${s.dim}` : ""}`}
                    data-distance={distance}
                  >
                    {line.text}
                  </div>
                </React.Fragment>
              );
            })}
            <div className={s.lyricsPad} />
          </div>
        )}
      </div>

      {/* ── bottom transport ── */}
      <div className={s.transport}>
        <div className={s.seekRow}>
          <span className={s.time}>{fmtTime(shown)}</span>
          <div
            ref={seekRef}
            className={s.seek}
            role="slider"
            tabIndex={0}
            aria-label="Seek position"
            aria-valuemin={0}
            aria-valuemax={Math.round(duration)}
            aria-valuenow={Math.round(shown)}
            onPointerDown={onSeekDown}
            onPointerMove={onSeekMove}
            onPointerUp={onSeekUp}
            onPointerCancel={() => setSeeking(null)}
          >
            <div className={s.seekTrack}>
              <div className={s.seekFill} style={{ width: `${fillPct}%` }} />
            </div>
            <div className={s.seekThumb} style={{ left: `${fillPct}%` }} />
          </div>
          <span className={s.time}>{fmtTime(duration)}</span>
        </div>

        <div className={s.controls}>
          <button className={s.ctrlBtn} onClick={p.toggleMute} aria-label={p.muted ? "Unmute" : "Mute"}>
            {p.muted || p.volume === 0 ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>
          <button className={s.ctrlBtn} onClick={p.prev} aria-label="Previous track">
            <SkipBack size={20} />
          </button>
          <button
            className={s.playBtn}
            onClick={p.toggle}
            aria-label={playing ? "Pause" : "Play"}
          >
            {buffering ? (
              <Loader2 size={24} className={s.spin} />
            ) : playing ? (
              <Pause size={24} />
            ) : (
              <Play size={24} className={s.playNudge} />
            )}
          </button>
          <button className={s.ctrlBtn} onClick={p.next} aria-label="Next track">
            <SkipForward size={20} />
          </button>
          <button
            className={s.ctrlBtn}
            onClick={() => {
              if (typeof navigator !== "undefined" && navigator.share) {
                navigator.share({
                  title: `${track.title} by ${track.artist}`,
                  url: `${window.location.origin}/track/${track.id}`
                }).catch(() => {});
              }
            }}
            aria-label="Share track"
          >
            <Music2 size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}