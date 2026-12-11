import { NextResponse } from "next/server";
import { adminRoute } from "@/lib/api";
import { toCsv } from "@/lib/csv";
import { paiseToDecimalString } from "@/lib/money";
import { parseDonationQuery } from "@/lib/donation-query";
import { exportRows } from "@/services/donations";
import { writeAudit } from "@/services/audit";

export const dynamic = "force-dynamic";

export const GET = adminRoute({}, async ({ req, admin }) => {
  const { page: _p, limit: _l, ...filters } = parseDonationQuery(req.nextUrl.searchParams);
  void _p;
  void _l;
  const rows = await exportRows(filters);
  const csv = toCsv(
    [
      "Donation ID",
      "Submitted at",
      "Donor",
      "Anonymous",
      "Amount (INR)",
      "Transaction reference",
      "Status",
      "Message",
      "Verified by",
      "Verified at",
      "Rejection reason",
      "Refund reason",
      "Admin note",
    ],
    rows.map((d) => [
      d.donation_id,
      d.created_at,
      d.is_anonymous ? "Anonymous" : d.donor_name,
      d.is_anonymous ? "yes" : "no",
      paiseToDecimalString(d.amount_paise),
      d.transaction_reference,
      d.payment_status,
      d.message,
      d.verified_by_name,
      d.verified_at,
      d.rejection_reason,
      d.refund_reason,
      d.admin_note,
    ]),
  );
  await writeAudit({ admin_id: admin.id, action: "DONATIONS_EXPORTED", entity_type: "export", details: { rows: rows.length } });
  return new NextResponse("﻿" + csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="donations-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
});
