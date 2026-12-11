import { publicRoute, ok } from "@/lib/api";
import { getRecentContributions } from "@/services/leaderboard";

export const dynamic = "force-dynamic";

export const GET = publicRoute(async ({ req }) => {
  const limit = Number.parseInt(req.nextUrl.searchParams.get("limit") ?? "10", 10) || 10;
  return ok(await getRecentContributions(Math.min(Math.max(limit, 1), 10)));
});
