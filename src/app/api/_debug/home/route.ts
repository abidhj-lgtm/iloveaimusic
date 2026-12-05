import { getHomeData } from "@/server/home-data";

export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json(await getHomeData());
}