// src/lib/analytics-client.ts

export type AnalyticsEvent = "play" | "like" | "comment" | "search" | "share";

export interface AnalyticsPayload {
  event: AnalyticsEvent;
  trackId?: string;
  profileId?: string;
  query?: string;
  platform?: string; // e.g., 'twitter', 'copy' for shares
}

/**
 * Tracks a client-side event. 
 * Uses sendBeacon for non-blocking, reliable delivery even if the user navigates away.
 * Automatically respects the browser's Do Not Track setting.
 */
export function trackEvent(payload: AnalyticsPayload) {
  // Rule: Opt-out respected
  if (navigator.doNotTrack === "1" || (window as any).msDoNotTrack === "1") {
    return;
  }

  try {
    const blob = new Blob([JSON.stringify(payload)], { type: "application/json" });
    navigator.sendBeacon("/api/analytics/event", blob);
  } catch (err) {
    // Fallback for very old browsers (rare)
    fetch("/api/analytics/event", {
      method: "POST",
      body: JSON.stringify(payload),
      keepalive: true
    }).catch(() => {});
  }
}

/**
 * Tracks a play event from the client side (e.g., home feed, search, playlist).
 * Uses sendBeacon for non-blocking delivery.
 */
export function trackPlay(trackId: string, context: string = "unknown") {
  // Respect Do Not Track
  if (navigator.doNotTrack === "1" || (window as any).msDoNotTrack === "1") {
    return;
  }

  try {
    const payload = {
      event: "play",
      trackId,
      context
    };
    const blob = new Blob([JSON.stringify(payload)], { type: "application/json" });
    navigator.sendBeacon("/api/analytics/event", blob);
  } catch (err) {
    // Fallback for very old browsers
    fetch("/api/analytics/event", {
      method: "POST",
      body: JSON.stringify({ event: "play", trackId, context }),
      keepalive: true
    }).catch(() => {});
  }
}