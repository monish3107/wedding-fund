import { publicRoute, ok } from "@/lib/api";
import { getLeaderboard } from "@/services/leaderboard";

export const dynamic = "force-dynamic";

export const GET = publicRoute(async ({ req }) => {
  const sp = req.nextUrl.searchParams;
  const page = Math.max(1, Number.parseInt(sp.get("page") ?? "1", 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(sp.get("limit") ?? "20", 10) || 20));
  return ok(await getLeaderboard(page, limit));
});
