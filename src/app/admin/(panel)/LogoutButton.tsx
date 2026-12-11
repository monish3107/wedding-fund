"use client";

import { apiCall } from "@/components/admin-client";

export function LogoutButton() {
  return (
    <button
      type="button"
      className="rounded-full border border-gold-300/60 px-3 py-1.5 hover:bg-white/10"
      onClick={async () => {
        await apiCall("/api/admin/logout", "POST");
        window.location.href = "/admin/login";
      }}
    >
      Sign out
    </button>
  );
}
