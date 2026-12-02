import "server-only";
import { headers } from "next/headers";
import { adminIdentity } from "./store/admin";
import { resolveSession } from "./session";

type StaffRole = "admin" | "moderator";

/**
 * Authenticate staff by delegating to /api/admin/me — the same endpoint the
 * console gate uses — forwarding the caller's cookies. Falls back to direct
 * session resolution only if that delegation cannot be made.
 */
export async function staffRole(): Promise<StaffRole | null> {
  const h = await headers();
  const cookie = h.get("cookie") ?? "";

  /* 1 · Delegate to the proven endpoint. */
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (host && cookie) {
    const proto = (h.get("x-forwarded-proto") ?? (/^(localhost|127\.)/.test(host) ? "http" : "https")).split(",")[0].trim();
    const ua = h.get("user-agent");
    try {
      const res = await fetch(`${proto}://${host}/api/admin/me`, {
        headers: { cookie, accept: "application/json", ...(ua ? { "user-agent": ua } : {}) },
        cache: "no-store"
      });
      if (res.ok) {
        const me: any = await res.json();
        if (me?.ok === false || !me?.isAdmin) return null;
        return me.role === "admin" ? "admin" : "moderator";
      }
    } catch { /* fall through to direct resolution */ }
  }

  /* 2 · Fallback: resolve the session cookie directly. */
  if (!cookie) return null;
  const m = /(?:^|;\s*)session=([^;]+)/.exec(cookie);
  if (!m?.[1]) return null;
  let token = m[1];
  try { token = decodeURIComponent(token); } catch { /* keep raw */ }

  let profileId: string | null = null;
  try {
    const viewer: any = await resolveSession(token);
    profileId = viewer?.id ?? viewer?.profile?.id ?? viewer?.user?.id ?? null;
  } catch { /* token may already be a profile id */ }

  try {
    const { role } = await adminIdentity(profileId ?? token);
    return role === "admin" || role === "moderator" ? role : null;
  } catch {
    return null;
  }
}