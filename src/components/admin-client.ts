"use client";

export interface ApiResult<T> {
  ok: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export async function apiCall<T = unknown>(url: string, method = "GET", body?: unknown): Promise<ApiResult<T>> {
  try {
    const res = await fetch(url, {
      method,
      headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      cache: "no-store",
    });
    const json = await res.json().catch(() => null);
    if (res.status === 401 && !url.includes("/login")) {
      window.location.href = "/admin/login";
    }
    if (!res.ok || !json?.success) return { ok: false, error: json?.error ?? "Request failed" };
    return { ok: true, data: json.data as T, message: json.message };
  } catch {
    return { ok: false, error: "Network error. Please try again." };
  }
}

export const statusStyles: Record<string, string> = {
  pending: "bg-amber-100 text-amber-900",
  verified: "bg-emerald-100 text-emerald-900",
  rejected: "bg-red-100 text-red-900",
  refunded: "bg-slate-200 text-slate-800",
};
