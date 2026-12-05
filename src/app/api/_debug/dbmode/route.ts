import { DB_MODE, SUPABASE_URL } from "@/server/env";

export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json({
    mode: DB_MODE,
    urlLoaded: !!SUPABASE_URL,
    urlPrefix: SUPABASE_URL.slice(0, 30)
  });
}