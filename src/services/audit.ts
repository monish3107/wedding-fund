import mongoose, { type ClientSession, type Types } from "mongoose";
import { AuditLog } from "@/models";

export interface AuditInput {
  admin_id: Types.ObjectId | string | null;
  action: string;
  entity_type: "donation" | "campaign" | "admin" | "export" | "system";
  entity_id?: Types.ObjectId | string | null;
  details?: Record<string, unknown>;
}

export async function writeAudit(input: AuditInput, session?: ClientSession): Promise<void> {
  await AuditLog.create(
    [
      {
        admin_id: input.admin_id,
        action: input.action,
        entity_type: input.entity_type,
        entity_id: input.entity_id ?? null,
        details: input.details ?? {},
      },
    ],
    session ? { session } : {},
  );
}

/**
 * Run `fn` in a MongoDB transaction (Atlas replica set). On a standalone server that does not
 * support transactions (e.g. a bare local mongod) fall back to running without one; the guarded
 * conditional updates used by callers are still individually atomic.
 */
export async function atomically<T>(fn: (session: ClientSession | undefined) => Promise<T>): Promise<T> {
  const session = await mongoose.startSession();
  try {
    let result!: T;
    try {
      await session.withTransaction(async () => {
        result = await fn(session);
      });
      return result;
    } catch (e) {
      const err = e as { code?: number; message?: string };
      if (err?.code === 20 || /Transaction numbers are only allowed/i.test(err?.message ?? "")) {
        return await fn(undefined);
      }
      throw e;
    }
  } finally {
    await session.endSession();
  }
}
