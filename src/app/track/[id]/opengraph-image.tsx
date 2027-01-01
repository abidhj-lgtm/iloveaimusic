// src/app/track/[id]/opengraph-image.tsx

export const runtime = "nodejs";

import { ImageResponse } from "next/og";
import { getTrackBundle } from "@/server/content-service";
import { getRepo } from "@/server/store";

export const alt = "Track cover art";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({ params }: { params: { id: string } }) {
  const bundle = await getTrackBundle(params.id, null);
  if (!bundle?.track) {
    return new Response("Not found", { status: 404 });
  }
  const t = bundle.track;
  const owner = await getRepo().findProfileById(t.userId);
  const artistName = owner?.name ?? "Unknown Artist";

  // Fetch Inter font for consistent, beautiful typography
  const interBold = await fetch(new URL("https://fonts.gstatic.com/s/inter/v12/UcC73FwrK3iLTeHuS_fvQtMwCp50KnMa1ZL7.woff2")).then((res) => res.arrayBuffer());

  return new ImageResponse(
    (
      <div
        style={{
          height: "100%",
          width: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#06040d",
          backgroundImage: `radial-gradient(circle at 20% 20%, rgba(139, 92, 246, 0.25) 0%, transparent 50%), radial-gradient(circle at 80% 80%, rgba(236, 72, 153, 0.25) 0%, transparent 50%)`,
          color: "#f3eeff",
          fontFamily: "Inter",
          padding: 60,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 40, width: "100%", maxWidth: 900 }}>
          {/* Cover Art */}
          <div
            style={{
              width: 320,
              height: 320,
              borderRadius: 24,
              overflow: "hidden",
              boxShadow: "0 32px 64px rgba(0,0,0,0.6), 0 0 0 1px rgba(255,255,255,0.1)",
              flexShrink: 0,
            }}
          >
            <img
              src={`https://iloveaimusic.com/api/covers?seed=${t.coverSeed}&palette=${t.coverPalette}`}
              alt="Cover"
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
              // Fallback to a solid color if the API cover fails in the edge runtime
              onError={(e: any) => { e.target.style.backgroundColor = `hsl(${Number(t.coverPalette) * 47}, 70%, 50%)`; }}
            />
          </div>

          {/* Text Content */}
          <div style={{ display: "flex", flexDirection: "column", gap: 16, flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 20, fontWeight: 600, color: "#a99ec9", letterSpacing: "0.05em", textTransform: "uppercase" }}>
              I Love AI Music
            </div>
            <div
              style={{
                fontSize: 56,
                fontWeight: 800,
                lineHeight: 1.1,
                letterSpacing: "-0.02em",
                overflow: "hidden",
                display: "-webkit-box",
                WebkitLineClamp: 2,
                WebkitBoxOrient: "vertical",
              }}
            >
              {t.title}
            </div>
            <div style={{ fontSize: 32, fontWeight: 600, color: "#22d3ee" }}>
              {artistName}
            </div>
            
            {t.stylePrompt && (
              <div
                style={{
                  marginTop: 12,
                  fontSize: 20,
                  color: "#7a6f9c",
                  lineHeight: 1.4,
                  overflow: "hidden",
                  display: "-webkit-box",
                  WebkitLineClamp: 3,
                  WebkitBoxOrient: "vertical",
                  borderLeft: "4px solid rgba(139, 92, 246, 0.5)",
                  paddingLeft: 16,
                }}
              >
                "{t.stylePrompt}"
              </div>
            )}
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [{ name: "Inter", data: interBold, weight: 800, style: "normal" }],
    }
  );
}