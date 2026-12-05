"use client";

import { useEffect, useRef, useCallback } from "react";
import { usePlayer, type PlayerTrack } from "@/lib/player";

const DELAY_MS = 400;
const REDUCED_MOTION = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/**
 * Hover-preview hook. After DELAY_MS of sustained hover, starts a low-volume
 * preview that NEVER counts as a play. Cancels immediately on leave.
 * Respects prefers-reduced-motion (disabled by default).
 */
export function useHoverPreview(track: PlayerTrack | null | undefined, enabled = true) {
  const { startPreview, stopPreview, preview, playing, track: current } = usePlayer();
  const timerRef = useRef<number | null>(null);
  const disabled = !enabled || REDUCED_MOTION || !track;

  const clear = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const onEnter = useCallback(() => {
    if (disabled) return;
    // Don't preview the track that's currently playing in the dock
    if (current?.id === track.id && playing) return;
    clear();
    timerRef.current = window.setTimeout(() => {
      startPreview(track);
      timerRef.current = null;
    }, DELAY_MS);
  }, [disabled, track, current, playing, startPreview, clear]);

  const onLeave = useCallback(() => {
    clear();
    // Only stop if we're still previewing this track (don't kill a real play)
    if (preview?.id === track?.id) stopPreview();
  }, [clear, preview, track, stopPreview]);

  useEffect(() => () => clear(), [clear]);

  return {
    onEnter,
    onLeave,
    isPreviewing: preview?.id === track?.id,
    disabled
  };
}