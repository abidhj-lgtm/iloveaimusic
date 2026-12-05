"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Compass, PlusCircle, Library } from "lucide-react";

const TABS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/discover", label: "Discover", icon: Compass },
  { href: "/create", label: "Create", icon: PlusCircle },
  { href: "/library", label: "Library", icon: Library },
];

export function MobileBottomNav() {
  const pathname = usePathname();

  return (
    <nav
      className="mobile-bottom-nav"
      style={{
        position: "fixed",
        bottom: 0,
        left: 0,
        right: 0,
        height: "64px",
        background: "rgba(6, 4, 13, 0.95)",
        backdropFilter: "blur(12px)",
        borderTop: "1px solid rgba(255,255,255,0.08)",
        display: "flex",
        justifyContent: "space-around",
        alignItems: "center",
        zIndex: 40, // Below the player dock (z-50), above content (z-10)
        paddingBottom: "env(safe-area-inset-bottom)", // iOS home indicator safe area
      }}
    >
      {TABS.map((tab) => {
        const isActive = pathname === tab.href;
        const Icon = tab.icon;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "4px",
              textDecoration: "none",
              color: isActive ? "#fff" : "rgba(255,255,255,0.5)",
              fontSize: "10px",
              fontWeight: isActive ? 600 : 500,
              transition: "color 150ms",
            }}
          >
            <Icon size={22} strokeWidth={isActive ? 2.5 : 2} />
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}