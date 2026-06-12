import { PublicLanding } from "@/components/PublicLanding";
import { getPublicSiteConfig } from "@/lib/site-config";

export const dynamic = "force-dynamic";

export default async function Home() {
  return <PublicLanding config={await getPublicSiteConfig()} />;
}
