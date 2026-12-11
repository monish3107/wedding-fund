import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentAdmin } from "@/lib/auth";
import { LogoutButton } from "./LogoutButton";

export const dynamic = "force-dynamic";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/admin/login");

  const links = [
    { href: "/admin", label: "Overview" },
    { href: "/admin/donations", label: "Donations" },
    { href: "/admin/settings", label: "Settings" },
    ...(admin.role === "super_admin"
      ? [
          { href: "/admin/users", label: "Admins" },
          { href: "/admin/audit", label: "Audit log" },
        ]
      : []),
  ];

  return (
    <div className="min-h-screen">
      <header className="border-b border-gold-300/60 bg-maroon-900 text-ivory-100">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-3">
          <nav className="flex flex-wrap items-center gap-1 text-sm">
            <span className="mr-3 font-serif text-lg font-semibold text-gold-300">Admin</span>
            {links.map((l) => (
              <Link key={l.href} href={l.href} className="rounded-full px-3 py-2 hover:bg-white/10">
                {l.label}
              </Link>
            ))}
            <Link href="/" className="rounded-full px-3 py-2 text-gold-300 hover:bg-white/10" target="_blank">
              View site ↗
            </Link>
          </nav>
          <div className="flex items-center gap-3 text-xs">
            <span>
              {admin.name} · {admin.role === "super_admin" ? "Super admin" : "Admin"}
            </span>
            <LogoutButton />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
    </div>
  );
}
