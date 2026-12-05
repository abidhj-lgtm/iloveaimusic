"use client";

import { useEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { toPlayerTrack } from "@/components/player/track-registry";
import { usePlayer } from "@/lib/player";

export function TrackAutoPlay({ track, artist }: { track: any; artist: any }) {
  const searchParams = useSearchParams();
  const player = usePlayer();
  const hasPlayed = useRef(false);

  useEffect(() => {
    const shouldAutoplay = searchParams.get("autoplay") === "true";
    
    // Only trigger once per page load to prevent infinite loops
    if (shouldAutoplay && !hasPlayed.current) {
      hasPlayed.current = true;
      
      const playerTrack = toPlayerTrack(track, { name: artist.name, handle: artist.handle });
      console.log("🎵 Auto-playing track directly via usePlayer:", playerTrack.title);

      // 1. Directly call the player context method (bypasses event timing issues)
      player.playQueue([playerTrack], 0);

      // 2. Clean the URL so refreshing the page doesn't trigger autoplay again
      if (typeof window !== "undefined") {
        const url = new URL(window.location.href);
        url.searchParams.delete("autoplay");
        window.history.replaceState({}, document.title, url.pathname + url.search);
      }
    }
  }, [searchParams, track, artist, player]);

  return null;
}