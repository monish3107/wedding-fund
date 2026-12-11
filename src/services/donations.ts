import { Types, type ClientSession, type FilterQuery } from "mongoose";
import { Counter, Donation, Admin, type DonationDoc } from "@/models";
import { AppError } from "@/lib/errors";
import { normalizeName, escapeRegex } from "@/lib/text";
import type { DonationInput } from "@/lib/validation";
import type { AdminDonation, AdminRole, PaymentStatus } from "@/lib/types";
import { atomically, writeAudit } from "./audit";
import type { CampaignDoc } from "@/models";

const isDup = (e: unknown) => (e as { code?: number })?.code === 11000;

async function nextDonationId(): Promise<string> {
  const year = new Date().getFullYear();
  const c = await Counter.findOneAndUpdate({ _id: `donation-${year}` }, { $inc: { seq: 1 } }, { upsert: true, new: true }).lean();
  return `DON-${year}-${String(c!.seq).padStart(6, "0")}`;
}

export interface CreatedDonation {
  donation_id: string;
  amount_paise: number;
  is_anonymous: boolean;
  payment_status: PaymentStatus;
  duplicate_request: boolean;
}

/**
 * Create a PENDING donation. Status is always server-assigned; nothing the client sends can verify it.
 * Idempotent on `idempotency_key` so double-clicks / network retries return the original donation.
 */
export async function createDonation(input: DonationInput, campaign: CampaignDoc): Promise<CreatedDonation> {
  if (!campaign.is_active || !campaign.contributions_enabled) {
    throw new AppError("Contributions are currently closed.", 403);
  }
  if (input.amount_paise < campaign.min_amount_paise || input.amount_paise > campaign.max_amount_paise) {
    throw new AppError(
      `Amount must be between ₹${campaign.min_amount_paise / 100} and ₹${campaign.max_amount_paise / 100}`,
      400,
    );
  }

  const existingByKey = await Donation.findOne({ idempotency_key: input.idempotency_key }).lean();
  if (existingByKey) return summarize(existingByKey, true);

  const base = {
    campaign_id: campaign._id as Types.ObjectId,
    donor_name: input.is_anonymous ? null : input.donor_name,
    donor_name_normalized: input.is_anonymous ? null : normalizeName(input.donor_name!),
    is_anonymous: input.is_anonymous,
    amount_paise: input.amount_paise,
    message: input.message,
    message_public: input.message_public,
    transaction_reference: input.transaction_reference,
    payment_method: "upi_qr" as const,
    payment_status: "pending" as const,
    idempotency_key: input.idempotency_key,
  };

  for (let attempt = 0; attempt < 3; attempt++) {
    const donation_id = await nextDonationId();
    try {
      const created = await Donation.create({ ...base, donation_id });
      return summarize(created.toObject(), false);
    } catch (e) {
      if (!isDup(e)) throw e;
      const msg = JSON.stringify((e as { keyPattern?: unknown }).keyPattern ?? {});
      if (msg.includes("transaction_reference")) {
        throw new AppError("This transaction reference has already been submitted.", 409);
      }
      if (msg.includes("idempotency_key")) {
        const again = await Donation.findOne({ idempotency_key: input.idempotency_key }).lean();
        if (again) return summarize(again, true);
      }
      // donation_id collision: retry with a fresh id
    }
  }
  throw new AppError("Could not save your contribution. Please try again.", 500);
}

function summarize(d: Pick<DonationDoc, "donation_id" | "amount_paise" | "is_anonymous" | "payment_status">, dup: boolean): CreatedDonation {
  return {
    donation_id: d.donation_id,
    amount_paise: d.amount_paise,
    is_anonymous: d.is_anonymous,
    payment_status: d.payment_status,
    duplicate_request: dup,
  };
}

// ───────────────────────── Verification workflow ─────────────────────────

export interface TransitionResult {
  donation: AdminDonation;
  changed: boolean;
}

async function load(id: string): Promise<DonationDoc> {
  if (!Types.ObjectId.isValid(id)) throw new AppError("Donation not found", 404);
  const d = await Donation.findById(id).lean<DonationDoc>();
  if (!d) throw new AppError("Donation not found", 404);
  return d;
}

/**
 * Approve: pending -> verified. The status guard is part of the update filter, so two admins
 * approving at once result in exactly one transition; the loser sees a no-op (idempotent).
 * A rejected donation can only be re-approved by a super admin (correction), and is audited.
 */
