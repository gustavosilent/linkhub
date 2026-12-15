"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { safeNext } from "@/lib/auth";
import { siteUrl } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

const schema = z.object({ email: z.string().trim().toLowerCase().max(254).pipe(z.email()), next: z.string().max(300).optional() });

export async function signInWithEmail(formData: FormData) {
  const parsed = schema.safeParse({ email: formData.get("email"), next: formData.get("next") ?? undefined });
  if (!parsed.success) redirect("/login?error=" + encodeURIComponent("Enter a valid email address"));
  const next = safeNext(parsed.data.next);

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: parsed.data.email,
    options: { emailRedirectTo: `${siteUrl()}/auth/callback?next=${encodeURIComponent(next)}` },
  });
  if (error) redirect("/login?error=" + encodeURIComponent("Could not send the link. Try again shortly."));
  redirect("/login?sent=1");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
