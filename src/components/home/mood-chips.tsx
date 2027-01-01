// src/components/home/mood-chips.tsx

"use client";

import React from "react";
import { useRouter, useSearchParams } from "next/navigation";

const MOODS = [
  { label: "All", value: "" },
  { label: "Chill", value: "chill" },
  { label: "Energetic", value: "energetic" },
  { label: "Melancholic", value: "melancholic" },
  { label: "Cinematic", value: "cinematic" },
  { label: "Lo-fi", value: "lofi" },
  { label: "Focus", value: "focus" },
  { label: "Workout", value: "workout" },
  { label: "Dark", value: "dark" },
  { label: "Instrumental", value: "instrumental" }
];

export function MoodChips({ availableTags }: { availableTags?: string[] }) {
  const router = useRouter();
  const params = useSearchParams();
  const current = (params.get("mood") || "").toLowerCase();

  const setMood = (value: string) => {
    const sp = new URLSearchParams(params.toString());
    sp.delete("genre");
    if (value) sp.set("mood", value);
    else sp.delete("mood");
    router.replace(sp.toString() ? `/?${sp.toString()}` : "/", { scroll: false });
  };

  return (
    <div className="mood-chips-wrap">
      <div className="mood-chips">
        {MOODS.map((m) => (
          <button
            key={m.label}
            type="button"
            className={`mood-chip${current === m.value ? " active" : ""}`}
            aria-pressed={current === m.value}
            onClick={() => setMood(m.value)}
          >
            {m.label}
          </button>
        ))}
      </div>
    </div>
  );
}