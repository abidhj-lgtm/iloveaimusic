"use client";

import React from "react";
import { PlayerProvider } from "@/lib/player";
import PlayerDock from "./player-dock";

/** Mount once in the root layout: wraps the app in the player store and renders the persistent dock. */
export default function PlayerShell({ children }: { children: React.ReactNode }) {
  return (
    <PlayerProvider>
      {children}
      <PlayerDock />
    </PlayerProvider>
  );
}