import { connection } from "next/server";
import { listPublicPages } from "@/lib/directory";
import { siteUrl } from "@/lib/env";
import { llmsText } from "@/lib/llms";

export async function GET() {
  await connection(); // request-time only: the build needs no database
  return new Response(llmsText(siteUrl(), await listPublicPages()), {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=300" },
  });
}
