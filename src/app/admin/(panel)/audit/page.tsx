import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/auth";
import { AuditClient } from "./AuditClient";

export const dynamic = "force-dynamic";

export default async function AuditPage() {
  const admin = (await getCurrentAdmin())!;
  if (admin.role !== "super_admin") redirect("/admin");
  return (
    <div className="space-y-4">
      <h1 className="font-serif text-3xl text-maroon">Audit log</h1>
      <AuditClient />
    </div>
  );
}
