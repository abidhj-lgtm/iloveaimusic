// src/components/play-button.tsx

"use client";

/* ══════════════════════════════════════════════════════════════
   PLAY BUTTON — every instance feeds the persistent dock.
   New call sites: pass `tracks` / `meta` for instant playback.
   Legacy call sites: ids resolve through /api/player/meta.
   ══════════════════════════════════════════════════════════════ */

import React, { useEffect, useState } from "react";
import { Play, Pause, Loader2 } from "lucide-react";
import { usePlayer, type PlayerTrack } from "@/lib/player";
import { PLAY_EVENT, type PlayRequestDetail } from "./player/player-dock";
import { registerTrack, lookupTrack, resolveQueue } from "./player/track-registry";
import s from "./player/play-button.module.css";

export type PlayButtonSize = "xs" | "sm" | "md" | "lg";

const SIZE_CLS: Record<PlayButtonSize, string> = { xs: s.pbXs, sm: s.pbSm, md: s.pbMd, lg: s.pbLg };
const SIZE_ICON: Record<PlayButtonSize, number> = { xs: 13, sm: 15, md: 18, lg: 22 };

export function PlayButton({ trackId, queue, tracks, meta, size = "md", title }: {
  trackId: string;
  queue?: string[];
  tracks?: PlayerTrack[];
  meta?: PlayerTrack;
  size?: PlayButtonSize;
  title?: string;
}) {
  const p = usePlayer();
  const [busy, setBusy] = useState(false);
  const isCurrent = p.track?.id === trackId;
  const isPlaying = isCurrent && p.playing;

  /* Anything handed to us becomes reusable metadata for the whole site. */
  useEffect(() => {
    if (meta?.id) registerTrack(meta);
    if (tracks?.length) tracks.forEach(registerTrack);
  }, [meta, tracks]);

  const dispatch = (list: PlayerTrack[], index: number) => {
    window.dispatchEvent(new CustomEvent<PlayRequestDetail>(PLAY_EVENT, { detail: { tracks: list, index } }));
  };

  const onClick = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (busy) return;

    /* This button's track is already loaded — it becomes play/pause. */
    if (isCurrent) { p.toggle(); return; }

    /* Fast path: full metadata was passed inline. */
    if (tracks && tracks.length) {
      const idx = Math.max(0, tracks.findIndex((t) => t.id === trackId));
      dispatch(tracks, idx);
      return;
    }

    const ids = queue && queue.length ? (queue.includes(trackId) ? queue : [trackId, ...queue]) : [trackId];

    /* Everything already in the registry — no network. */
    if (ids.every((id) => lookupTrack(id))) {
      const list = ids.map((id) => lookupTrack(id)!).filter(Boolean);
      dispatch(list, Math.max(0, list.findIndex((t) => t.id === trackId)));
      return;
    }

    /* Resolve unknown ids through the metadata endpoint. */
    setBusy(true);
    try {
      const { tracks: list, index } = await resolveQueue(trackId, ids);
      if (list.length) dispatch(list, index);
      else dispatch([{
        id: trackId, title: title ?? "Track", artist: "I Love AI Music", handle: "",
        coverSeed: trackId, coverPalette: 0, source: "upload", audioUrl: null, duration: null
      }], 0);
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      className={`${s.pb} ${SIZE_CLS[size]}${isCurrent ? ` ${s.pbCurrent}` : ""}`}
      onClick={onClick}
      disabled={busy}
      aria-label={isPlaying ? `Pause ${title ?? "track"}` : `Play ${title ?? "track"}`}
      title={isPlaying ? "Pause" : "Play"}
    >
      {busy
        ? <Loader2 size={SIZE_ICON[size]} className={s.spin} />
        : isPlaying
          ? <Pause size={SIZE_ICON[size]} />
          : <Play size={SIZE_ICON[size]} className={s.nudge} />}
    </button>
  );
}

export default PlayButton;