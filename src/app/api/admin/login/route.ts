import { publicRoute, ok, readJson, assertSameOrigin } from "@/lib/api";
import { loginSchema } from "@/lib/validation";
import { clientKey, rateLimit } from "@/lib/rate-limit";
import { authenticate } from "@/services/admins";
import { createSessionCookie } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const POST = publicRoute(async ({ req }) => {
  assertSameOrigin(req);
  await rateLimit(`login:${clientKey(req)}`, 10, 900);
  const { email, password } = loginSchema.parse(await readJson(req));
  const admin = await authenticate(email, password);
  await createSessionCookie(String(admin._id), admin.role);
  return ok({ id: String(admin._id), name: admin.name, email: admin.email, role: admin.role }, "Signed in");
});
