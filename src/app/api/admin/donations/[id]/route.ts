import { adminRoute, ok } from "@/lib/api";
import { getDonation } from "@/services/donations";

export const dynamic = "force-dynamic";

export const GET = adminRoute<{ id: string }>({}, async ({ params }) => ok(await getDonation(params.id)));
