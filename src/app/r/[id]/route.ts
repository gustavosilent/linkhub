import { after, NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { classifyDevice, countryCode, isBot, referrerHost } from "@/lib/clicks";
import { normalizeUrl } from "@/lib/discovery/normalize";
import { rateLimit } from "@/lib/ratelimit";
import { asAnon, asClickWriter } from "@/lib/db";

const idSchema = z.uuid();
/** Missing, hidden or removed links all end up lost at sea. */
const lost = (request: NextRequest) =>
  NextResponse.redirect(new URL("/lost", request.nextUrl.origin), { status: 302, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });

export async function GET(request: NextRequest, ctx: RouteContext<"/r/[id]">) {
  const { id } = await ctx.params;
  if (!idSchema.safeParse(id).success) return lost(request);

  // Read as the anonymous role (RLS already hides drafts) and still check "published & visible" by hand.
  let link: { id: string; url: string; page_id: string } | null;
  try {
    link = await asAnon(async (db) => {
      const { rows: [row] } = await db.query<{ id: string; url: string; page_id: string }>(
        `select l.id, l.url, l.page_id from links l
           join pages p on p.id = l.page_id
           left join pages parent on parent.id = p.parent_id
          where l.id = $1 and not l.hidden and l.removed_at is null and p.removed_at is null and p.published and (p.parent_id is null or parent.published)`,
        [id]);
      return row ?? null;
    });
  } catch (e) {
    console.error("redirect lookup failed", e instanceof Error ? e.message : e);
    return new NextResponse("Temporarily unavailable", { status: 503, headers: { "Cache-Control": "no-store", "Retry-After": "30" } });
  }
  if (!link) return lost(request);

  const target = normalizeUrl(link.url); // defence in depth: never redirect to anything but a vetted https URL
  if (!target) return lost(request);

  const ua = request.headers.get("user-agent");
  const prefetch = request.headers.get("sec-purpose")?.includes("prefetch") || request.headers.get("purpose") === "prefetch";
  const ipKey = (request.headers.get("x-forwarded-for")?.split(",")[0] ?? "unknown").trim();
  if (request.method === "GET" && !prefetch && !isBot(ua) && rateLimit(`click:${ipKey}:${id}`, 5, 60_000)) {
    const values = [
      link.id,
      link.page_id,
      countryCode(request.headers.get("x-vercel-ip-country")),
      referrerHost(request.headers.get("referer")),
      classifyDevice(ua),
    ];
    after(async () => {
      try {
        await asClickWriter((db) => db.query("insert into clicks (link_id, page_id, country, referrer_host, device) values ($1, $2, $3, $4, $5)", values));
      } catch (e) {
        console.error("click insert failed", (e as { code?: string }).code);
      }
    });
  }

  return NextResponse.redirect(target, {
    status: 302,
    headers: { "Cache-Control": "no-store", "Referrer-Policy": "origin", "X-Robots-Tag": "noindex, nofollow" },
  });
}
