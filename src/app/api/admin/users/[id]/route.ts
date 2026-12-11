import { adminRoute, ok, readJson } from "@/lib/api";
import { updateAdminSchema } from "@/lib/validation";
import { publicAdmin, updateAdmin } from "@/services/admins";

export const dynamic = "force-dynamic";

export const PATCH = adminRoute<{ id: string }>({ roles: ["super_admin"] }, async ({ req, params, admin }) => {
  const patch = updateAdminSchema.parse(await readJson(req));
  return ok(publicAdmin(await updateAdmin(params.id, patch, admin)), "Admin updated");
});
