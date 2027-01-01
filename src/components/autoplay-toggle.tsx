// src/components/autoplay-toggle.tsx

"use client";

import { useEffect, useState } from "react";
import { Play, Pause } from "lucide-react";
import { getAutoplayEnabled, setAutoplayEnabled } from "@/lib/autoplay";

export function AutoplayToggle() {
  const [enabled, setEnabled] = useState(false);
  const [mounted, setMounted] = useState(false);

  // Load preference from localStorage on mount
  useEffect(() => {
    setEnabled(getAutoplayEnabled());
    setMounted(true);

    // Listen for changes from other tabs/components
    const handler = (e: Event) => {
      const custom = e as CustomEvent<{ enabled: boolean }>;
      setEnabled(custom.detail.enabled);
    };
    window.addEventListener("autoplay-changed", handler);
    return () => window.removeEventListener("autoplay-changed", handler);
  }, []);

  const toggle = () => {
    const next = !enabled;
    setEnabled(next);
    setAutoplayEnabled(next);
  };

  // Don't render until mounted to avoid hydration mismatch
  if (!mounted) {
    return (
      <div className="autoplay-toggle" style={{ opacity: 0 }}>
        <span className="autoplay-label">Autoplay</span>
      </div>
    );
  }

  return (
    <div className="autoplay-toggle-wrapper">
      <div className="autoplay-toggle-info">
        <span className="autoplay-label">Autoplay</span>
        <span className="autoplay-status">
          {enabled ? "Next track plays automatically" : "Playback stops after each track"}
        </span>
      </div>
      <button
        className={`autoplay-switch${enabled ? " on" : ""}`}
        onClick={toggle}
        role="switch"
        aria-checked={enabled}
        aria-label="Toggle autoplay"
        title={enabled ? "Turn off autoplay" : "Turn on autoplay"}
      >
        <span className="autoplay-switch-knob">
          {enabled ? <Play size={12} fill="currentColor" /> : <Pause size={12} />}
        </span>
      </button>
    </div>
  );
}