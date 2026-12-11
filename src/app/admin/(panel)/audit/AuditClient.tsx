"use client";

import { useEffect, useState } from "react";
import { apiCall } from "@/components/admin-client";
import { formatDateTime } from "@/lib/format";

interface Row {
  id: string;
  admin_name: string;
  action: string;
  entity_type: string;
  details: Record<string, unknown>;
  created_at: string;
}

export function AuditClient() {
  const [rows, setRows] = useState<Row[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const limit = 50;

  useEffect(() => {
    void (async () => {
      const r = await apiCall<{ items: Row[]; total: number }>(`/api/admin/audit-logs?page=${page}&limit=${limit}`);
      if (r.ok && r.data) {
        setRows(r.data.items);
        setTotal(r.data.total);
        setError(null);
      } else setError(r.error ?? "Failed to load");
    })();
  }, [page]);

  const pages = Math.max(1, Math.ceil(total / limit));
  return (
    <>
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-gold-300/25 text-left text-xs uppercase tracking-wider text-maroon-800">
            <tr><th className="px-3 py-3">When</th><th className="px-3 py-3">Admin</th><th className="px-3 py-3">Action</th><th className="px-3 py-3">Details</th></tr>
          </thead>
          <tbody className="divide-y divide-gold-300/40">
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="whitespace-nowrap px-3 py-3 text-xs">{formatDateTime(r.created_at)}</td>
                <td className="px-3 py-3">{r.admin_name}</td>
                <td className="px-3 py-3 font-mono text-xs">{r.action}</td>
                <td className="break-all px-3 py-3 font-mono text-xs text-maroon-900/70">{JSON.stringify(r.details)}</td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={4} className="px-3 py-8 text-center text-maroon-900/60">No entries.</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-end gap-2 text-sm">
        <button className="btn-ghost btn-sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>← Prev</button>
        <span>Page {page} of {pages}</span>
        <button className="btn-ghost btn-sm" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>Next →</button>
      </div>
    </>
  );
}
