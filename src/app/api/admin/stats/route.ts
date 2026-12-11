import { adminRoute, ok } from "@/lib/api";
import { getAdminStats } from "@/services/admin-stats";

export const dynamic = "force-dynamic";

export const GET = adminRoute({}, async () => ok(await getAdminStats()));
