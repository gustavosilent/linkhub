import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { safeNext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

// Works on ANY device/browser: the email link carries a one-time token hash instead of relying on a
// PKCE verifier stored in the browser that requested the email (which breaks when the mail app opens another browser).
const query = z.object({
  token_hash: z.string().min(10).max(200).regex(/^[A-Za-z0-9._-]+$/),
  // Email links may say magiclink/signup/email, but GoTrue verifies every one of them with type "email".
  type: z.enum(["magiclink", "signup", "email"]),
});

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const parsed = query.safeParse({ token_hash: searchParams.get("token_hash"), type: searchParams.get("type") });
  const fail = () => NextResponse.redirect(new URL("/login?error=" + encodeURIComponent("That link is invalid or expired. Request a new one."), origin));
  if (!parsed.success) return fail();

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ type: "email", token_hash: parsed.data.token_hash });
  if (error) return fail();
  return NextResponse.redirect(new URL(safeNext(searchParams.get("next")), origin));
}
