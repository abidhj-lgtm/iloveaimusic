"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Play, Pause, ChevronLeft, ChevronRight } from "lucide-react";
import { usePlayer } from "@/lib/player";
import { toPlayerTrack } from "@/components/player/track-registry";
import { PLAY_EVENT, type PlayRequestDetail } from "@/components/player/player-dock";
import { trackCoverSrc, coverFallback } from "@/lib/cover-src";
import { formatDuration } from "@/lib/utils";
import type { HomeTrack } from "@/server/home-data";

/** Desktop: 3 columns × 5 rows = 15 tracks per page. */
const DESKTOP_PAGE_SIZE = 15;

export function QuickPicks({ tracks }: { tracks: HomeTrack[] }) {
  const p = usePlayer();
  const scroller = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(0);
  const [isMobile, setIsMobile] = useState(false);

  // Split tracks into pages of 15 (desktop only — mobile renders all at once)
  const pages = useCallback(() => {
    const out: HomeTrack[][] = [];
    for (let i = 0; i < tracks.length; i += DESKTOP_PAGE_SIZE) {
      out.push(tracks.slice(i, i + DESKTOP_PAGE_SIZE));
    }
    return out;
  }, [tracks])();

  const totalPages = pages.length;
  const canPageLeft = page > 0 && !isMobile;
  const canPageRight = page < totalPages - 1 && !isMobile;

  // Track viewport width for mobile/desktop switch
  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth <= 768);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  // Reset to first page when tracks change
  useEffect(() => { setPage(0); }, [tracks.length]);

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

  const goPage = (dir: 1 | -1) => {
    const next = page + dir;
    if (next < 0 || next >= totalPages) return;
    setPage(next);
    scroller.current?.scrollTo({ left: 0, behavior: "smooth" });
  };

  const visibleTracks = isMobile ? tracks : pages[page] ?? [];

  return (
    <section className="qp" aria-label="Quick Picks">
      <div className="qp-head">
        <h2 className="qp-title">⚡ Quick Picks</h2>
        <span className="qp-count">
          {tracks.length} track{tracks.length === 1 ? "" : "s"}
          {!isMobile && totalPages > 1 && ` · page ${page + 1} of ${totalPages}`}
        </span>
        {!isMobile && totalPages > 1 && (
          <div className="qp-nav">
            <button
              type="button"
              className="qp-arrow"
              onClick={() => goPage(-1)}
              disabled={!canPageLeft}
              aria-label="Previous page"
            >
              <ChevronLeft size={17} />
            </button>
            <button
              type="button"
              className="qp-arrow"
              onClick={() => goPage(1)}
              disabled={!canPageRight}
              aria-label="Show more tracks"
            >
              <ChevronRight size={17} />
            </button>
          </div>
        )}
      </div>

      <div className="qp-grid" ref={scroller}>
        {visibleTracks.map((track, i) => {
          const globalIndex = isMobile ? i : page * DESKTOP_PAGE_SIZE + i;
          const isCurrent = p.track?.id === track.id;
          const isPlaying = isCurrent && p.playing;
          const cover = trackCoverSrc(track);
          const fb = coverFallback(track);
          const palette = Number(track.coverPalette ?? 0) || 0;
          const dur = Number(track.duration ?? 0);

          return (
            <article key={track.id} className={`qp-item${isPlaying ? " on" : ""}`}>
              <div
                className="qp-cover"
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
                  className="qp-play"
                  onClick={() => (isCurrent ? p.toggle() : play(globalIndex))}
                  aria-label={isPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
                >
                  {isPlaying ? <Pause size={15} fill="currentColor" /> : <Play size={15} fill="currentColor" />}
                </button>
              </div>

              <Link href={`/track/${track.id}`} className="qp-text">
                <span className="qp-name">{track.title || "Untitled"}</span>
                <span className="qp-artist">{track.artistName || "Unknown artist"}</span>
              </Link>

              <span className="qp-dur">{dur > 0 ? formatDuration(dur) : "--:--"}</span>
            </article>
          );
        })}
      </div>

      {!isMobile && totalPages > 1 && page < totalPages - 1 && (
        <div className="qp-more">
          <button
            type="button"
            className="qp-more-btn"
            onClick={() => goPage(1)}
          >
            Show more tracks <ChevronRight size={14} />
          </button>
        </div>
      )}

      <style jsx>{`
        .qp { min-width: 0; }

        .qp-head {
          display: flex; align-items: center; gap: 12px; margin-bottom: 16px;
        }
        .qp-title {
          margin: 0; font-size: 20px; font-weight: 800;
          letter-spacing: -.02em; color: #f3eeff;
        }
        .qp-count {
          font-size: 10.5px; font-weight: 800; letter-spacing: .1em;
          text-transform: uppercase; color: #7a6f9c;
        }
        .qp-nav { margin-left: auto; display: flex; gap: 6px; }
        .qp-arrow {
          width: 34px; height: 34px; border-radius: 99px; display: grid; place-items: center;
          cursor: pointer; color: #f3eeff;
          border: 1px solid rgba(255,255,255,.12); background: rgba(255,255,255,.05);
          transition: background .15s, border-color .15s, transform .12s, opacity .15s;
        }
        .qp-arrow:hover:not(:disabled) {
          background: linear-gradient(135deg, #8b5cf6, #ec4899); border-color: transparent;
        }
        .qp-arrow:active:not(:disabled) { transform: scale(.92); }
        .qp-arrow:disabled { opacity: .3; cursor: default; }
        .qp-arrow:focus-visible { outline: 2px solid #22d3ee; outline-offset: 2px; }

        /* ── Desktop: 3 columns × 5 rows ── */
        .qp-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          grid-template-rows: repeat(5, auto);
          gap: 14px;
        }

        .qp-item {
          display: flex; align-items: center; gap: 12px; min-width: 0;
          padding: 9px 11px; border-radius: 13px;
          border: 1px solid transparent; background: transparent;
          transition: background .15s, border-color .15s;
        }
        .qp-item:hover { background: rgba(255,255,255,.045); border-color: rgba(255,255,255,.08); }
        .qp-item.on { background: rgba(236,72,153,.09); border-color: rgba(236,72,153,.35); }

        .qp-cover {
          position: relative; width: 48px; height: 48px; flex-shrink: 0;
          border-radius: 10px; overflow: hidden;
          box-shadow: 0 4px 12px rgba(0,0,0,.4);
        }
        .qp-cover img {
          position: absolute; inset: 0; width: 100%; height: 100%;
          object-fit: cover; display: block;
        }
        .qp-play {
          position: absolute; inset: 0; display: grid; place-items: center;
          cursor: pointer; color: #fff; border: none;
          background: rgba(6,4,13,.55); backdrop-filter: blur(3px);
          opacity: 0; transition: opacity .15s, background .15s;
        }
        .qp-item:hover .qp-play, .qp-item.on .qp-play, .qp-play:focus-visible { opacity: 1; }
        .qp-play:hover { background: linear-gradient(135deg, rgba(139,92,246,.9), rgba(236,72,153,.9)); }
        .qp-play:focus-visible { outline: 2px solid #22d3ee; outline-offset: -2px; }

        .qp-text {
          flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px;
          text-decoration: none;
        }
        .qp-name {
          font-size: 13.5px; font-weight: 750; color: #f3eeff;
          white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
        }
        .qp-text:hover .qp-name { color: #f0abfc; }
        .qp-artist {
          font-size: 11.5px; font-weight: 600; color: #7a6f9c;
          white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
        }
        .qp-dur {
          flex-shrink: 0; font-size: 11px; font-weight: 800; color: #7a6f9c;
          font-variant-numeric: tabular-nums;
        }

        .qp-more {
          margin-top: 18px; display: flex; justify-content: center;
        }
        .qp-more-btn {
          display: inline-flex; align-items: center; gap: 6px;
          padding: 10px 20px; border-radius: 99px;
          font-size: 13px; font-weight: 750; color: #f3eeff;
          background: rgba(255,255,255,.06); border: 1px solid rgba(255,255,255,.14);
          cursor: pointer; transition: background .15s, border-color .15s, transform .12s;
        }
        .qp-more-btn:hover {
          background: linear-gradient(135deg, #8b5cf6, #ec4899);
          border-color: transparent;
        }
        .qp-more-btn:active { transform: scale(.96); }

        /* ── Mobile: single column, vertical page scroll ── */
        @media (max-width: 768px) {
          .qp-title { font-size: 17px; }
          .qp-grid {
            grid-template-columns: 1fr;
            grid-template-rows: none;
            gap: 4px;
          }
          .qp-item { padding: 8px 8px; }
          .qp-play { opacity: 1; background: rgba(6,4,13,.4); }
          .qp-cover { width: 44px; height: 44px; }
        }

        @media (prefers-reduced-motion: reduce) {
          .qp-item, .qp-play, .qp-arrow, .qp-more-btn { transition: none; }
        }
      `}</style>
    </section>
  );
}