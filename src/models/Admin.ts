import { Schema, model, models, type Model, type Types } from "mongoose";
import type { AdminRole } from "@/lib/types";

export interface AdminDoc {
  _id: Types.ObjectId;
  name: string;
  email: string;
  password_hash: string;
  role: AdminRole;
  is_active: boolean;
  last_login_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

const AdminSchema = new Schema<AdminDoc>(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    password_hash: { type: String, required: true },
    role: { type: String, enum: ["super_admin", "admin"], default: "admin" },
    is_active: { type: Boolean, default: true },
    last_login_at: { type: Date, default: null },
  },
  { timestamps: { createdAt: "created_at", updatedAt: "updated_at" }, collection: "admins" },
);

AdminSchema.index({ email: 1 }, { unique: true });

export const Admin: Model<AdminDoc> =
  (models.Admin as Model<AdminDoc>) || model<AdminDoc>("Admin", AdminSchema);
