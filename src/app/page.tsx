import { HomeClient } from "@/components/home/home-client";
import { getHomeData } from "@/server/home-data";

// 1. Next.js Caching Strategy: Rebuild the homepage cache every 60 seconds
// This turns a 2-second server render into a 50ms cache hit for returning visitors.
export const revalidate = 60;

export default async function HomePage() {
  // Fetch data on the server.
  const data = await getHomeData();
  
  return <HomeClient initialData={data} />;
}