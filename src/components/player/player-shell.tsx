"use client";
import React from "react";
import { PlayerProvider } from "@/lib/player";
import PlayerDock from "./player-dock";
import { AutoNavigateOnAutoplay } from "./auto-navigate";

/** Mount once in the root layout: wraps the app in the player store. */
export default function PlayerShell({ children }: { children: React.ReactNode }) {
  return (
    <PlayerProvider>
      {children}
      {/* PlayerDock supplies its own spacer, so it never covers the footer */}
      <PlayerDock />
      <AutoNavigateOnAutoplay />
    </PlayerProvider>
  );
}