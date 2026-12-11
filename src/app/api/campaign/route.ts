import { publicRoute, ok } from "@/lib/api";
import { getPublicCampaign } from "@/services/campaign";

export const dynamic = "force-dynamic";

export const GET = publicRoute(async () => ok(await getPublicCampaign()));
