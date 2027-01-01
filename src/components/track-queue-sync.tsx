"use client";

import { useEffect, useRef } from "react";
import { usePlayer } from "@/lib/player";
import { toPlayerTrack } from "@/components/player/track-registry";

export function TrackQueueSync({
  currentTrack,
  artist,
  relatedTracks,
  shouldAutoplay
}: {
  currentTrack: any;
  artist: any;
  relatedTracks: any[];
  shouldAutoplay: boolean;
}) {
  const player = usePlayer();
  const startedRef = useRef<string | null>(null);

  const main = toPlayerTrack(currentTrack, { name: artist?.name, handle: artist?.handle });
  const related = (relatedTracks ?? []).map((t) =>
    toPlayerTrack(t, {
      name: (t as any)?.artistName || artist?.name,
      handle: (t as any)?.artistHandle || artist?.handle
    })
  );
  const queue = [main, ...related.filter((t) => t.id !== main.id)];

  // Top up the global queue with the server's "Up next" list. Safe to call
  // repeatedly: syncQueue no-ops when the queue is already healthy.
  useEffect(() => {
    player.syncQueue(queue, main.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [main.id, queue.length]);

  // Arrival autoplay (?autoplay=true) — once per track id.
  useEffect(() => {
    if (!shouldAutoplay || startedRef.current === main.id) return;
    startedRef.current = main.id;
    if (player.track?.id === main.id && player.playing) return;
    player.playQueue(queue, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shouldAutoplay, main.id]);

  return null;
}