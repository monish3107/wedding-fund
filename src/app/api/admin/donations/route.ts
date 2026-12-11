import { adminRoute, ok } from "@/lib/api";
import { parseDonationQuery } from "@/lib/donation-query";
import { listDonations } from "@/services/donations";

export const dynamic = "force-dynamic";

export const GET = adminRoute({}, async ({ req }) => ok(await listDonations(parseDonationQuery(req.nextUrl.searchParams))));
