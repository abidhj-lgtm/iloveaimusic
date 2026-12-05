"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Compass, PlusSquare, Library, Search, Bell, User } from "lucide-react";

const NAV_ITEMS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/discover", label: "Discover", icon: Compass },
  { href: "/create", label: "Create", icon: PlusSquare },
  { href: "/library", label: "Library", icon: Library },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="app-shell" style={{ display: "flex", minHeight: "100vh", background: "#06040d", color: "#fff" }}>
      {/* Left Nav */}
      <nav className="left-nav" style={{ width: "240px", flexShrink: 0, borderRight: "1px solid rgba(255,255,255,0.08)", padding: "24px 16px", display: "flex", flexDirection: "column", gap: "8px" }}>
        <div style={{ fontSize: "20px", fontWeight: 800, marginBottom: "32px", paddingLeft: "12px", background: "linear-gradient(135deg, #8b5cf6, #ec4899)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
          I Love AI Music
        </div>
        {NAV_ITEMS.map((item) => {
          const isActive = pathname === item.href;
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              style={{
                display: "flex", alignItems: "center", gap: "12px",
                padding: "10px 12px", borderRadius: "8px",
                textDecoration: "none", color: isActive ? "#fff" : "rgba(255,255,255,0.6)",
                background: isActive ? "rgba(255,255,255,0.1)" : "transparent",
                fontWeight: isActive ? 600 : 500, fontSize: "15px",
                transition: "background 150ms, color 150ms"
              }}
            >
              <Icon size={20} />
              {item.label}
            </Link>
          );
        })}
      </nav>

      {/* Main Content Area */}
      <main className="main-content" style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
        {/* Top Bar */}
        <header className="top-bar" style={{ height: "64px", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 32px", borderBottom: "1px solid rgba(255,255,255,0.08)", position: "sticky", top: 0, zIndex: 50, background: "rgba(6, 4, 13, 0.8)", backdropFilter: "blur(12px)" }}>
          <div className="search-bar" style={{ display: "flex", alignItems: "center", gap: "8px", background: "rgba(255,255,255,0.08)", borderRadius: "999px", padding: "8px 16px", width: "100%", maxWidth: "400px" }}>
            <Search size={18} style={{ color: "rgba(255,255,255,0.5)" }} />
            <input 
              type="text" 
              placeholder="Search tracks, artists, or moods..." 
              style={{ background: "transparent", border: "none", outline: "none", color: "#fff", width: "100%", fontSize: "14px" }}
            />
          </div>
          <div className="top-actions" style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <button style={{ background: "none", border: "none", color: "rgba(255,255,255,0.7)", cursor: "pointer" }} aria-label="Notifications">
              <Bell size={20} />
            </button>
            <button style={{ background: "none", border: "none", color: "rgba(255,255,255,0.7)", cursor: "pointer" }} aria-label="Profile">
              <User size={20} />
            </button>
          </div>
        </header>

        {/* Page Content */}
        <div className="page-content" style={{ flex: 1, padding: "0 32px 120px 32px", overflowY: "auto" }}>
          {children}
        </div>
      </main>
    </div>
  );
}