import { Suspense } from "react";
import StageSection from "@/components/home/stage-section";
import HomeClient from "@/components/home/home-client";
import HomeSections from "@/components/home/home-sections";

export default function HomePage() {
  return (
    <>
<StageSection />
<Suspense fallback={null}>
  <HomeClient />
</Suspense>
<Suspense fallback={null}>
  <HomeSections />
</Suspense>
    </>
  );
}