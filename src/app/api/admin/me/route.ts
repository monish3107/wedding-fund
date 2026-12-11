import { adminRoute, ok } from "@/lib/api";

export const dynamic = "force-dynamic";

export const GET = adminRoute({}, async ({ admin }) => ok(admin));
