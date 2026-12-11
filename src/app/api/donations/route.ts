import { publicRoute, ok, readJson, assertSameOrigin } from "@/lib/api";
import { donationInputSchema } from "@/lib/validation";
import { clientKey, rateLimit } from "@/lib/rate-limit";
import { getCampaignDoc } from "@/services/campaign";
import { createDonation } from "@/services/donations";

export const dynamic = "force-dynamic";

export const POST = publicRoute(async ({ req }) => {
  assertSameOrigin(req);
  // Abuse control only: hashed address, short-lived buckets. Never used to identify donors.
  await rateLimit(`donate:${clientKey(req)}`, 10, 600);
  const input = donationInputSchema.parse(await readJson(req));
  const campaign = await getCampaignDoc();
  const created = await createDonation(input, campaign);
  return ok(
    created,
    "Thank you for being part of our journey! Your contribution has been submitted successfully. It will appear on the leaderboard once the payment is verified.",
    created.duplicate_request ? 200 : 201,
  );
});
