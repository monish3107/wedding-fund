import { adminRoute, ok, readJson } from "@/lib/api";
import { createAdminSchema } from "@/lib/validation";
import { createAdmin, listAdmins, publicAdmin } from "@/services/admins";

export const dynamic = "force-dynamic";

export const GET = adminRoute({ roles: ["super_admin"] }, async () => ok((await listAdmins()).map(publicAdmin)));

export const POST = adminRoute({ roles: ["super_admin"] }, async ({ req, admin }) => {
  const input = createAdminSchema.parse(await readJson(req));
  return ok(publicAdmin(await createAdmin(input, admin.id)), "Admin account created", 201);
});
