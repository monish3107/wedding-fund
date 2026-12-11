import { getCurrentAdmin } from "@/lib/auth";
import { DonationsClient } from "./DonationsClient";

export const dynamic = "force-dynamic";

export default async function DonationsPage() {
  const admin = (await getCurrentAdmin())!;
  return (
    <div className="space-y-4">
      <h1 className="font-serif text-3xl text-maroon">Donations</h1>
      <DonationsClient role={admin.role} />
    </div>
  );
}
