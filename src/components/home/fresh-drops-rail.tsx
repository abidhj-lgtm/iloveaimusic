// src/components/home/fresh-drops-rail.tsx

"use client";

import Link from "next/link";
import { Play, Pause } from "lucide-react";
import { trackSlug } from "@/lib/slugs";
import { toPlayerTrack } from "@/components/player/track-registry";
import { PLAY_EVENT, type PlayRequestDetail } from "@/components/player/player-dock";
import { usePlayer } from "@/lib/player";
import { trackCoverSrc, coverFallback } from "@/lib/cover-src";
import { formatCount, formatDuration } from "@/lib/utils";
import type { HomeTrack } from "@/server/home-data";

export function FreshDropsRail({ tracks, title = "🆕 Fresh Drops" }: { tracks: HomeTrack[]; title?: string }) {
  const p = usePlayer();
  if (!tracks || tracks.length === 0) return null;

  const payload = tracks.map((t) => toPlayerTrack(t, { name: t.artistName, handle: t.artistHandle }));

  const play = (index: number) => {
    window.dispatchEvent(
      new CustomEvent<PlayRequestDetail>(PLAY_EVENT, { detail: { tracks: payload, index, startAt: 0 } })
    );
  };

  return (
    <section className="fd-rail" aria-label={title}>
      <div className="fd-head">
        <h2 className="fd-title">{title}</h2>
        <Link href="/discover?sort=new" className="fd-all">Show all</Link>
      </div>

      <div className="fd-track">
        {tracks.map((track, i) => {
          const cover = trackCoverSrc(track);
          const fb = coverFallback(track);
          const isCurrent = p.track?.id === track.id;
          const isPlaying = isCurrent && p.playing;
          const palette = Number(track.coverPalette ?? 0) || 0;

          return (
            <article key={track.id} className={`fd-card${isPlaying ? " on" : ""}`}>
              <Link href={`/${track.artistHandle}/${trackSlug(track.title)}`} className="fd-cover-link" aria-label={track.title}>
                <div
                  className="fd-cover"
                  style={{ background: `linear-gradient(135deg, hsl(${palette * 36},70%,20%), hsl(${palette * 36 + 40},70%,40%))` }}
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
                  <span className="fd-shade" aria-hidden />
                  {track.duration ? <span className="fd-dur">{formatDuration(track.duration)}</span> : null}
                </div>
              </Link>

              <button
                type="button"
                className="fd-play"
                onClick={() => (isCurrent ? p.toggle() : play(i))}
                aria-label={isPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
              >
                {isPlaying ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}
              </button>

              <div className="fd-meta">
                <Link href={`/${track.artistHandle}/${trackSlug(track.title)}`} className="fd-name">{track.title || "Untitled"}</Link>
                <Link href={`/profile/${track.artistHandle || "unknown"}`} className="fd-artist">
                  {track.artistName || "Unknown artist"}
                </Link>
                <span className="fd-plays">{formatCount(Number(track.plays ?? 0))} plays</span>
              </div>
            </article>
          );
        })}
      </div>

      <style jsx>{`
        .fd-rail { min-width: 0; }
        .fd-head { display: flex; align-items: baseline; justify-content: space-between; gap: 16px; margin-bottom: 16px; }
        .fd-title { margin: 0; font-size: 20px; font-weight: 800; letter-spacing: -.02em; color: #f3eeff; }
        .fd-all {
          font-size: 10.5px; font-weight: 800; letter-spacing: .12em; text-transform: uppercase;
          color: #a99ec9; text-decoration: none; padding: 5px 11px; border-radius: 99px;
          border: 1px solid rgba(255,255,255,.1); background: rgba(255,255,255,.04);
          transition: color .15s, border-color .15s, background .15s;
        }
        .fd-all:hover { color: #fff; border-color: rgba(236,72,153,.45); background: rgba(236,72,153,.12); }

        .fd-track {
          display: flex; gap: 20px; overflow-x: auto; padding: 4px 2px 14px;
          scroll-snap-type: x proximity;
          scrollbar-width: thin; scrollbar-color: #7c3aed #150f28;
        }
        .fd-track::-webkit-scrollbar { height: 8px; }
        .fd-track::-webkit-scrollbar-track { background: #150f28; border-radius: 99px; }
        .fd-track::-webkit-scrollbar-thumb {
          background: linear-gradient(90deg, #7c3aed, #ec4899); border-radius: 99px;
          border: 2px solid #150f28;
        }
        .fd-track::-webkit-scrollbar-thumb:hover { background: linear-gradient(90deg, #8b5cf6, #f472b6); }

        .fd-card { position: relative; flex: 0 0 184px; scroll-snap-align: start; min-width: 0; }
        .fd-cover-link { display: block; text-decoration: none; color: inherit; }
        .fd-cover {
          position: relative; aspect-ratio: 1; border-radius: 14px; overflow: hidden;
          box-shadow: 0 10px 26px rgba(0,0,0,.45), 0 0 0 1px rgba(255,255,255,.07);
          transition: transform .2s cubic-bezier(.2,.8,.2,1), box-shadow .2s;
        }
        .fd-card:hover .fd-cover { transform: translateY(-4px); box-shadow: 0 18px 38px rgba(0,0,0,.55), 0 0 0 1px rgba(236,72,153,.4); }
        .fd-card.on .fd-cover { box-shadow: 0 14px 34px rgba(236,72,153,.35), 0 0 0 1.5px rgba(236,72,153,.65); }
        .fd-cover img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; display: block; }
        .fd-shade {
          position: absolute; inset: 0; pointer-events: none;
          background: linear-gradient(180deg, transparent 52%, rgba(6,4,13,.72));
        }
        .fd-dur {
          position: absolute; right: 8px; bottom: 8px; z-index: 1;
          font-size: 10.5px; font-weight: 800; font-variant-numeric: tabular-nums;
          padding: 3px 7px; border-radius: 6px; color: #f3eeff;
          background: rgba(6,4,13,.78); backdrop-filter: blur(6px);
        }

        .fd-play {
          position: absolute; left: 10px; top: calc(184px - 50px);
          width: 40px; height: 40px; border-radius: 99px; z-index: 2;
          display: grid; place-items: center; cursor: pointer; color: #fff;
          border: 1.5px solid rgba(255,255,255,.28); background: rgba(6,4,13,.7);
          backdrop-filter: blur(8px); box-shadow: 0 6px 16px rgba(0,0,0,.5);
          transition: transform .16s, background .18s, border-color .18s;
        }
        .fd-play:hover { transform: scale(1.09); background: linear-gradient(135deg, #8b5cf6, #ec4899); border-color: transparent; }
        .fd-play:active { transform: scale(.94); }
        .fd-play:focus-visible { outline: 2px solid #22d3ee; outline-offset: 3px; }
        .fd-card.on .fd-play { background: linear-gradient(135deg, #8b5cf6, #ec4899); border-color: transparent; }

        .fd-meta { margin-top: 12px; display: flex; flex-direction: column; gap: 3px; min-width: 0; }
        .fd-name {
          font-size: 13.5px; font-weight: 750; color: #f3eeff; text-decoration: none;
          white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
        }
        .fd-name:hover { color: #f0abfc; }
        .fd-artist {
          font-size: 11.5px; font-weight: 600; color: #a99ec9; text-decoration: none;
          white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
        }
        .fd-artist:hover { color: #22d3ee; }
        .fd-plays { font-size: 10.5px; font-weight: 700; color: #7a6f9c; font-variant-numeric: tabular-nums; }

        @media (max-width: 560px) {
          .fd-card { flex-basis: 148px; }
          .fd-play { top: calc(148px - 46px); width: 36px; height: 36px; }
          .fd-title { font-size: 17px; }
        }
      `}</style>
    </section>
  );
}