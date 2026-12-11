import { createHash } from "node:crypto";
import { AppError } from "./errors";
import { RateLimit } from "@/models";

/** Hash the client address so no raw IP is stored. Used only for abuse control, never for identity. */
export function clientKey(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = fwd || req.headers.get("x-real-ip") || "unknown";
  return createHash("sha256").update(ip + (process.env.AUTH_SECRET ?? "")).digest("hex").slice(0, 24);
}

/** Fixed-window counter in MongoDB (works across serverless instances). Throws 429 when over the limit. */
export async function rateLimit(bucket: string, limit: number, windowSeconds: number): Promise<void> {
  const now = Date.now();
  const windowId = Math.floor(now / (windowSeconds * 1000));
  const key = `${bucket}:${windowId}`;
  const doc = await RateLimit.findOneAndUpdate(
    { key },
    { $inc: { count: 1 }, $setOnInsert: { expires_at: new Date((windowId + 1) * windowSeconds * 1000 + 60_000) } },
    { upsert: true, new: true },
  ).lean();
  if (doc && doc.count > limit) {
    throw new AppError("Too many requests. Please try again in a few minutes.", 429);
  }
}
