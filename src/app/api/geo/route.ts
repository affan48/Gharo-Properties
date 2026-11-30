import { NextResponse } from "next/server";
import { getGeoLayers } from "@/lib/content";

/** Published map routes & zones (admin-managed) for client map components. */
export async function GET() {
  const layers = await getGeoLayers();
  return NextResponse.json(layers, { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600" } });
}
