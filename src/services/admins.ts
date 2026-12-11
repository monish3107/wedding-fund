import bcrypt from "bcryptjs";
import { Types } from "mongoose";
import { Admin, type AdminDoc } from "@/models";
import { AppError } from "@/lib/errors";
import type { AdminRole, AdminSession } from "@/lib/types";
import { writeAudit } from "./audit";

const COST = 12;
// Pre-computed hash so login timing does not reveal whether an email exists.
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", COST);

export const hashPassword = (p: string) => bcrypt.hash(p, COST);

const isDup = (e: unknown) => (e as { code?: number })?.code === 11000;

export function publicAdmin(a: AdminDoc) {
  return {
    id: String(a._id),
    name: a.name,
    email: a.email,
    role: a.role,
    is_active: a.is_active,
    last_login_at: a.last_login_at ? a.last_login_at.toISOString() : null,
    created_at: a.created_at.toISOString(),
  };
}

export async function authenticate(email: string, password: string): Promise<AdminDoc> {
  const admin = await Admin.findOne({ email }).lean<AdminDoc>();
  const ok = await bcrypt.compare(password, admin?.password_hash ?? DUMMY_HASH);
  if (!admin || !ok || !admin.is_active) throw new AppError("Invalid email or password", 401);
  await Admin.updateOne({ _id: admin._id }, { $set: { last_login_at: new Date() } });
  return admin;
}

export async function createAdmin(
  input: { name: string; email: string; password: string; role: AdminRole },
  actorId: string | null,
): Promise<AdminDoc> {
  try {
    const created = await Admin.create({
      name: input.name,
      email: input.email,
      password_hash: await hashPassword(input.password),
      role: input.role,
    });
    await writeAudit({
      admin_id: actorId ?? created._id,
      action: "ADMIN_CREATED",
      entity_type: "admin",
      entity_id: created._id,
      details: { email: input.email, role: input.role, bootstrap: actorId === null },
    });
    return created.toObject();
  } catch (e) {
    if (isDup(e)) throw new AppError("An admin with this email already exists", 409);
    throw e;
  }
}

/** Only an existing super admin may change admins. The last active super admin can never be demoted or deactivated. */
export async function updateAdmin(
  id: string,
  patch: { name?: string; is_active?: boolean; role?: AdminRole; password?: string },
  actor: AdminSession,
): Promise<AdminDoc> {
  if (actor.role !== "super_admin") throw new AppError("Only a super admin can manage admin accounts", 403);
  if (!Types.ObjectId.isValid(id)) throw new AppError("Admin not found", 404);
  const target = await Admin.findById(id).lean<AdminDoc>();
  if (!target) throw new AppError("Admin not found", 404);

  const demoting = target.role === "super_admin" && patch.role === "admin";
  const deactivating = target.is_active && patch.is_active === false;
  if (target.role === "super_admin" && (demoting || deactivating)) {
    const others = await Admin.countDocuments({ role: "super_admin", is_active: true, _id: { $ne: target._id } });
    if (others === 0) throw new AppError("You cannot demote or deactivate the last active super admin", 409);
  }

  const set: Record<string, unknown> = {};
  if (patch.name !== undefined) set.name = patch.name;
  if (patch.is_active !== undefined) set.is_active = patch.is_active;
  if (patch.role !== undefined) set.role = patch.role;
  if (patch.password !== undefined) set.password_hash = await hashPassword(patch.password);
  const updated = await Admin.findByIdAndUpdate(id, { $set: set }, { new: true }).lean<AdminDoc>();
  await writeAudit({
    admin_id: actor.id,
    action: "ADMIN_UPDATED",
    entity_type: "admin",
    entity_id: id,
    details: { fields: Object.keys(set).map((k) => (k === "password_hash" ? "password" : k)), role: patch.role, is_active: patch.is_active },
  });
  return updated!;
}

export async function listAdmins(): Promise<AdminDoc[]> {
  return Admin.find({}).sort({ created_at: 1 }).lean<AdminDoc[]>();
}
