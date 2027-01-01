// src/components/home/track-grid-card.tsx

"use client";

import Link from "next/link";
import { Play, Pause } from "lucide-react";
import { trackSlug } from "@/lib/slugs";
import { usePlayer } from "@/lib/player";
import { toPlayerTrack } from "@/components/player/track-registry";
import { PLAY_EVENT, type PlayRequestDetail } from "@/components/player/player-dock";
import { trackCoverSrc, coverFallback } from "@/lib/cover-src";
import type { HomeTrack } from "@/server/home-data";

export function TrackGridCard({
  track,
  queue,
  index = 0,
}: {
  track: HomeTrack;
  queue?: HomeTrack[];
  index?: number;
}) {
  const p = usePlayer();
  const isCurrent = p.track?.id === track.id;
  const isPlaying = isCurrent && p.playing;
  const cover = trackCoverSrc(track);
  const fb = coverFallback(track);
  const palette = Number(track.coverPalette ?? 0) || 0;

  const play = () => {
    const list = queue && queue.length ? queue : [track];
    const at = queue && queue.length ? index : 0;
    window.dispatchEvent(
      new CustomEvent<PlayRequestDetail>(PLAY_EVENT, {
        detail: {
          tracks: list.map((t) => toPlayerTrack(t, { name: t.artistName, handle: t.artistHandle })),
          index: at,
          startAt: 0,
        },
      })
    );
  };

  return (
    <article className={`tg${isPlaying ? " on" : ""}`}>
      <Link href={`/${track.artistHandle}/${trackSlug(track.title)}`} className="tg-cover-link" aria-label={track.title}>
        <div
          className="tg-cover"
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
            className="tg-fab"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              isCurrent ? p.toggle() : play();
            }}
            aria-label={isPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
          >
            {isPlaying ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}
          </button>
        </div>
      </Link>

      <div className="tg-meta">
        <Link href={`/${track.artistHandle}/${trackSlug(track.title)}`} className="tg-name" title={track.title}>
          {track.title || "Untitled"}
        </Link>
        <Link href={`/profile/${track.artistHandle || "unknown"}`} className="tg-artist">
          {track.artistName || "Unknown artist"}
        </Link>
      </div>

      <style jsx>{`
        .tg { min-width: 0; }
        .tg-cover-link { display: block; text-decoration: none; }
        .tg-cover {
          position: relative; aspect-ratio: 1; border-radius: 12px; overflow: hidden;
          box-shadow: 0 8px 22px rgba(0, 0, 0, 0.45), 0 0 0 1px rgba(255, 255, 255, 0.06);
          transition: transform 0.2s cubic-bezier(0.2, 0.8, 0.2, 1), box-shadow 0.2s;
        }
        .tg:hover .tg-cover {
          transform: translateY(-4px);
          box-shadow: 0 16px 34px rgba(0, 0, 0, 0.55), 0 0 0 1px rgba(236, 72, 153, 0.4);
        }
        .tg.on .tg-cover {
          box-shadow: 0 12px 30px rgba(236, 72, 153, 0.35), 0 0 0 1.5px rgba(236, 72, 153, 0.65);
        }
        .tg-cover img {
          position: absolute; inset: 0; width: 100%; height: 100%;
          object-fit: cover; display: block;
        }
        .tg-fab {
          position: absolute; left: 10px; bottom: 10px;
          width: 40px; height: 40px; border-radius: 50%;
          display: grid; place-items: center; cursor: pointer; color: #fff;
          border: 1.5px solid rgba(255, 255, 255, 0.28);
          background: rgba(6, 4, 13, 0.7); backdrop-filter: blur(8px);
          box-shadow: 0 6px 14px rgba(0, 0, 0, 0.5);
          opacity: 0; transform: translateY(6px);
          transition: opacity 0.18s, transform 0.18s, background 0.18s, border-color 0.18s;
        }
        .tg:hover .tg-fab, .tg.on .tg-fab, .tg-fab:focus-visible { opacity: 1; transform: translateY(0); }
        .tg-fab:hover { background: linear-gradient(135deg, #8b5cf6, #ec4899); border-color: transparent; }
        .tg-fab:focus-visible { outline: 2px solid #22d3ee; outline-offset: 2px; }

        .tg-meta { margin-top: 12px; display: flex; flex-direction: column; gap: 3px; min-width: 0; }
        .tg-name {
          font-size: 13.5px; font-weight: 750; color: #f3eeff; text-decoration: none;
          white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
        }
        .tg-name:hover { color: #f0abfc; }
        .tg-artist {
          font-size: 11.5px; font-weight: 600; color: #a99ec9; text-decoration: none;
          white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
        }
        .tg-artist:hover { color: #22d3ee; }

        @media (max-width: 768px) {
          .tg-fab { opacity: 1; transform: none; width: 36px; height: 36px; }
        }
        @media (prefers-reduced-motion: reduce) {
          .tg-cover, .tg-fab { transition: none; }
        }
      `}</style>
    </article>
  );
}