export async function approveDonation(id: string, admin: { id: string; role: AdminRole }): Promise<TransitionResult> {
  const current = await load(id);
  if (current.payment_status === "verified") return { donation: await view(current), changed: false };
  const allowedFrom: PaymentStatus[] = admin.role === "super_admin" ? ["pending", "rejected"] : ["pending"];
  if (!allowedFrom.includes(current.payment_status)) {
    throw new AppError(
      current.payment_status === "rejected"
        ? "This donation was rejected. Only a super admin can re-approve it."
        : `A ${current.payment_status} donation cannot be approved.`,
      409,
    );
  }
  const changed = await atomically(async (session) => {
    const res = await Donation.findOneAndUpdate(
      { _id: current._id, payment_status: { $in: allowedFrom } },
      {
        $set: {
          payment_status: "verified",
          verified_by: new Types.ObjectId(admin.id),
          verified_at: new Date(),
          rejection_reason: null,
        },
      },
      { new: true, session },
    ).lean();
    if (!res) return false;
    await writeAudit(
      {
        admin_id: admin.id,
        action: "DONATION_APPROVED",
        entity_type: "donation",
        entity_id: current._id,
        details: { donation_id: current.donation_id, previous_status: current.payment_status, new_status: "verified", amount_paise: current.amount_paise },
      },
      session,
    );
    return true;
  });
  return { donation: await view(await load(id)), changed };
}

export async function rejectDonation(id: string, reason: string, admin: { id: string }): Promise<TransitionResult> {
  const current = await load(id);
  if (current.payment_status === "rejected") return { donation: await view(current), changed: false };
  if (current.payment_status !== "pending") {
    throw new AppError(`A ${current.payment_status} donation cannot be rejected. Use refund for verified donations.`, 409);
  }
  const changed = await atomically(async (session) => {
    const res = await Donation.findOneAndUpdate(
      { _id: current._id, payment_status: "pending" },
      {
        $set: {
          payment_status: "rejected",
          verified_by: new Types.ObjectId(admin.id),
          verified_at: new Date(),
          rejection_reason: reason,
        },
      },
      { new: true, session },
    ).lean();
    if (!res) return false;
    await writeAudit(
      {
        admin_id: admin.id,
        action: "DONATION_REJECTED",
        entity_type: "donation",
        entity_id: current._id,
        details: { donation_id: current.donation_id, previous_status: "pending", new_status: "rejected", reason },
      },
      session,
    );
    return true;
  });
  return { donation: await view(await load(id)), changed };
}

export async function refundDonation(id: string, reason: string, admin: { id: string }): Promise<TransitionResult> {
  const current = await load(id);
  if (current.payment_status === "refunded") return { donation: await view(current), changed: false };
  if (current.payment_status !== "verified") throw new AppError("Only verified donations can be marked refunded.", 409);
  const changed = await atomically(async (session) => {
    const res = await Donation.findOneAndUpdate(
      { _id: current._id, payment_status: "verified" },
      {
        $set: {
          payment_status: "refunded",
          refund_reason: reason,
          refunded_at: new Date(),
          refunded_by: new Types.ObjectId(admin.id),
        },
      },
      { new: true, session },
    ).lean();
    if (!res) return false;
    await writeAudit(
      {
        admin_id: admin.id,
        action: "DONATION_REFUNDED",
        entity_type: "donation",
        entity_id: current._id,
        details: { donation_id: current.donation_id, previous_status: "verified", new_status: "refunded", reason, amount_paise: current.amount_paise },
      },
      session,
    );
    return true;
  });
  return { donation: await view(await load(id)), changed };
}

export async function updateNote(id: string, note: string | null, admin: { id: string }): Promise<AdminDonation> {
  const current = await load(id);
  await Donation.updateOne({ _id: current._id }, { $set: { admin_note: note || null } });
  await writeAudit({
    admin_id: admin.id,
    action: "DONATION_NOTE_UPDATED",
    entity_type: "donation",
    entity_id: current._id,
    details: { donation_id: current.donation_id },
  });
  return view(await load(id));
}

/**
 * Keep two different people who share a name as separate leaderboard entries by giving each
 * donation an admin-chosen identity tag (e.g. "Rahul Sharma - cousin"). Named donations only.
 */
