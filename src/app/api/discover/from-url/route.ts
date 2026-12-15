import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { discoverFromUrl, FromUrlError } from "@/lib/discovery/fromUrl";
import { rateLimit } from "@/lib/ratelimit";
import { createClient } from "@/lib/supabase/server";

export const maxDuration = 60;

const body = z.object({ type: z.enum(["artist", "release"]), url: z.string().trim().min(8).max(500) });

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!rateLimit(`fromurl:${user.id}`, 8, 60_000)) {
    return NextResponse.json({ error: "Too many requests. Slow down." }, { status: 429 });
  }
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Paste a link first." }, { status: 400 });

  try {
    const result = await discoverFromUrl(parsed.data.url, parsed.data.type);
    return NextResponse.json(result, { headers: { "Cache-Control": "private, no-store" } });
  } catch (e) {
    if (e instanceof FromUrlError) return NextResponse.json({ error: e.message }, { status: 422 });
    console.error("discover/from-url failed", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "Lookup is unavailable right now. Please retry in a moment." }, { status: 502 });
  }
}
