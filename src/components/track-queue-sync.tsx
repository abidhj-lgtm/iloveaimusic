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
  const hasInitialized = useRef(false);

  useEffect(() => {
    if (hasInitialized.current) return;
    hasInitialized.current = true;

    console.log("🎵 [TrackQueueSync] Initializing...", { 
      shouldAutoplay, 
      relatedCount: relatedTracks?.length || 0 
    });

    const mainTrack = toPlayerTrack(currentTrack, { name: artist.name, handle: artist.handle });
    
    // Safely map related tracks, providing fallbacks for artist data
    const related = (relatedTracks || []).map(t => 
      toPlayerTrack(t, { 
        name: (t as any).artistName || (t as any).name || artist.name, 
        handle: (t as any).artistHandle || (t as any).handle || artist.handle 
      })
    );
    
    const queue = [mainTrack, ...related];
    console.log("📦 [TrackQueueSync] Built queue length:", queue.length);

    // Check if this track is already in the global player queue (e.g., clicked from feed)
    const isInQueue = player.queue.some(t => t.id === mainTrack.id);
    console.log("🔍 [TrackQueueSync] Already in player queue?", isInQueue);

    if (!isInQueue) {
      if (shouldAutoplay && queue.length > 0) {
        console.log("▶️ [TrackQueueSync] Triggering playQueue (Autoplay ON)");
        player.playQueue(queue, 0);
      } else if (queue.length > 0) {
        console.log("⏸️ [TrackQueueSync] Triggering setupQueue (Autoplay OFF)");
        player.setupQueue(queue, 0);
      } else {
        console.warn("⚠️ [TrackQueueSync] Queue is empty, cannot play.");
      }
    } else {
      console.log("✅ [TrackQueueSync] Track already in queue, skipping rebuild.");
    }
  }, [currentTrack.id, player, artist, relatedTracks, shouldAutoplay]);

  return null;
}