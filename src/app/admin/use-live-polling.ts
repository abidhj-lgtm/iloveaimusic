"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Near-real-time admin data. Polls every intervalMs, pauses while the tab
 * is hidden, refetches the instant it becomes visible or regains focus,
 * and never lets two fetches overlap.
 */
export function useLivePolling(load: () => Promise<void> | void, intervalMs = 15000) {
  const [live, setLive] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<number | null>(null);
  const loadRef = useRef(load);
  loadRef.current = load;
  const busyRef = useRef(false);

  const tick = useCallback(async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    try {
      await loadRef.current();
      setLastUpdated(Date.now());
    } finally {
      busyRef.current = false;
    }
  }, []);

  // Initial load
  useEffect(() => { void tick(); }, [tick]);

  // Poll + wake-on-focus
  useEffect(() => {
    if (!live) return;
    const iv = window.setInterval(() => {
      if (!document.hidden) void tick();
    }, intervalMs);
    const onVis = () => { if (!document.hidden) void tick(); };
    const onFocus = () => void tick();
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(iv);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("focus", onFocus);
    };
  }, [live, intervalMs, tick]);

  return { live, setLive, lastUpdated, refresh: tick };
}