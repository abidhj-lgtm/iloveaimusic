"use client";

import React from "react";
import { PlayerProvider } from "@/lib/player";
import PlayerDock from "./player-dock"; // ← default import (no curly braces)

/** Mount once in the root layout: wraps the app in the player store. */
export default function PlayerShell({ children }: { children: React.ReactNode }) {
  return (
    <PlayerProvider>
      {children}
      {/* Hidden audio engine - keeps playback working without covering the footer */}
      <div
        style={{
          position: "fixed",
          bottom: 0,
          left: 0,
          right: 0,
          zIndex: -1,
          opacity: 0,
          pointerEvents: "none",
          visibility: "hidden",
          height: 0,
          overflow: "hidden"
        }}
        aria-hidden="true"
      >
        <PlayerDock />
      </div>
    </PlayerProvider>
  );
}