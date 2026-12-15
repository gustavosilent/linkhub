import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/** Authoritative auth check for server components/actions (the proxy is only an optimistic redirect). */
export async function requireUser() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  return { supabase, user };
}

/** Only same-origin relative paths are allowed as post-login targets (prevents open redirects). */
export function safeNext(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\") || next.includes("\n")) {
    return "/dashboard";
  }
  return next;
}