export async function setDonorIdentity(id: string, identity: string | null, admin: { id: string }): Promise<AdminDonation> {
  const current = await load(id);
  if (current.is_anonymous) throw new AppError("Anonymous donations have no donor identity.", 400);
  await Donation.updateOne({ _id: current._id }, { $set: { donor_identity: identity } });
  await writeAudit({
    admin_id: admin.id,
    action: "DONOR_IDENTITY_SET",
    entity_type: "donation",
    entity_id: current._id,
    details: { donation_id: current.donation_id, previous: current.donor_identity, new: identity },
  });
  return view(await load(id));
}

// ───────────────────────── Admin reads ─────────────────────────

export async function view(d: DonationDoc): Promise<AdminDonation> {
  let verifiedByName: string | null = null;
  if (d.verified_by) {
    const a = await Admin.findById(d.verified_by).select("name").lean();
    verifiedByName = a?.name ?? null;
  }
  return toAdminDonation(d, verifiedByName);
}

export function toAdminDonation(d: DonationDoc, verifiedByName: string | null): AdminDonation {
  return {
    id: String(d._id),
    donation_id: d.donation_id,
    donor_name: d.donor_name,
    donor_identity: d.donor_identity,
    is_anonymous: d.is_anonymous,
    amount_paise: d.amount_paise,
    message: d.message,
    message_public: d.message_public,
    transaction_reference: d.transaction_reference,
    payment_status: d.payment_status,
    admin_note: d.admin_note,
    rejection_reason: d.rejection_reason,
    refund_reason: d.refund_reason,
    verified_by_name: verifiedByName,
    verified_at: d.verified_at ? d.verified_at.toISOString() : null,
    created_at: d.created_at.toISOString(),
  };
}

export async function getDonation(id: string): Promise<AdminDonation> {
  return view(await load(id));
}

export interface DonationQuery {
  status?: PaymentStatus;
  from?: Date;
  to?: Date;
  kind?: "named" | "anonymous";
  minPaise?: number;
  maxPaise?: number;
  q?: string;
  page: number;
  limit: number;
}

export function buildDonationFilter(q: Omit<DonationQuery, "page" | "limit">): FilterQuery<DonationDoc> {
  const f: FilterQuery<DonationDoc> = {};
  if (q.status) f.payment_status = q.status;
  if (q.kind) f.is_anonymous = q.kind === "anonymous";
  if (q.from || q.to) f.created_at = { ...(q.from ? { $gte: q.from } : {}), ...(q.to ? { $lte: q.to } : {}) };
  if (q.minPaise !== undefined || q.maxPaise !== undefined) {
    f.amount_paise = { ...(q.minPaise !== undefined ? { $gte: q.minPaise } : {}), ...(q.maxPaise !== undefined ? { $lte: q.maxPaise } : {}) };
  }
  const term = q.q?.trim();
  if (term) {
    const rx = new RegExp(escapeRegex(term.slice(0, 80)), "i");
    f.$or = [{ donation_id: rx }, { donor_name: rx }, { transaction_reference: rx }];
  }
  return f;
}

export async function listDonations(q: DonationQuery) {
  const filter = buildDonationFilter(q);
  const [rows, total] = await Promise.all([
    Donation.find(filter)
      .sort({ created_at: -1, _id: -1 })
      .skip((q.page - 1) * q.limit)
      .limit(q.limit)
      .lean<DonationDoc[]>(),
    Donation.countDocuments(filter),
  ]);
  const ids = [...new Set(rows.map((r) => r.verified_by).filter(Boolean).map(String))];
  const admins = ids.length ? await Admin.find({ _id: { $in: ids } }).select("name").lean() : [];
  const names = new Map(admins.map((a) => [String(a._id), a.name]));
  return {
    items: rows.map((r) => toAdminDonation(r, r.verified_by ? names.get(String(r.verified_by)) ?? null : null)),
    total,
    page: q.page,
    limit: q.limit,
  };
}

export async function exportRows(q: Omit<DonationQuery, "page" | "limit">): Promise<AdminDonation[]> {
  const rows = await Donation.find(buildDonationFilter(q)).sort({ created_at: -1 }).limit(50000).lean<DonationDoc[]>();
  const ids = [...new Set(rows.map((r) => r.verified_by).filter(Boolean).map(String))];
  const admins = ids.length ? await Admin.find({ _id: { $in: ids } }).select("name").lean() : [];
  const names = new Map(admins.map((a) => [String(a._id), a.name]));
  return rows.map((r) => toAdminDonation(r, r.verified_by ? names.get(String(r.verified_by)) ?? null : null));
}
