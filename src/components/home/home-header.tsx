"use client";

const MOODS = [
  "All", "Chill", "Energetic", "Melancholic", "Cinematic",
  "Lo-fi", "Focus", "Workout", "Dark", "Instrumental"
];

export function HomeHeader({
  mood,
  onMood,
}: {
  mood: string;
  onMood: (mood: string) => void;
}) {
  return (
    <div className="hh">
      <h1 className="hh-title">Discover AI music</h1>
      <p className="hh-sub">Every track declares the prompt that made it.</p>

      <div className="hh-chips" role="tablist" aria-label="Filter by mood">
        {MOODS.map((m) => {
          const value = m.toLowerCase();
          const active = mood === value || (m === "All" && mood === "all");
          return (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={active}
              className={`hh-chip${active ? " on" : ""}`}
              onClick={() => onMood(value)}
            >
              {m}
            </button>
          );
        })}
      </div>

      <style jsx>{`
        .hh {
          padding: 4px 0 18px;
          margin-bottom: 8px;
          border-bottom: 1px solid rgba(255, 255, 255, 0.06);
        }
        .hh-title {
          margin: 0 0 6px;
          font-size: 28px;
          font-weight: 850;
          letter-spacing: -0.025em;
          line-height: 1.15;
          color: #f3eeff;
        }
        .hh-sub {
          margin: 0 0 16px;
          font-size: 13.5px;
          color: #a99ec9;
        }
        .hh-chips {
          display: flex;
          gap: 8px;
          overflow-x: auto;
          padding-bottom: 4px;
          scrollbar-width: none;
        }
        .hh-chips::-webkit-scrollbar { display: none; }
        .hh-chip {
          flex-shrink: 0;
          font-family: inherit;
          font-size: 13px;
          font-weight: 650;
          padding: 7px 16px;
          border-radius: 99px;
          cursor: pointer;
          white-space: nowrap;
          color: #a99ec9;
          background: rgba(255, 255, 255, 0.05);
          border: 1px solid rgba(255, 255, 255, 0.09);
          transition: color 0.15s, background 0.15s, border-color 0.15s;
        }
        .hh-chip:hover {
          color: #f3eeff;
          background: rgba(255, 255, 255, 0.09);
          border-color: rgba(255, 255, 255, 0.18);
        }
        .hh-chip.on {
          color: #fff;
          background: linear-gradient(135deg, #8b5cf6, #ec4899);
          border-color: transparent;
        }
        .hh-chip:focus-visible { outline: 2px solid #22d3ee; outline-offset: 2px; }

        @media (max-width: 768px) {
          .hh-title { font-size: 22px; }
          .hh-sub { font-size: 12.5px; margin-bottom: 14px; }
          .hh-chip { font-size: 12.5px; padding: 6px 14px; }
        }
      `}</style>
    </div>
  );
}