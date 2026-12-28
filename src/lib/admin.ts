import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { ADMIN_SESSION_SECONDS, issueToken, passwordMatches, tokenValid, usablePassword } from "@/lib/admin-token";
import { required } from "@/lib/env";

const COOKIE = "linkhub_admin";

export async function isAdmin(): Promise<boolean> {
  await connection(); // request-time only: the expiry check reads the clock
  const token = (await cookies()).get(COOKIE)?.value;
  const password = process.env.ADMIN_PASSWORD;
  return usablePassword(password) && tokenValid(token, required("BETTER_AUTH_SECRET"), password);
}

/** Every admin action must call this: hiding the buttons is not protection. */
export async function requireAdmin() {
  if (!(await isAdmin())) redirect("/admin");
}

export async function startAdminSession(given: string): Promise<boolean> {
  const password = process.env.ADMIN_PASSWORD;
  if (!usablePassword(password) || !passwordMatches(given, password)) return false;
  (await cookies()).set(COOKIE, issueToken(required("BETTER_AUTH_SECRET"), password), {
    httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production", maxAge: ADMIN_SESSION_SECONDS, path: "/admin",
  });
  return true;
}

export async function endAdminSession() {
  (await cookies()).delete({ name: COOKIE, path: "/admin" });
}
