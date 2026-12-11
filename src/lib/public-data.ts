import { getPublicCampaign } from "@/services/campaign";
import { getPublicStats, getRecentContributions, getLeaderboard } from "@/services/leaderboard";
import type { PublicCampaign, PublicStats, RecentContribution, LeaderboardPage } from "./types";

/** Server-component data loaders. Never throw: pages still render (with a notice) if the DB is unreachable. */
async function safe<T>(fn: () => Promise<T>): Promise<T | null> {
  try {
    return await fn();
  } catch (e) {
    console.error("Public data load failed:", e instanceof Error ? e.message : "unknown");
    return null;
  }
}

export async function loadHome(): Promise<{
  campaign: PublicCampaign | null;
  stats: PublicStats | null;
  recent: RecentContribution[];
}> {
  const [campaign, stats, recent] = await Promise.all([
    safe(getPublicCampaign),
    safe(getPublicStats),
    safe(() => getRecentContributions(8)),
  ]);
  return { campaign, stats, recent: recent ?? [] };
}

export async function loadLeaderboard(): Promise<{
  campaign: PublicCampaign | null;
  stats: PublicStats | null;
  board: LeaderboardPage | null;
  recent: RecentContribution[];
}> {
  const [campaign, stats, board, recent] = await Promise.all([
    safe(getPublicCampaign),
    safe(getPublicStats),
    safe(() => getLeaderboard(1, 20)),
    safe(() => getRecentContributions(10)),
  ]);
  return { campaign, stats, board, recent: recent ?? [] };
}

export async function loadCampaign(): Promise<PublicCampaign | null> {
  return safe(getPublicCampaign);
}
