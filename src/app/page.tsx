import { HomeClient } from "@/components/home/home-client";
import { getHomeData } from "@/server/home-data";

// Force dynamic rendering to prevent build-time Supabase fetch failures
export const dynamic = "force-dynamic";
export const revalidate = 0;
export const fetchCache = "force-no-store";

export default async function HomePage() {
  // Fetch data on the server. No "Loading catalog" flash.
  const data = await getHomeData();
  
  return <HomeClient initialData={data} />;
}