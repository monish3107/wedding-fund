import { Donation, type DonationDoc } from "@/models";
import { getCampaignDoc } from "./campaign";
import { getLeaderboard, getPublicStats } from "./leaderboard";
import { toAdminDonation } from "./donations";

export async function getAdminStats() {
  const campaign = await getCampaignDoc();
  const [byStatus, pub, top, recent, pending] = await Promise.all([
    Donation.aggregate([
      { $match: { campaign_id: campaign._id } },
      { $group: { _id: "$payment_status", count: { $sum: 1 }, amount: { $sum: "$amount_paise" } } },
    ]),
    getPublicStats(),
    getLeaderboard(1, 5),
    Donation.find({ campaign_id: campaign._id }).sort({ created_at: -1 }).limit(8).lean<DonationDoc[]>(),
    Donation.find({ campaign_id: campaign._id, payment_status: "pending" }).sort({ created_at: 1 }).limit(10).lean<DonationDoc[]>(),
  ]);
  const count = (s: string) => byStatus.find((r) => r._id === s)?.count ?? 0;
  return {
    total_raised_paise: pub.total_raised_paise,
    verified_count: count("verified"),
    pending_count: count("pending"),
    rejected_count: count("rejected"),
    refunded_count: count("refunded"),
    unique_named_contributors: pub.unique_named_contributors,
    anonymous_count: pub.anonymous_count,
    target_amount_paise: pub.target_amount_paise,
    percent: pub.percent,
    top_contributors: top.entries,
    recent: recent.map((d) => toAdminDonation(d, null)),
    pending_queue: pending.map((d) => toAdminDonation(d, null)),
  };
}
