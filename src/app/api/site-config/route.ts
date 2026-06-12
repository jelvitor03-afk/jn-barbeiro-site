import { NextResponse } from "next/server";

import { getPublicSiteConfig } from "@/lib/site-config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ config: await getPublicSiteConfig() });
}
