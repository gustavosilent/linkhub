import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { discoverArtist, discoverRelease, isMbid, MusicBrainzError } from "@/lib/discovery";
import { rateLimit } from "@/lib/ratelimit";
import { createClient } from "@/lib/supabase/server";

export const maxDuration = 60;

const body = z.object({ type: z.enum(["artist", "release"]), mbid: z.string().refine(isMbid, "Invalid id") });

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!rateLimit(`links:${user.id}`, 6, 60_000)) {
    return NextResponse.json({ error: "Too many requests. Slow down." }, { status: 429 });
  }

  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });

  try {
    const result = parsed.data.type === "artist" ? await discoverArtist(parsed.data.mbid) : await discoverRelease(parsed.data.mbid);
    return NextResponse.json(result, { headers: { "Cache-Control": "private, no-store" } });
  } catch (e) {
    console.error("discover/links failed", e instanceof Error ? e.message : e);
    const status = e instanceof MusicBrainzError ? 502 : 500;
    return NextResponse.json({ error: "Could not fetch links right now. Please retry in a moment." }, { status });
  }
}
