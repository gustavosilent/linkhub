import { connection, type NextRequest } from "next/server";
import { getAuth } from "@/lib/auth-server";

// The ONLY Better Auth endpoint exposed over HTTP. Sending links and checking codes go through the server
// actions in app/login, which apply their own limits; a catch-all route would let callers bypass them.
export async function GET(request: NextRequest) {
  await connection(); // request-time only: never prerender at build
  return getAuth().handler(request);
}
