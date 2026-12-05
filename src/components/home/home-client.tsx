"use client";

import { HomeSections } from "@/components/home/home-sections";
import type { HomeData } from "@/server/home-data";

interface HomeClientProps {
  initialData: HomeData;
}

export function HomeClient({ initialData }: HomeClientProps) {
  // If the server data failed, show a graceful empty state instead of crashing
  if (!initialData.ok) {
    return (
      <div className="empty-state" style={{ padding: "80px 24px", textAlign: "center" }}>
        <h2 style={{ fontSize: "24px", fontWeight: 700, marginBottom: "12px" }}>The studio is quiet.</h2>
        <p style={{ color: "var(--muted)", marginBottom: "24px" }}>Be the first to upload a track and bring the feed to life.</p>
        <a href="/create" className="btn-primary">Create Track</a>
      </div>
    );
  }

  // Pass the server-fetched data directly to the sections component.
  // Zero client-side fetching for the first screenful.
  return <HomeSections data={initialData} />;
}