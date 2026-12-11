import { Schema, model, models, type Model, type Types } from "mongoose";

export interface AuditLogDoc {
  _id: Types.ObjectId;
  admin_id: Types.ObjectId | null;
  action: string;
  entity_type: string;
  entity_id: Types.ObjectId | null;
  details: Record<string, unknown>;
  created_at: Date;
}

const AuditLogSchema = new Schema<AuditLogDoc>(
  {
    admin_id: { type: Schema.Types.ObjectId, ref: "Admin", default: null },
    action: { type: String, required: true },
    entity_type: { type: String, required: true },
    entity_id: { type: Schema.Types.ObjectId, default: null },
    details: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: { createdAt: "created_at", updatedAt: false }, collection: "audit_logs" },
);

AuditLogSchema.index({ admin_id: 1, created_at: -1 });
AuditLogSchema.index({ entity_type: 1, entity_id: 1 });
AuditLogSchema.index({ created_at: -1 });

// Append-only from the application: block every update/delete path.
const blocked = [
  "updateOne",
  "updateMany",
  "findOneAndUpdate",
  "findOneAndReplace",
  "replaceOne",
  "deleteOne",
  "deleteMany",
  "findOneAndDelete",
] as const;
for (const op of blocked) {
  AuditLogSchema.pre(op, function () {
    throw new Error("Audit logs are append-only");
  });
}
AuditLogSchema.pre("save", function (next) {
  if (!this.isNew) return next(new Error("Audit logs are append-only"));
  next();
});

export const AuditLog: Model<AuditLogDoc> =
  (models.AuditLog as Model<AuditLogDoc>) || model<AuditLogDoc>("AuditLog", AuditLogSchema);
