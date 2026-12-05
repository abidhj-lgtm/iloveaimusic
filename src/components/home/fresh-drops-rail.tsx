"use client";

import React from "react";
import { PlayButton } from "@/components/play-button";
import { toPlayerTrack } from "@/components/player/track-registry";
import { coverUrl } from "@/lib/covers";
import s from "./fresh-drops-rail.module.css";

const formatDuration = (seconds: number | null) => {
  if (!seconds) return "";
  const m = Math.floor(seconds / 60);
  const sec = Math.floor(seconds % 60);
  return `${m}:${sec.toString().padStart(2, "0")}`;
};

export function FreshDropsRail({ tracks }: { tracks: any[] }) {
  if (!tracks || tracks.length === 0) return null;

  const queue = tracks.map((t) => t.id);
  const playerTracks = tracks.map((t) => 
    toPlayerTrack(t, { name: t.artistName, handle: t.artistHandle })
  );

  return (
    <div className={s.railWrap}>
      <h2 className={s.railTitle}>Fresh Drops</h2>
      <div className={s.rail}>
        {tracks.map((t, i) => (
          <div key={t.id} className={s.card}>
            <a href={`/track/${t.id}`} className={s.coverWrap}>
              <img src={coverUrl(t.coverSeed, t.coverPalette)} alt={t.title} />
              <div className={s.playFab}>
                <PlayButton 
                  trackId={t.id} 
                  queue={queue} 
                  meta={playerTracks[i]} 
                  tracks={playerTracks}
                  size="sm"
                  title={t.title}
                />
              </div>
            </a>
            <div className={s.meta}>
              <a href={`/track/${t.id}`} className={s.title}>{t.title}</a>
              <a href={`/profile/${t.artistHandle}`} className={s.artist}>{t.artistName}</a>
              <div className={s.badges}>
                <span className={s.source}>{t.source === "youtube" ? "YT" : t.source === "synth" ? "Synth" : "Upload"}</span>
                {t.duration && <span className={s.duration}>{formatDuration(t.duration)}</span>}
              </div>
              {t.stylePrompt && <span className={s.prompt}>{t.stylePrompt.slice(0, 40)}...</span>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}