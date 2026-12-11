import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { Types } from "mongoose";
import { getAuthSecret } from "./env";
import { connectDb } from "./db";
import { SESSION_COOKIE, SESSION_MAX_AGE_SECONDS } from "./session-constants";
import { Admin } from "@/models";
import type { AdminRole, AdminSession } from "./types";

export async function createSessionCookie(adminId: string, role: AdminRole): Promise<void> {
  const token = await new SignJWT({ role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(adminId)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SECONDS}s`)
    .sign(getAuthSecret());
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
}

/**
 * Resolve the signed-in admin. The JWT only proves identity; role and active state are always
 * re-read from the database so deactivation / role changes take effect immediately.
 */
export async function getCurrentAdmin(): Promise<AdminSession | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getAuthSecret(), { algorithms: ["HS256"] });
    const sub = payload.sub;
    if (!sub || !Types.ObjectId.isValid(sub)) return null;
    await connectDb();
    const admin = await Admin.findById(sub).lean();
    if (!admin || !admin.is_active) return null;
    return { id: String(admin._id), name: admin.name, email: admin.email, role: admin.role };
  } catch {
    return null;
  }
}
