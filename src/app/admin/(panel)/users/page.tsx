import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/auth";
import { listAdmins, publicAdmin } from "@/services/admins";
import { UsersClient } from "./UsersClient";

export const dynamic = "force-dynamic";

export default async function UsersPage() {
  const admin = (await getCurrentAdmin())!;
  if (admin.role !== "super_admin") redirect("/admin");
  const admins = (await listAdmins()).map(publicAdmin);
  return (
    <div className="space-y-4">
      <h1 className="font-serif text-3xl text-maroon">Admin accounts</h1>
      <UsersClient initial={admins} selfId={admin.id} />
    </div>
  );
}
