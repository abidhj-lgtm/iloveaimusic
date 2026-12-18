import { HomeClient } from "@/components/home/home-client";
import { getHomeData } from "@/server/home-data";

// Revalidate every 60 seconds
export const revalidate = 60;

export default async function HomePage() {
  let safeData = { 
    currentUser: null, 
    tracks: [], 
    trendingTags: [], 
    topCreators: [], 
    dailyPrompt: "" 
  };

  try {
    // Attempt to fetch data
    const data = await getHomeData();
    
    // Safely merge with defaults in case getHomeData returns partial data
    safeData = {
      currentUser: data?.currentUser || null,
      tracks: Array.isArray(data?.tracks) ? data.tracks : [],
      trendingTags: Array.isArray(data?.trendingTags) ? data.trendingTags : [],
      topCreators: Array.isArray(data?.topCreators) ? data.topCreators : [],
      dailyPrompt: typeof data?.dailyPrompt === "string" ? data.dailyPrompt : "A cinematic synthwave track with heavy analog bass, nostalgic 80s drum machines, and a soaring, emotional lead melody."
    };
  } catch (error) {
    // This will print the REAL error to your terminal instead of crashing the build
    console.error("❌ CRITICAL: getHomeData() failed during build:", error);
  }
  
  return <HomeClient initialData={safeData} />;
}