// src/lib/autoplay.ts

"use client";

const AUTOPLAY_KEY = "iloveai:autoplay";

/** Read the current autoplay preference from localStorage */
export function getAutoplayEnabled(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(AUTOPLAY_KEY) === "true";
  } catch {
    return false;
  }
}

/** Save the autoplay preference */
export function setAutoplayEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(AUTOPLAY_KEY, enabled ? "true" : "false");
    // Dispatch a custom event so other components can react
    window.dispatchEvent(new CustomEvent("autoplay-changed", { detail: { enabled } }));
  } catch {
    // localStorage may be unavailable
  }
}