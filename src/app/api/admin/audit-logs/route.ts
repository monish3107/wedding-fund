import { adminRoute, ok } from "@/lib/api";
import { AuditLog, Admin } from "@/models";

export const dynamic = "force-dynamic";

export const GET = adminRoute({ roles: ["super_admin"] }, async ({ req }) => {
  const sp = req.nextUrl.searchParams;
  const page = Math.max(1, Number.parseInt(sp.get("page") ?? "1", 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(sp.get("limit") ?? "50", 10) || 50));
  const filter: Record<string, unknown> = {};
  const action = sp.get("action");
  if (action && /^[A-Z_]{3,40}$/.test(action)) filter.action = action;
  const [rows, total] = await Promise.all([
    AuditLog.find(filter).sort({ created_at: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    AuditLog.countDocuments(filter),
  ]);
  const ids = [...new Set(rows.map((r) => r.admin_id).filter(Boolean).map(String))];
  const admins = ids.length ? await Admin.find({ _id: { $in: ids } }).select("name email").lean() : [];
  const names = new Map(admins.map((a) => [String(a._id), a.name]));
  return ok({
    items: rows.map((r) => ({
      id: String(r._id),
      admin_name: r.admin_id ? names.get(String(r.admin_id)) ?? "Unknown" : "System",
      action: r.action,
      entity_type: r.entity_type,
      entity_id: r.entity_id ? String(r.entity_id) : null,
      details: r.details,
      created_at: r.created_at.toISOString(),
    })),
    total,
    page,
    limit,
  });
});
