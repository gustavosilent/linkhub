import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { searchArtists, searchReleases } from "@/lib/discovery";
import { platformArtistCandidates, platformReleaseCandidates } from "@/lib/discovery/cross";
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

  // Cross search: platforms first (they know small/new artists), MusicBrainz in parallel. Any single source may fail.
  const isArtist = parsed.data.type === "artist";
  const [platform, mb] = await Promise.allSettled([
    isArtist ? platformArtistCandidates(parsed.data.q) : platformReleaseCandidates(parsed.data.q),
    isArtist ? searchArtists(parsed.data.q) : searchReleases(parsed.data.q),
  ]);
  const results = [
    ...(platform.status === "fulfilled" ? platform.value : []),
    ...(mb.status === "fulfilled" ? mb.value : []),
  ];
  if (platform.status === "rejected") console.error("discover/search platforms failed", String(platform.reason));
  if (mb.status === "rejected") console.error("discover/search musicbrainz failed", String(mb.reason));
  if (results.length === 0 && platform.status === "rejected" && mb.status === "rejected") {
    return NextResponse.json({ error: "Music lookup is unavailable right now. Please retry in a moment." }, { status: 502 });
  }
  return NextResponse.json({ results }, { headers: { "Cache-Control": "private, no-store" } });
}
