import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "@/lib/auth-server";

/** Verifies the session against the database. */
export async function getSessionUser() {
  // headers() first: it stops prerendering at build, before any secret or database is needed.
  const requestHeaders = await headers();
  const session = await getAuth().api.getSession({ headers: requestHeaders });
  return session?.user ?? null;
}

/** Authoritative auth check for server components/actions (the proxy is only an optimistic redirect). */
export async function requireUser() {
  const user = await getSessionUser();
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
