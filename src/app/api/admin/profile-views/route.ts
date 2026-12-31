import { NextRequest } from "next/server";
import { resolveSession } from "@/server/session";
import { SUPABASE_URL, SUPABASE_KEY } from "@/server/env";
import { fail, ok, readSessionToken, serverError } from "@/server/http";
import { adminIdentity } from "@/server/store/admin";

export const dynamic = "force-dynamic";

const rest = () => `${SUPABASE_URL.replace(/\/+$/, "")}/rest/v1`;
function headers() {
  return {
    apikey: SUPABASE_KEY,
    Authorization: `Bearer ${SUPABASE_KEY}`,
    Accept: "application/json",
    "Content-Type": "application/json"
  };
}

async function rpc(fn: string, args: Record<string, unknown>): Promise<any> {
  try {
    const res = await fetch(`${rest()}/rpc/${fn}`, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify(args),
      cache: "no-store"
    });
    if (!res.ok) return null;
    const text = await res.text();
    return text ? JSON.parse(text) : null;
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  if (!SUPABASE_URL) return fail("Admin console needs Supabase mode.", 501, "mode");
  try {
    const viewer = await resolveSession(readSessionToken(req));
    const { profile } = await adminIdentity(viewer?.id ?? null);
    if (!profile) return fail("Staff access required.", 403, "forbidden");

    const rows = await rpc("get_profile_view_breakdown", {});
    return ok({ rows: rows ?? [] });
  } catch (err) {
    return serverError(err, "Could not load profile views.");
  }
}