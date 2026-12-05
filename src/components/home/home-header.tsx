"use client";

import { Suspense, useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { useStore } from "@/lib/store";

const MOODS = ["All", "Chill", "Energetic", "Melancholic", "Cinematic", "Lo-fi", "Focus", "Workout", "Dark", "Instrumental"];

function ChipsContent() {
  const searchParams = useSearchParams();
  const currentMood = searchParams.get("mood") || "All";

  return (
    <div className="mood-chips-row" style={{ display: "flex", gap: "8px", overflowX: "auto", paddingBottom: "8px", scrollbarWidth: "none" }}>
      {MOODS.map((mood) => {
        const isActive = currentMood.toLowerCase() === mood.toLowerCase();
        return (
          <a
            key={mood}
            href={mood === "All" ? "/" : `/?mood=${encodeURIComponent(mood.toLowerCase())}`}
            className={`mood-chip ${isActive ? "active" : ""}`}
            style={{
              flexShrink: 0,
              padding: "6px 16px",
              borderRadius: "999px",
              fontSize: "14px",
              fontWeight: 600,
              textDecoration: "none",
              background: isActive ? "linear-gradient(135deg, #8b5cf6, #ec4899)" : "rgba(255,255,255,0.08)",
              color: isActive ? "#fff" : "rgba(255,255,255,0.7)",
              transition: "background 150ms, color 150ms, transform 150ms",
            }}
          >
            {mood}
          </a>
        );
      })}
    </div>
  );
}

export function HomeHeader() {
  const { currentUser } = useStore();
  const [greeting, setGreeting] = useState("Welcome");

  // Calculate greeting on the client only to prevent SSR/CSR date mismatches
  useEffect(() => {
    const hour = new Date().getHours();
    if (hour < 12) setGreeting("Good morning");
    else if (hour < 18) setGreeting("Good afternoon");
    else setGreeting("Good evening");
  }, []);

  const userName = currentUser?.name || "creator";

  return (
    <div 
      className="home-header-wrapper" 
      style={{ 
        position: "relative", 
        zIndex: 40, 
        background: "rgba(6, 4, 13, 0.95)", 
        paddingTop: "16px", 
        paddingBottom: "16px",
        borderBottom: "1px solid rgba(255,255,255,0.05)",
        marginBottom: "24px"
      }}
    >
      <div style={{ padding: "0 0 12px 0" }}>
        <h1 style={{ fontSize: "28px", fontWeight: 700, margin: 0, color: "#fff" }}>
          {greeting}, {userName}
        </h1>
      </div>
      <Suspense fallback={<div style={{ height: "36px", background: "rgba(255,255,255,0.05)", borderRadius: "999px" }} />}>
        <ChipsContent />
      </Suspense>
    </div>
  );
}