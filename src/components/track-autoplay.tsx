// src/components/track-autoplay.tsx

"use client";

import { useEffect, useRef } from "react";
import { toPlayerTrack } from "@/components/player/track-registry";
import { usePlayer } from "@/lib/player";

export function TrackAutoPlay({ 
  track, 
  artist, 
  shouldAutoplay 
}: { 
  track: any; 
  artist: any; 
  shouldAutoplay: boolean;
}) {
  const player = usePlayer();
  const hasPlayed = useRef(false);

  useEffect(() => {
    // Exit early if we shouldn't play, already played, or data is missing
    if (!shouldAutoplay || hasPlayed.current || !track || !artist) {
      return;
    }
    
    hasPlayed.current = true;
    
    try {
      const playerTrack = toPlayerTrack(track, { name: artist.name, handle: artist.handle });
      console.log("🎵 Auto-playing track:", playerTrack.title);
      
      // Use the standard playTrack method
      player.playTrack(playerTrack, [playerTrack.id]);
    } catch (error) {
      console.error("❌ Autoplay failed safely:", error);
    }
  }, [shouldAutoplay, track, artist, player]);

  // This component renders nothing
  return null;
}