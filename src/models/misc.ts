import { Schema, model, models, type Model } from "mongoose";

/** Sequence counters (donation ids). */
export interface CounterDoc {
  _id: string;
  seq: number;
}
const CounterSchema = new Schema<CounterDoc>({ _id: String, seq: { type: Number, default: 0 } }, { collection: "counters" });
export const Counter: Model<CounterDoc> =
  (models.Counter as Model<CounterDoc>) || model<CounterDoc>("Counter", CounterSchema);

/** Fixed-window rate limit buckets. TTL index removes expired buckets. Only a hash of the client address is stored. */
export interface RateLimitDoc {
  key: string;
  count: number;
  expires_at: Date;
}
const RateLimitSchema = new Schema<RateLimitDoc>(
  { key: { type: String, required: true }, count: { type: Number, default: 0 }, expires_at: { type: Date, required: true } },
  { collection: "rate_limits" },
);
RateLimitSchema.index({ key: 1 }, { unique: true });
RateLimitSchema.index({ expires_at: 1 }, { expireAfterSeconds: 0 });
export const RateLimit: Model<RateLimitDoc> =
  (models.RateLimit as Model<RateLimitDoc>) || model<RateLimitDoc>("RateLimit", RateLimitSchema);

/** Binary assets (the UPI QR image) so uploads work on Vercel's read-only filesystem without extra storage. */
export interface AssetDoc {
  key: string;
  content_type: string;
  data: Buffer;
  updated_at: Date;
}
const AssetSchema = new Schema<AssetDoc>(
  {
    key: { type: String, required: true, unique: true },
    content_type: { type: String, required: true },
    data: { type: Buffer, required: true },
    updated_at: { type: Date, default: Date.now },
  },
  { collection: "assets" },
);
export const Asset: Model<AssetDoc> =
  (models.Asset as Model<AssetDoc>) || model<AssetDoc>("Asset", AssetSchema);
