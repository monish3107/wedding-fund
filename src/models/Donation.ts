import { Schema, model, models, type Model, type Types } from "mongoose";
import type { PaymentStatus } from "@/lib/types";

export interface DonationDoc {
  _id: Types.ObjectId;
  donation_id: string;
  campaign_id: Types.ObjectId;
  donor_name: string | null;
  donor_name_normalized: string | null;
  /** Admin-assigned tag that keeps two same-named donors as separate leaderboard identities. */
  donor_identity: string | null;
  is_anonymous: boolean;
  amount_paise: number;
  message: string | null;
  message_public: boolean;
  transaction_reference: string;
  payment_method: "upi_qr";
  payment_status: PaymentStatus;
  admin_note: string | null;
  verified_by: Types.ObjectId | null;
  verified_at: Date | null;
  rejection_reason: string | null;
  refund_reason: string | null;
  refunded_at: Date | null;
  refunded_by: Types.ObjectId | null;
  idempotency_key: string | null;
  created_at: Date;
  updated_at: Date;
}

const DonationSchema = new Schema<DonationDoc>(
  {
    donation_id: { type: String, required: true },
    campaign_id: { type: Schema.Types.ObjectId, ref: "Campaign", required: true },
    donor_name: { type: String, default: null },
    donor_name_normalized: { type: String, default: null },
    donor_identity: { type: String, default: null },
    is_anonymous: { type: Boolean, required: true },
    amount_paise: { type: Number, required: true, validate: Number.isSafeInteger },
    message: { type: String, default: null },
    message_public: { type: Boolean, default: true },
    transaction_reference: { type: String, required: true },
    payment_method: { type: String, enum: ["upi_qr"], default: "upi_qr" },
    payment_status: {
      type: String,
      enum: ["pending", "verified", "rejected", "refunded"],
      default: "pending",
    },
    admin_note: { type: String, default: null },
    verified_by: { type: Schema.Types.ObjectId, ref: "Admin", default: null },
    verified_at: { type: Date, default: null },
    rejection_reason: { type: String, default: null },
    refund_reason: { type: String, default: null },
    refunded_at: { type: Date, default: null },
    refunded_by: { type: Schema.Types.ObjectId, ref: "Admin", default: null },
    idempotency_key: { type: String, default: null },
  },
  { timestamps: { createdAt: "created_at", updatedAt: "updated_at" }, collection: "donations" },
);

DonationSchema.index({ campaign_id: 1, payment_status: 1, created_at: -1 });
DonationSchema.index({ campaign_id: 1, is_anonymous: 1, payment_status: 1 });
DonationSchema.index({ campaign_id: 1, donor_name_normalized: 1, payment_status: 1 });
DonationSchema.index({ donation_id: 1 }, { unique: true });
DonationSchema.index(
  { campaign_id: 1, transaction_reference: 1 },
  { unique: true, partialFilterExpression: { transaction_reference: { $type: "string" } } },
);
DonationSchema.index(
  { idempotency_key: 1 },
  { unique: true, partialFilterExpression: { idempotency_key: { $type: "string" } } },
);

export const Donation: Model<DonationDoc> =
  (models.Donation as Model<DonationDoc>) || model<DonationDoc>("Donation", DonationSchema);
