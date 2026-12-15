import { after, NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { classifyDevice, countryCode, isBot, referrerHost } from "@/lib/clicks";
import { normalizeUrl } from "@/lib/discovery/normalize";
import { rateLimit } from "@/lib/ratelimit";
import { createAdminClient } from "@/lib/supabase/admin";

const idSchema = z.uuid();
const notFound = () => new NextResponse("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });

export async function GET(request: NextRequest, ctx: RouteContext<"/r/[id]">) {
  const { id } = await ctx.params;
  if (!idSchema.safeParse(id).success) return notFound();

  // Service role is used because visitors are anonymous; we re-check "published & visible" by hand.
  const admin = createAdminClient();
  const unavailable = () => new NextResponse("Temporarily unavailable", { status: 503, headers: { "Cache-Control": "no-store", "Retry-After": "30" } });
  const { data: link, error: linkErr } = await admin.from("links").select("id, url, hidden, page_id").eq("id", id).maybeSingle();
  if (linkErr) return unavailable();
  if (!link || link.hidden) return notFound();

  const { data: page, error: pageErr } = await admin.from("pages").select("id, published, parent_id").eq("id", link.page_id).maybeSingle();
  if (pageErr) return unavailable();
  if (!page?.published) return notFound();
  if (page.parent_id) {
    const { data: parent, error: parentErr } = await admin.from("pages").select("published").eq("id", page.parent_id).maybeSingle();
    if (parentErr) return unavailable();
    if (!parent?.published) return notFound();
  }

  const target = normalizeUrl(link.url); // defence in depth: never redirect to anything but a vetted https URL
  if (!target) return notFound();

  const ua = request.headers.get("user-agent");
  const prefetch = request.headers.get("sec-purpose")?.includes("prefetch") || request.headers.get("purpose") === "prefetch";
  const ipKey = (request.headers.get("x-forwarded-for")?.split(",")[0] ?? "unknown").trim();
  if (request.method === "GET" && !prefetch && !isBot(ua) && rateLimit(`click:${ipKey}:${id}`, 5, 60_000)) {
    const row = {
      link_id: link.id,
      page_id: link.page_id,
      country: countryCode(request.headers.get("x-vercel-ip-country")),
      referrer_host: referrerHost(request.headers.get("referer")),
      device: classifyDevice(ua),
    };
    after(async () => {
      const { error } = await admin.from("clicks").insert(row);
      if (error) console.error("click insert failed", error.code);
    });
  }

  return NextResponse.redirect(target, {
    status: 302,
    headers: { "Cache-Control": "no-store", "Referrer-Policy": "origin", "X-Robots-Tag": "noindex, nofollow" },
  });
}
