// src/app/page.tsx

import { HomeSections } from "@/components/home/home-sections";
import { getHomeData } from "@/server/home-data";

export const revalidate = 60;

export default async function HomePage() {
  const data = await getHomeData();
  return <HomeSections data={data} />;
}