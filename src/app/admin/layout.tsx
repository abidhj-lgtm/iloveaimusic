import type { Metadata } from "next";
import "./admin.css";

export const metadata: Metadata = {
  title: "Backstage",
  description: "Staff backstage for I Love AI Music.",
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } }
};

/* Hides the public site shell only while an /admin route is mounted.
   When you navigate away, this layout unmounts and the public shell returns. */
const ADMIN_ISOLATION_CSS = `
  .header, .sidebar, .tabbar, .pbar, .scene { display: none !important; }
  .main { margin: 0 !important; padding: 0 !important; min-height: 0 !important; }
`;

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="adm-root">
      <style dangerouslySetInnerHTML={{ __html: ADMIN_ISOLATION_CSS }} />
      {children}
    </div>
  );
}