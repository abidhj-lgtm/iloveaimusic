"use client";

import { useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";

export function AutoNavigateOnAutoplay() {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    const onNext = (e: Event) => {
      const d = (e as CustomEvent<{ handle: string; slug: string }>).detail;
      if (!d?.handle || !d?.slug) return;
      const href = `/${d.handle}/${d.slug}`;
      if (pathname === href) return;
      if (pathname?.startsWith("/admin")) return;
      router.push(href);
    };
    window.addEventListener("iloveai:autoplay-next", onNext);
    return () => window.removeEventListener("iloveai:autoplay-next", onNext);
  }, [router, pathname]);

  return null;
}