import { publicRoute, ok } from "@/lib/api";
import { getPublicStats } from "@/services/leaderboard";

export const dynamic = "force-dynamic";

export const GET = publicRoute(async () => ok(await getPublicStats()));
