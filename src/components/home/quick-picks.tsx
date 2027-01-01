// src/components/home/quick-picks.tsx

"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Play, Pause, Heart, ChevronLeft, ChevronRight } from "lucide-react";
import { trackSlug } from "@/lib/slugs";
import { usePlayer } from "@/lib/player";
import { useStore } from "@/lib/store";
import { toPlayerTrack } from "@/components/player/track-registry";
import { PLAY_EVENT, type PlayRequestDetail } from "@/components/player/player-dock";
import { trackCoverSrc, coverFallback } from "@/lib/cover-src";
import { formatCount } from "@/lib/utils";
import type { HomeTrack } from "@/server/home-data";

const ROWS = 4;          // visible rows per column (matches the screenshot)
const COLS = 3;          // visible columns before horizontal scroll
const GAP = 18;

export function QuickPicks({ tracks }: { tracks: HomeTrack[] }) {
  const p = usePlayer();
  const { toggleLike, isLiked } = useStore();
  const scroller = useRef<HTMLDivElement>(null);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  const sync = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setAtStart(el.scrollLeft <= 4);
    setAtEnd(max <= 4 || el.scrollLeft >= max - 4);
  }, []);

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth <= 768);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    sync();
    el.addEventListener("scroll", sync, { passive: true });
    return () => el.removeEventListener("scroll", sync);
  }, [sync, tracks.length]);

  if (!tracks?.length) return null;

  const payload = tracks.map((t) =>
    toPlayerTrack(t, { name: t.artistName, handle: t.artistHandle })
  );

  const play = (i: number) =>
    window.dispatchEvent(
      new CustomEvent<PlayRequestDetail>(PLAY_EVENT, {
        detail: { tracks: payload, index: i, startAt: 0 },
      })
    );

  const playAll = () => play(0);

  const page = (dir: 1 | -1) => {
    const el = scroller.current;
    if (!el) return;
    el.scrollBy({ left: dir * el.clientWidth, behavior: "smooth" });
  };

  return (
    <section className="qp" aria-label="Quick Picks">
      <div className="qp-head">
        <h2 className="qp-title">⚡ Quick Picks</h2>
        <div className="qp-tools">
          <button type="button" className="qp-playall" onClick={playAll}>
            Play all
          </button>
          <button
            type="button"
            className="qp-arrow"
            onClick={() => page(-1)}
            disabled={atStart}
            aria-label="Previous"
          >
            <ChevronLeft size={18} />
          </button>
          <button
            type="button"
            className="qp-arrow"
            onClick={() => page(1)}
            disabled={atEnd}
            aria-label="Next"
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </div>

      <div className="qp-grid" ref={scroller}>
        {tracks.map((track, i) => {
          const isCurrent = p.track?.id === track.id;
          const isPlaying = isCurrent && p.playing;
          const liked = isLiked(track.id);
          const cover = trackCoverSrc(track);
          const fb = coverFallback(track);
          const palette = Number(track.coverPalette ?? 0) || 0;

          const playsNum = Number(track.plays ?? (track as any).play_count ?? 0) || 0;
          const third =
            String((track as any).stylePrompt ?? (track as any).prompt ?? "").trim() ||
            (track.source === "youtube" ? "YouTube" : track.source === "synth" ? "Synth" : "Upload");

          return (
            <article key={track.id} className={`qp-item${isPlaying ? " on" : ""}`}>
              <Link href={`/${track.artistHandle}/${trackSlug(track.title)}`} className="qp-thumb" aria-label={track.title}>
                <div
                  className="qp-thumb-inner"
                  style={{
                    background: `linear-gradient(135deg, hsl(${palette * 36},70%,20%), hsl(${palette * 36 + 40},70%,40%))`,
                  }}
                >
                  <img
                    src={cover}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    onError={(e) => {
                      const el = e.currentTarget;
                      if (fb && el.src !== fb) el.src = fb;
                      else el.style.display = "none";
                    }}
                  />
                  <button
                    type="button"
                    className="qp-fab"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      isCurrent ? p.toggle() : play(i);
                    }}
                    aria-label={isPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
                  >
                    {isPlaying ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />}
                  </button>
                </div>
              </Link>

              <div className="qp-body">
                <Link href={`/${track.artistHandle}/${trackSlug(track.title)}`} className="qp-name" title={track.title}>
                  {track.title || "Untitled"}
                </Link>
                <div className="qp-meta">
                  <span className="qp-artist">{track.artistName || "Unknown artist"}</span>
                  <span className="qp-dot" aria-hidden>·</span>
                  <span className="qp-plays">{formatCount(playsNum)} plays</span>
                  <span className="qp-dot" aria-hidden>·</span>
                  <span className="qp-source">{third}</span>
                </div>
              </div>

              <button
                type="button"
                className={`qp-like${liked ? " on" : ""}`}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  toggleLike(track.id);
                }}
                aria-label={liked ? "Unlike" : "Like"}
                aria-pressed={liked}
              >
                <Heart size={16} fill={liked ? "currentColor" : "none"} />
              </button>
            </article>
          );
        })}
      </div>

      <style jsx>{`
        .qp { min-width: 0; }

        .qp-head {
          display: flex; align-items: center; gap: 16px; margin-bottom: 18px;
        }
        .qp-title {
          margin: 0; font-size: 22px; font-weight: 850;
          letter-spacing: -.025em; color: #f3eeff;
        }
        .qp-tools { margin-left: auto; display: flex; align-items: center; gap: 10px; }

        .qp-playall {
          font-family: inherit; font-size: 13px; font-weight: 750; color: #f3eeff;
          padding: 9px 18px; border-radius: 99px; cursor: pointer;
          border: 1px solid rgba(255,255,255,.16); background: rgba(255,255,255,.06);
          transition: background .15s, border-color .15s, transform .12s;
        }
        .qp-playall:hover { background: rgba(255,255,255,.12); border-color: rgba(255,255,255,.28); }
        .qp-playall:active { transform: scale(.96); }

        .qp-arrow {
          width: 36px; height: 36px; border-radius: 50%; display: grid; place-items: center;
          cursor: pointer; color: #f3eeff;
          border: 1px solid rgba(255,255,255,.16); background: rgba(255,255,255,.06);
          transition: background .15s, border-color .15s, opacity .15s;
        }
        .qp-arrow:hover:not(:disabled) { background: rgba(255,255,255,.12); border-color: rgba(255,255,255,.28); }
        .qp-arrow:disabled { opacity: .3; cursor: default; }
        .qp-arrow:focus-visible { outline: 2px solid #22d3ee; outline-offset: 2px; }

        /* ── column-flow grid: 3 visible columns × 4 rows, scroll right for more ── */
        .qp-grid {
          display: grid;
          grid-auto-flow: column;
          grid-template-rows: repeat(${ROWS}, minmax(0, auto));
          grid-auto-columns: calc((100% - ${(COLS - 1) * GAP}px) / ${COLS});
          gap: ${GAP}px;
          overflow-x: auto;
          overflow-y: hidden;
          scroll-behavior: smooth;
          padding-bottom: 12px;
          scrollbar-width: thin;
          scrollbar-color: #7c3aed #150f28;
        }
        .qp-grid::-webkit-scrollbar { height: 8px; }
        .qp-grid::-webkit-scrollbar-track { background: #150f28; border-radius: 99px; }
        .qp-grid::-webkit-scrollbar-thumb {
          background: linear-gradient(90deg, #7c3aed, #ec4899);
          border-radius: 99px; border: 2px solid #150f28;
        }
        .qp-grid::-webkit-scrollbar-thumb:hover { background: linear-gradient(90deg, #8b5cf6, #f472b6); }

        .qp-item {
          position: relative;
          display: flex; align-items: center; gap: 14px;
          min-width: 0; padding: 6px 8px; border-radius: 12px;
          transition: background .15s;
        }
        .qp-item:hover { background: rgba(255,255,255,.05); }
        .qp-item.on { background: rgba(236,72,153,.10); }

        .qp-thumb { flex-shrink: 0; text-decoration: none; }
        .qp-thumb-inner {
          position: relative; width: 56px; height: 56px;
          border-radius: 8px; overflow: hidden;
          box-shadow: 0 4px 12px rgba(0,0,0,.45);
        }
        .qp-thumb-inner img {
          position: absolute; inset: 0; width: 100%; height: 100%;
          object-fit: cover; display: block;
        }
        .qp-fab {
          position: absolute; inset: 0; margin: auto;
          width: 30px; height: 30px; border-radius: 50%;
          display: grid; place-items: center; cursor: pointer; color: #fff; border: none;
          background: rgba(6,4,13,.6); backdrop-filter: blur(4px);
          opacity: 0; transform: scale(.85);
          transition: opacity .15s, transform .15s, background .15s;
        }
        .qp-item:hover .qp-fab, .qp-item.on .qp-fab, .qp-fab:focus-visible { opacity: 1; transform: scale(1); }
        .qp-fab:hover { background: linear-gradient(135deg, #8b5cf6, #ec4899); }
        .qp-fab:focus-visible { outline: 2px solid #22d3ee; outline-offset: 2px; }

        .qp-body { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px; }
        .qp-name {
          display: block;
          font-family: var(--font-display, "Unbounded", "Inter", system-ui, sans-serif);
          font-size: 14px; font-weight: 750; letter-spacing: -.01em; line-height: 1.3;
          color: #f3eeff; text-decoration: none;
          white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
        }
        .qp-name:hover { color: #f0abfc; }
        .qp-meta {
          display: flex; align-items: center; gap: 6px;
          font-family: var(--font-body, "Inter", system-ui, sans-serif);
          font-size: 11.5px; font-weight: 500; line-height: 1.3; color: #7a6f9c;
          white-space: nowrap; overflow: hidden;
        }
        .qp-artist { color: #a99ec9; font-weight: 600; flex-shrink: 0; }
        .qp-plays { color: #7a6f9c; flex-shrink: 0; font-variant-numeric: tabular-nums; }
        .qp-source { color: #7a6f9c; overflow: hidden; text-overflow: ellipsis; }
        .qp-dot { color: #5b5178; flex-shrink: 0; }

        .qp-like {
          position: absolute; right: 8px; top: 50%; transform: translateY(-50%);
          width: 30px; height: 30px; border-radius: 50%; display: grid; place-items: center;
          cursor: pointer; color: #7a6f9c; border: none; background: transparent;
          opacity: 0; transition: opacity .15s, color .15s, background .15s;
        }
        .qp-item:hover .qp-like, .qp-like.on { opacity: 1; }
        .qp-like:hover { color: #ff2d6f; background: rgba(255,45,111,.12); }
        .qp-like.on { color: #ff2d6f; opacity: 1; }
        .qp-like:focus-visible { outline: 2px solid #22d3ee; outline-offset: 2px; }

        /* ── mobile: single column, vertical page scroll ── */
        @media (max-width: 768px) {
          .qp-title { font-size: 18px; }
          .qp-tools { gap: 8px; }
          .qp-playall { padding: 8px 14px; font-size: 12px; }
          .qp-arrow { display: none; }
          .qp-grid {
            grid-auto-flow: row;
            grid-template-rows: none;
            grid-auto-columns: auto;
            grid-template-columns: 1fr;
            gap: 4px;
            overflow: visible;
            padding-bottom: 0;
          }
          .qp-fab { opacity: 1; transform: scale(1); }
          .qp-like { opacity: 1; }
        }

        @media (prefers-reduced-motion: reduce) {
          .qp-grid { scroll-behavior: auto; }
          .qp-item, .qp-fab, .qp-like, .qp-arrow, .qp-playall { transition: none; }
        }
      `}</style>
    </section>
  );
}