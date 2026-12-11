import { NextResponse, type NextRequest } from "next/server";
import { ZodError } from "zod";
import { AppError } from "./errors";
import { getCurrentAdmin } from "./auth";
import { connectDb } from "./db";
import type { AdminRole, AdminSession } from "./types";

export function ok<T>(data: T, message?: string, status = 200) {
  return NextResponse.json({ success: true, data, ...(message ? { message } : {}) }, { status, headers: { "Cache-Control": "no-store" } });
}

export function fail(error: string, status = 400) {
  return NextResponse.json({ success: false, error }, { status, headers: { "Cache-Control": "no-store" } });
}

export function handleError(e: unknown) {
  if (e instanceof ZodError) {
    const issue = e.issues[0];
    return fail(issue?.message || "Invalid request", 400);
  }
  if (e instanceof AppError) return fail(e.message, e.status);
  // Never leak internals or log request bodies.
  console.error("Unhandled API error:", e instanceof Error ? e.message : "unknown");
  return fail("Something went wrong. Please try again.", 500);
}

export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw new AppError("Invalid JSON body", 400);
  }
}

/** CSRF defence for cookie-authenticated mutations: reject cross-origin browser requests. */
export function assertSameOrigin(req: NextRequest) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return;
  const origin = req.headers.get("origin");
  if (origin) {
    const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
    let originHost: string;
    try {
      originHost = new URL(origin).host;
    } catch {
      throw new AppError("Forbidden", 403);
    }
    if (originHost !== host) throw new AppError("Cross-origin request blocked", 403);
  } else if (req.headers.get("sec-fetch-site") === "cross-site") {
    throw new AppError("Cross-origin request blocked", 403);
  }
}

type Ctx<P> = { params: Promise<P> };

export function publicRoute<P = Record<string, string>>(
  handler: (args: { req: NextRequest; params: P }) => Promise<Response>,
) {
  return async (req: NextRequest, ctx: Ctx<P>) => {
    try {
      assertSameOrigin(req); // reject cross-origin mutations before touching the database
      await connectDb();
      return await handler({ req, params: await ctx.params });
    } catch (e) {
      return handleError(e);
    }
  };
}

export function adminRoute<P = Record<string, string>>(
  opts: { roles?: AdminRole[] },
  handler: (args: { req: NextRequest; params: P; admin: AdminSession }) => Promise<Response>,
) {
  return async (req: NextRequest, ctx: Ctx<P>) => {
    try {
      assertSameOrigin(req);
      await connectDb();
      const admin = await getCurrentAdmin();
      if (!admin) throw new AppError("Authentication required", 401);
      if (opts.roles && !opts.roles.includes(admin.role)) throw new AppError("You do not have permission to do this", 403);
      return await handler({ req, params: await ctx.params, admin });
    } catch (e) {
      return handleError(e);
    }
  };
}
