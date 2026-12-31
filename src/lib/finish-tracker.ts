"use client";

/**
 * Finish-rate tracker.
 *
 * Fires milestone events (25/50/75/100%) to /api/tracks/finish as the listener
 * progresses through a track. Deduplicates per (track, visitor, milestone, day)
 * server-side, so repeat listens don't inflate numbers.
 *
 * CRITICAL: must NOT fire during hover previews. The player passes `isPreview`
 * and we bail out immediately if true.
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

function blankState(): TrackerState {
  return {
    trackId: null,
    duration: 0,
    fired: new Set<number>(),
    pending: [],
    flushTimer: null,
    lastListened: 0
  };
}

let state: TrackerState = blankState();

function reset() {
  if (state.flushTimer !== null) window.clearTimeout(state.flushTimer);
  state = blankState();
}

function scheduleFlush() {
  if (state.flushTimer !== null) return;
  state.flushTimer = window.setTimeout(() => {
    state.flushTimer = null;
    void flush();
  }, 8000);
}

async function flush() {
  if (state.pending.length === 0 || !state.trackId) return;

  // Snapshot everything BEFORE the first await. startFinishTracking() calls
  // flush() then reset() synchronously, so reading state inside the loop would
  // credit this track's milestones to the next track.
  const trackId = state.trackId;
  const duration = state.duration;
  const listened = state.lastListened;
  const batch = state.pending.splice(0, 4);
  const visitorHash = getVisitorHash();

  for (const milestone of batch) {
    try {
      await fetch("/api/tracks/finish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trackId, visitorHash, milestone, duration, listened }),
        keepalive: true
      });
    } catch {
      // Silently drop — never block playback.
    }
  }
}

/**
 * Start tracking a new track. Call when a real play begins (not a preview).
 */
export function startFinishTracking(trackId: string, duration: number) {
  if (!trackId || !Number.isFinite(duration) || duration < 1) return;
  // Flush pending milestones from the previous track first. flush() captures
  // its snapshot synchronously, so the reset below cannot corrupt it.
  void flush();
  reset();
  state.trackId = trackId;
  state.duration = duration;
}

/**
 * Stop tracking (track ended, long pause, or navigation away).
 * Flushes remaining milestones.
 */
export function stopFinishTracking() {
  void flush();
  reset();
}

/**
 * Update current time. Called on every tick from the player.
 * If `isPreview` is true we do nothing — previews never count.
 */
export function updateFinishProgress(currentTime: number, isPreview: boolean) {
  if (isPreview || !state.trackId || state.duration < 1) return;
  if (!Number.isFinite(currentTime) || currentTime < 0) return;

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
 * Force-flush on page unload so the 100% milestone isn't lost.
 * sendBeacon survives unload; fetch is routinely cancelled there.
 */
export function flushOnUnload() {
  if (state.pending.length === 0 || !state.trackId) return;

  const trackId = state.trackId;
  const duration = state.duration;
  const listened = state.lastListened;
  const visitorHash = getVisitorHash();
  const payload = state.pending.map((milestone) => ({
    trackId,
    visitorHash,
    milestone,
    duration,
    listened
  }));
  state.pending = [];

  const canBeacon =
    typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function";

  for (const p of payload) {
    const body = JSON.stringify(p);
    let sent = false;
    if (canBeacon) {
      try {
        sent = navigator.sendBeacon(
          "/api/tracks/finish",
          new Blob([body], { type: "application/json" })
        );
      } catch {
        sent = false;
      }
    }
    if (!sent) {
      void fetch("/api/tracks/finish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
        keepalive: true
      }).catch(() => {});
    }
  }

  reset();
}

// Auto-flush when the page is hidden or unloading.
if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) void flush();
  });
  window.addEventListener("beforeunload", flushOnUnload);
}