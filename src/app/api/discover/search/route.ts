import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { MusicBrainzError, searchArtists, searchReleases } from "@/lib/discovery";
import { rateLimit } from "@/lib/ratelimit";
import { createClient } from "@/lib/supabase/server";

export const maxDuration = 30;

const query = z.object({ type: z.enum(["artist", "release"]), q: z.string().trim().min(2).max(100) });

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!rateLimit(`search:${user.id}`, 20, 60_000)) {
    return NextResponse.json({ error: "Too many requests. Slow down." }, { status: 429 });
  }

  const parsed = query.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) return NextResponse.json({ error: "Enter at least 2 characters." }, { status: 400 });

  try {
    const results = parsed.data.type === "artist" ? await searchArtists(parsed.data.q) : await searchReleases(parsed.data.q);
    return NextResponse.json({ results }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (e) {
    console.error("discover/search failed", e instanceof Error ? e.message : e);
    const status = e instanceof MusicBrainzError ? 502 : 500;
    return NextResponse.json({ error: "Music lookup is unavailable right now. Please retry in a moment." }, { status });
  }
}
