import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";

// Runs only for authenticated areas. Public pages are deliberately excluded so they stay cacheable.
export const config = { matcher: ["/dashboard/:path*"] };

/** Optimistic: only checks that a session cookie exists. requireUser() is the real check. */
export function proxy(request: NextRequest) {
  if (getSessionCookie(request)) return NextResponse.next();
  const url = request.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  url.searchParams.set("next", request.nextUrl.pathname);
  return NextResponse.redirect(url);
}
