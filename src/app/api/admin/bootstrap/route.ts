import { timingSafeEqual } from "node:crypto";
import { publicRoute, ok, readJson, assertSameOrigin } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { bootstrapSchema } from "@/lib/validation";
import { clientKey, rateLimit } from "@/lib/rate-limit";
import { Admin } from "@/models";
import { createAdmin } from "@/services/admins";

export const dynamic = "force-dynamic";

function secretMatches(provided: string, expected: string): boolean {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * One-time creation of the first super admin.
 * Requires header `x-bootstrap-secret` = ADMIN_BOOTSTRAP_SECRET and only works while no admin exists.
 */
export const POST = publicRoute(async ({ req }) => {
  assertSameOrigin(req);
  await rateLimit(`bootstrap:${clientKey(req)}`, 5, 900);
  const expected = process.env.ADMIN_BOOTSTRAP_SECRET;
  if (!expected || expected.length < 16) throw new AppError("Not found", 404);
  const provided = req.headers.get("x-bootstrap-secret") ?? "";
  if (!secretMatches(provided, expected)) throw new AppError("Not found", 404);
  if ((await Admin.estimatedDocumentCount()) > 0 || (await Admin.countDocuments({})) > 0) {
    throw new AppError("Not found", 404);
  }
  const input = bootstrapSchema.parse(await readJson(req));
  const created = await createAdmin({ ...input, role: "super_admin" }, null);
  return ok({ id: String(created._id), email: created.email, role: created.role }, "Super admin created", 201);
});
