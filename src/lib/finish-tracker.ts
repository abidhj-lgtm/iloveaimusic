//   src/lib/finish-tracker.ts

"use client";

/**
 * Finish-rate tracker.
 *
 * Fires milestone events (25/50/75/100%) to /api/tracks/finish as the listener
 * progresses through a track. Deduplicates per (track, visitor, milestone, day)
 * server-side, so repeat listens don't inflate numbers.
 *
 * CRITICAL: must NOT fire during hover previews. The player store passes
 * `isPreview` and we bail out immediately if true.
 */

const VISITOR_KEY = "iloveai:visitor-hash";
const MILESTONES = [25, 50, 75, 100] as const;

function getVisitorHash(): string {
  if (typeof window === "undefined") return "server";
  try {
    const existing = localStorage.getItem(VISITOR_KEY);
    if (existing) return existing;
    const rnd = new Uint8Array(16);
    crypto.getRandomValues(rnd);
    const hash = Array.from(rnd, (b) => b.toString(16).padStart(2, "0")).join("");
    localStorage.setItem(VISITOR_KEY, hash);
    return hash;
  } catch {
    return "anon-" + Math.random().toString(36).slice(2, 10);
  }
}

interface TrackerState {
  trackId: string | null;
  duration: number;
  fired: Set<number>;
  pending: number[];
  flushTimer: number | null;
  lastListened: number;
}

let state: TrackerState = {
  trackId: null,
  duration: 0,
  fired: new Set(),
  pending: [],
  flushTimer: null,
  lastListened: 0
};

function reset() {
  if (state.flushTimer) window.clearTimeout(state.flushTimer);
  state = {
    trackId: null,
    duration: 0,
    fired: new Set(),
    pending: [],
    flushTimer: null,
    lastListened: 0
  };
}

function scheduleFlush() {
  if (state.flushTimer) return;
  state.flushTimer = window.setTimeout(() => {
    state.flushTimer = null;
    void flush();
  }, 8000);
}

async function flush() {
  if (state.pending.length === 0 || !state.trackId) return;
  const batch = state.pending.splice(0, 4);
  const visitorHash = getVisitorHash();

  for (const milestone of batch) {
    try {
      await fetch("/api/tracks/finish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          trackId: state.trackId,
          visitorHash,
          milestone,
          duration: state.duration,
          listened: state.lastListened
        }),
        keepalive: true
      });
    } catch {
      // Silently drop — never block playback
    }
  }
}

/**
 * Start tracking a new track. Call when a real play begins (not a preview).
 */
export function startFinishTracking(trackId: string, duration: number) {
  if (!trackId || !Number.isFinite(duration) || duration < 1) return;
  // Flush any pending events from the previous track first
  void flush();
  reset();
  state.trackId = trackId;
  state.duration = duration;
}

/**
 * Stop tracking (track ended, paused for a long time, or user navigated away).
 * Flushes remaining milestones.
 */
export function stopFinishTracking() {
  void flush();
  reset();
}

/**
 * Update current time. Called on every timeupdate from the player.
 * If `isPreview` is true, we do nothing — previews never count.
 */
export function updateFinishProgress(currentTime: number, isPreview: boolean) {
  if (isPreview || !state.trackId || state.duration < 1) return;
  state.lastListened = currentTime;

  const pct = (currentTime / state.duration) * 100;

  for (const m of MILESTONES) {
    if (pct >= m && !state.fired.has(m)) {
      state.fired.add(m);
      state.pending.push(m);
    }
  }

  if (state.pending.length > 0) scheduleFlush();
}

/**
 * Force-flush on page unload (so the 100% milestone isn't lost).
 * Call from a beforeunload / visibilitychange handler.
 */
export function flushOnUnload() {
  if (state.pending.length === 0 || !state.trackId) return;
  const visitorHash = getVisitorHash();
  const payload = state.pending.map((milestone) => ({
    trackId: state.trackId,
    visitorHash,
    milestone,
    duration: state.duration,
    listened: state.lastListened
  }));

  // Use sendBeacon for reliability during unload
  if (typeof navigator !== "undefined" && navigator.sendBeacon) {
    try {
      const blob = new Blob([JSON.stringify({ batch: payload })], { type: "application/json" });
      // sendBeacon doesn't support custom headers, so we send a single combined call
      // The API will need a batch endpoint — for now, we fire individual keepalive fetches
      for (const p of payload) {
        void fetch("/api/tracks/finish", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(p),
          keepalive: true
        });
      }
    } catch { /* ignore */ }
  }
  reset();
}

// Auto-flush when the page is hidden
if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) void flush();
  });
  window.addEventListener("beforeunload", flushOnUnload);
}