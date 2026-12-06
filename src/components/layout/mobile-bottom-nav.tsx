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
        bottom: "0px",
        left: "0px",
        right: "0px",
        height: "64px",
        backgroundColor: "rgba(6, 4, 13, 0.95)",
        backdropFilter: "blur(12px)",
        borderTop: "1px solid rgba(255,255,255,0.08)",
        display: "flex",
        justifyContent: "center", // Centers the group of icons together
        alignItems: "center",
        gap: "72px", // Controls the horizontal space BETWEEN the icons
        zIndex: 40,
        paddingBottom: "env(safe-area-inset-bottom)",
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
              justifyContent: "center",
              gap: "2px", // Vertical gap between the icon and its text label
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