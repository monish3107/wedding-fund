import { Donation } from "@/models";
import { getCampaignDoc } from "./campaign";
import type { LeaderboardPage, PublicStats, RecentContribution } from "@/lib/types";
import type { Types } from "mongoose";

/**
 * Public numbers are computed ONLY from `verified` donations, entirely in MongoDB.
 * Pending, rejected and refunded rows are never matched.
 */
const verifiedMatch = (campaignId: Types.ObjectId | unknown) => ({ campaign_id: campaignId, payment_status: "verified" as const });

export async function getPublicStats(): Promise<PublicStats> {
  const campaign = await getCampaignDoc();
  const [agg] = await Donation.aggregate([
    { $match: verifiedMatch(campaign._id) },
    {
      $group: {
        _id: null,
        total: { $sum: "$amount_paise" },
        count: { $sum: 1 },
        anonymous: { $sum: { $cond: ["$is_anonymous", 1, 0] } },
        named_keys: {
          $addToSet: {
            $cond: [
              "$is_anonymous",
              "$$REMOVE",
              { n: "$donor_name_normalized", i: { $ifNull: ["$donor_identity", ""] } },
            ],
          },
        },
      },
    },
  ]);
  const total = agg?.total ?? 0;
  const target = campaign.target_amount_paise ?? null;
  return {
    total_raised_paise: total,
    verified_count: agg?.count ?? 0,
    unique_named_contributors: agg?.named_keys?.length ?? 0,
    anonymous_count: agg?.anonymous ?? 0,
    target_amount_paise: target,
    percent: target && target > 0 ? Math.min(100, Math.floor((total * 100) / target)) : null,
    target_reached: target ? total >= target : false,
  };
}

/**
 * Named donors only, grouped by normalized name (+ optional admin identity tag so same-name
 * people can be kept apart). Ranked by cumulative total desc. Ties: whoever reached that total
 * first (earliest time of their last verified donation) ranks higher; final tie-break is the name
 * so ordering is fully deterministic.
 */
export async function getLeaderboard(page = 1, limit = 20): Promise<LeaderboardPage> {
  const campaign = await getCampaignDoc();
  const skip = (page - 1) * limit;
  const [res] = await Donation.aggregate([
    { $match: { ...verifiedMatch(campaign._id), is_anonymous: false } },
    { $sort: { verified_at: 1, created_at: 1 } },
    {
      $group: {
        _id: { n: "$donor_name_normalized", i: { $ifNull: ["$donor_identity", ""] } },
        total: { $sum: "$amount_paise" },
        contributions: { $sum: 1 },
        reached_at: { $max: "$verified_at" },
        display: { $first: "$donor_name" },
      },
    },
    { $sort: { total: -1, reached_at: 1, "_id.n": 1, "_id.i": 1 } },
    {
      $facet: {
        entries: [{ $skip: skip }, { $limit: limit }],
        count: [{ $count: "n" }],
      },
    },
  ]);
  const total = res?.count?.[0]?.n ?? 0;
  const entries = (res?.entries ?? []).map(
    (e: { display: string; total: number; contributions: number }, idx: number) => ({
      rank: skip + idx + 1,
      donor_name: e.display,
      total_paise: e.total,
      contributions: e.contributions,
    }),
  );
  return { entries, total_entries: total, page, limit, has_more: skip + entries.length < total };
}

/** Latest verified contributions. Only public fields leave this function. */
export async function getRecentContributions(limit = 10): Promise<RecentContribution[]> {
  const campaign = await getCampaignDoc();
  const rows = await Donation.find(verifiedMatch(campaign._id))
    .sort({ verified_at: -1, _id: -1 })
    .limit(Math.min(Math.max(limit, 1), 50))
    .select("donor_name is_anonymous amount_paise message message_public verified_at")
    .lean();
  return rows.map((d) => ({
    id: String(d._id),
    donor_name: d.is_anonymous ? "Anonymous" : d.donor_name ?? "Guest",
    is_anonymous: d.is_anonymous,
    amount_paise: d.amount_paise,
    message: campaign.public_wishes && d.message_public && d.message ? d.message : null,
    verified_at: (d.verified_at ?? new Date()).toISOString(),
  }));
}
