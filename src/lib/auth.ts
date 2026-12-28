import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "@/lib/auth-server";
import { getPool } from "@/lib/db";

async function lookup() {
  // headers() first: it stops prerendering at build, before any secret or database is needed.
  const requestHeaders = await headers();
  const session = await getAuth().api.getSession({ headers: requestHeaders });
  if (!session) return { user: null, suspended: false };
  const { rows } = await getPool().query("select 1 from suspended_users where user_id = $1", [session.user.id]);
  return { user: session.user, suspended: rows.length > 0 };
}

/** The signed-in user, verified against the database; null if signed out or suspended. */
export async function getSessionUser() {
  const { user, suspended } = await lookup();
  return suspended ? null : user;
}

/** Authoritative auth check for server components/actions (the proxy is only an optimistic redirect). */
export async function requireUser() {
  const { user, suspended } = await lookup();
  if (suspended) redirect("/login?error=" + encodeURIComponent("This account is suspended."));
  if (!user) redirect("/login");
  return { user };
}

/** Only same-origin relative paths are allowed as post-login targets (prevents open redirects). */
export function safeNext(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\") || next.includes("\n")) {
    return "/dashboard";
  }
  return next;
}
