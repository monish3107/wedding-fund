"use client";

import { useState } from "react";
import { apiCall } from "@/components/admin-client";
import { formatDateTime } from "@/lib/format";

interface A {
  id: string;
  name: string;
  email: string;
  role: "super_admin" | "admin";
  is_active: boolean;
  last_login_at: string | null;
}

export function UsersClient({ initial, selfId }: { initial: A[]; selfId: string }) {
  const [admins, setAdmins] = useState(initial);
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "admin" as A["role"] });
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const r = await apiCall<A>("/api/admin/users", "POST", form);
    setBusy(false);
    if (r.ok && r.data) {
      setAdmins((a) => [...a, r.data!]);
      setForm({ name: "", email: "", password: "", role: "admin" });
      setMsg({ type: "ok", text: "Admin created." });
    } else setMsg({ type: "err", text: r.error ?? "Failed" });
  }

  async function patch(id: string, body: Record<string, unknown>, okText: string) {
    const r = await apiCall<A>(`/api/admin/users/${id}`, "PATCH", body);
    if (r.ok && r.data) {
      setAdmins((a) => a.map((x) => (x.id === id ? r.data! : x)));
      setMsg({ type: "ok", text: okText });
    } else setMsg({ type: "err", text: r.error ?? "Failed" });
  }

  return (
    <div className="space-y-6">
      {msg && (
        <p role="status" className={`rounded-lg p-3 text-sm ${msg.type === "ok" ? "bg-emerald-50 text-emerald-900" : "bg-red-50 text-red-800"}`}>
          {msg.text}
        </p>
      )}
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-gold-300/25 text-left text-xs uppercase tracking-wider text-maroon-800">
            <tr>
              {["Name", "Email", "Role", "Status", "Last login", ""].map((h) => (
                <th key={h} className="px-3 py-3">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gold-300/40">
            {admins.map((a) => (
              <tr key={a.id}>
                <td className="px-3 py-3">{a.name}{a.id === selfId && " (you)"}</td>
                <td className="px-3 py-3">{a.email}</td>
                <td className="px-3 py-3">{a.role === "super_admin" ? "Super admin" : "Admin"}</td>
                <td className="px-3 py-3">{a.is_active ? "Active" : "Deactivated"}</td>
                <td className="px-3 py-3 text-xs">{formatDateTime(a.last_login_at)}</td>
                <td className="space-x-2 whitespace-nowrap px-3 py-3">
                  <button className="btn-outline btn-sm" onClick={() => patch(a.id, { is_active: !a.is_active }, a.is_active ? "Deactivated." : "Reactivated.")}>
                    {a.is_active ? "Deactivate" : "Reactivate"}
                  </button>
                  <button
                    className="btn-ghost btn-sm"
                    onClick={() => {
                      const pw = window.prompt(`New password for ${a.email} (min 10 characters):`);
                      if (pw) void patch(a.id, { password: pw }, "Password updated.");
                    }}
                  >
                    Reset password
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <form onSubmit={create} className="card space-y-4 p-5">
        <h2 className="font-serif text-xl text-maroon">Create admin</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="label" htmlFor="n">Name</label><input id="n" className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
          <div><label className="label" htmlFor="e">Email</label><input id="e" type="email" className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required /></div>
          <div><label className="label" htmlFor="p">Temporary password</label><input id="p" type="password" className="input" minLength={10} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} autoComplete="new-password" required /></div>
          <div>
            <label className="label" htmlFor="r">Role</label>
            <select id="r" className="input" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as A["role"] })}>
              <option value="admin">Admin (couple)</option>
              <option value="super_admin">Super admin</option>
            </select>
          </div>
        </div>
        <button className="btn-primary" disabled={busy}>{busy ? "Creating…" : "Create admin"}</button>
      </form>
    </div>
  );
}
