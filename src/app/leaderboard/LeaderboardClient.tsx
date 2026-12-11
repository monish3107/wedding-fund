"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { LeaderboardEntry, LeaderboardPage, PublicStats, RecentContribution } from "@/lib/types";
import { formatINR } from "@/lib/format";
import { RecentList } from "@/components/RecentList";

const REFRESH_MS = 20_000;
const PAGE_SIZE = 20;

interface Initial {
  stats: PublicStats | null;
  board: LeaderboardPage | null;
  recent: RecentContribution[];
}

async function getJson<T>(url: string): Promise<T | null> {
  try {
    const r = await fetch(url, { cache: "no-store" });
    const j = await r.json();
    return j?.success ? (j.data as T) : null;
  } catch {
    return null;
  }
}

export function LeaderboardClient({ initial, acceptingContributions }: { initial: Initial; acceptingContributions: boolean }) {
  const [stats, setStats] = useState(initial.stats);
  const [entries, setEntries] = useState<LeaderboardEntry[]>(initial.board?.entries ?? []);
  const [hasMore, setHasMore] = useState(initial.board?.has_more ?? false);
  const [recent, setRecent] = useState(initial.recent);
  const [loadedPages, setLoadedPages] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const pagesRef = useRef(1);
  pagesRef.current = loadedPages;

  const refresh = useCallback(async () => {
    // Re-fetch everything currently shown so ranks stay consistent while paging.
    const [s, b, r] = await Promise.all([
      getJson<PublicStats>("/api/stats"),
      getJson<LeaderboardPage>(`/api/leaderboard?page=1&limit=${PAGE_SIZE * pagesRef.current}`),
      getJson<RecentContribution[]>("/api/donations/recent?limit=10"),
    ]);
    if (s) setStats(s);
    if (b) {
      setEntries(b.entries);
      setHasMore(b.has_more);
    }
    if (r) setRecent(r);
  }, []);

  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, REFRESH_MS);
    const onVis = () => document.visibilityState === "visible" && void refresh();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [refresh]);

  async function loadMore() {
    setLoadingMore(true);
    const next = loadedPages + 1;
    const b = await getJson<LeaderboardPage>(`/api/leaderboard?page=${next}&limit=${PAGE_SIZE}`);
    if (b) {
      setEntries((prev) => [...prev, ...b.entries.filter((e) => !prev.some((p) => p.rank === e.rank))]);
      setHasMore(b.has_more);
      setLoadedPages(next);
    }
    setLoadingMore(false);
  }

  const top3 = entries.slice(0, 3);
  const rest = entries.slice(3);
  // Podium visual order: 2nd, 1st, 3rd
  const podium = [top3[1], top3[0], top3[2]].filter(Boolean) as LeaderboardEntry[];
  const medal: Record<number, { label: string; ring: string; height: string }> = {
    1: { label: "🥇", ring: "border-gold-500 bg-gold-300/30", height: "pt-8 pb-6" },
    2: { label: "🥈", ring: "border-slate-400 bg-slate-200/40", height: "pt-5 pb-4" },
    3: { label: "🥉", ring: "border-amber-700/60 bg-amber-200/30", height: "pt-4 pb-3" },
  };

  return (
    <div className="mt-8 space-y-8">
      {stats && (
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="Summary">
          {[
            ["Total raised", formatINR(stats.total_raised_paise)],
            ["Contributions", String(stats.verified_count)],
            ["Named contributors", String(stats.unique_named_contributors)],
            ["Anonymous gifts", String(stats.anonymous_count)],
          ].map(([label, value]) => (
            <div key={label} className="card p-4 text-center">
              <p className="font-serif text-2xl font-bold text-maroon">{value}</p>
              <p className="text-xs text-maroon-900/65">{label}</p>
            </div>
          ))}
        </section>
      )}

      {acceptingContributions && (
        <div className="text-center">
          <Link href="/contribute" className="btn-primary">
            Contribute to Our Journey
          </Link>
        </div>
      )}

      {entries.length === 0 ? (
        <p className="card p-8 text-center text-sm text-maroon-900/70">
          {stats && stats.anonymous_count > 0 ? "Our named contributors will appear here soon." : "No contributions yet — be the first! 💛"}
        </p>
      ) : (
        <>
          <section aria-label="Top contributors" className="grid grid-cols-3 items-end gap-2 sm:gap-4">
            {podium.map((e) => {
              const m = medal[e.rank];
              return (
                <div key={e.rank} className={`rounded-2xl border-2 px-2 text-center ${m.ring} ${m.height}`}>
                  <p className="text-3xl">{m.label}</p>
                  <p className="mt-1 break-words text-sm font-semibold sm:text-base">{e.donor_name}</p>
                  <p className="font-serif text-lg font-bold text-maroon sm:text-xl">{formatINR(e.total_paise)}</p>
                </div>
              );
            })}
          </section>

          {rest.length > 0 && (
            <section className="card overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-gold-300/25 text-left text-xs uppercase tracking-wider text-maroon-800">
                  <tr>
                    <th className="w-16 px-4 py-3">Rank</th>
                    <th className="px-4 py-3">Contributor</th>
                    <th className="px-4 py-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gold-300/40">
                  {rest.map((e) => (
                    <tr key={e.rank}>
                      <td className="px-4 py-3 font-semibold text-gold-600">{e.rank}</td>
                      <td className="break-words px-4 py-3">{e.donor_name}</td>
                      <td className="px-4 py-3 text-right font-semibold">{formatINR(e.total_paise)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}
          {hasMore && (
            <div className="text-center">
              <button type="button" onClick={loadMore} disabled={loadingMore} className="btn-outline">
                {loadingMore ? "Loading…" : "Load more"}
              </button>
            </div>
          )}
        </>
      )}

      <section className="card p-6">
        <h2 className="text-center font-serif text-2xl text-maroon">Recent Contributions</h2>
        <RecentList items={recent} />
      </section>
      <p className="text-center text-xs text-maroon-900/50">Updates automatically every 20 seconds.</p>
    </div>
  );
}
