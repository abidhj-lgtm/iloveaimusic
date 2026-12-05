"use client";

import React from "react";
import { PlayerProvider } from "@/lib/player";

/** Mount once in the root layout: wraps the app in the player store. */
export default function PlayerShell({ children }: { children: React.ReactNode }) {
  return (
    <PlayerProvider>
      {children}
    </PlayerProvider>
  );
}