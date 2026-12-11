import { NextRequest } from "next/server";
import { ok, handleError, assertSameOrigin } from "@/lib/api";
import { clearSessionCookie } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    assertSameOrigin(req);
    await clearSessionCookie();
    return ok({}, "Signed out");
  } catch (e) {
    return handleError(e);
  }
}
