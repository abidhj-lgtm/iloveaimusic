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

export function QuickPicks({ tracks }: { tracks: HomeTrack[] }) {
  const p = usePlayer();
  const scroller = useRef<HTMLDivElement>(null);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);

  const sync = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setAtStart(el.scrollLeft <= 4);
    setAtEnd(max <= 4 || el.scrollLeft >= max - 4);
  }, []);

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    sync();
    el.addEventListener("scroll", sync, { passive: true });
    window.addEventListener("resize", sync);
    return () => {
      el.removeEventListener("scroll", sync);
      window.removeEventListener("resize", sync);
    };
  }, [sync, tracks.length]);

  if (!tracks?.length) return null;

  const payload = tracks.map((t) =>
    toPlayerTrack(t, { name: t.artistName, handle: t.artistHandle })
  );

  const page = (dir: 1 | -1) => {
    const el = scroller.current;
    if (!el) return;
    el.scrollBy({ left: dir * el.clientWidth, behavior: "smooth" });
  };

  const play = (i: number) =>
    window.dispatchEvent(
      new CustomEvent<PlayRequestDetail>(PLAY_EVENT, {
        detail: { tracks: payload, index: i, startAt: 0 },
      })
    );

  return (
    <section className="qp" aria-label="Quick Picks">
      <div className="qp-head">
        <h2 className="qp-title">⚡ Quick Picks</h2>
        <span className="qp-count">{tracks.length} tracks</span>
        <div className="qp-nav">
          <button
            type="button"
            className="qp-arrow"
            onClick={() => page(-1)}
            disabled={atStart}
            aria-label="Scroll left"
          >
            <ChevronLeft size={17} />
          </button>
          <button
            type="button"
            className="qp-arrow"
            onClick={() => page(1)}
            disabled={atEnd}
            aria-label="Scroll right"
          >
            <ChevronRight size={17} />
          </button>
        </div>
      </div>

      <div className={`qp-viewport${atEnd ? "" : " more"}`}>
        <div className="qp-scroller" ref={scroller}>
          {tracks.map((track, i) => {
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
                    onClick={() => (isCurrent ? p.toggle() : play(i))}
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
      </div>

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
          width: 32px; height: 32px; border-radius: 99px; display: grid; place-items: center;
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

        .qp-viewport { position: relative; }
        .qp-viewport.more::after {
          content: ""; position: absolute; top: 0; right: 0; bottom: 10px; width: 56px;
          pointer-events: none;
          background: linear-gradient(90deg, transparent, #06040d 85%);
        }

        /* ── desktop: exactly 3 columns, scroll right for more ── */
        .qp-scroller {
          display: grid;
          grid-auto-flow: column;
          grid-auto-columns: calc((100% - 28px) / 3);
          gap: 14px;
          overflow-x: auto;
          overflow-y: hidden;
          scroll-snap-type: x mandatory;
          scroll-behavior: smooth;
          padding-bottom: 10px;
          scrollbar-width: thin;
          scrollbar-color: #7c3aed #150f28;
        }
        .qp-scroller::-webkit-scrollbar { height: 8px; }
        .qp-scroller::-webkit-scrollbar-track { background: #150f28; border-radius: 99px; }
        .qp-scroller::-webkit-scrollbar-thumb {
          background: linear-gradient(90deg, #7c3aed, #ec4899);
          border-radius: 99px; border: 2px solid #150f28;
        }
        .qp-scroller::-webkit-scrollbar-thumb:hover {
          background: linear-gradient(90deg, #8b5cf6, #f472b6);
        }

        .qp-item {
          scroll-snap-align: start;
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

        /* ── tablet: 2 columns ── */
        @media (max-width: 1000px) and (min-width: 769px) {
          .qp-scroller { grid-auto-columns: calc((100% - 14px) / 2); }
        }

        /* ── mobile: single column, page scrolls up/down ── */
        @media (max-width: 768px) {
          .qp-nav { display: none; }
          .qp-viewport.more::after { display: none; }
          .qp-title { font-size: 17px; }
          .qp-scroller {
            grid-auto-flow: row;
            grid-template-columns: 1fr;
            grid-auto-columns: auto;
            gap: 4px;
            overflow: visible;
            scroll-snap-type: none;
            padding-bottom: 0;
          }
          .qp-item { scroll-snap-align: none; padding: 8px 8px; }
          .qp-play { opacity: 1; background: rgba(6,4,13,.4); }
          .qp-cover { width: 44px; height: 44px; }
        }

        @media (prefers-reduced-motion: reduce) {
          .qp-scroller { scroll-behavior: auto; }
          .qp-item, .qp-play, .qp-arrow { transition: none; }
        }
      `}</style>
    </section>
  );
}