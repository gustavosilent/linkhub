import "server-only";
import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { emailOTP, magicLink } from "better-auth/plugins";
import { getPool } from "@/lib/db";
import { sendSignInEmail } from "@/lib/email";
import { emailCodeLogin, required, siteUrl } from "@/lib/env";

/** Previews are served from their own hosts; production uses the configured site URL only. */
function baseURL() {
  if (process.env.VERCEL_ENV !== "preview") return siteUrl();
  const allowedHosts = [process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL].filter((h): h is string => Boolean(h));
  return { allowedHosts, protocol: "https" as const };
}

function create() {
  return betterAuth({
    baseURL: baseURL(),
    secret: required("BETTER_AUTH_SECRET"),
    database: getPool(),
    advanced: { database: { generateId: "uuid" } },
    session: { expiresIn: 60 * 60 * 24 * 30, updateAge: 60 * 60 * 24 },
    rateLimit: { enabled: true, storage: "database" },
    plugins: [
      magicLink({
        expiresIn: 600,
        storeToken: "hashed",
        sendMagicLink: async ({ email, url }) => {
          const code = emailCodeLogin() ? await getAuth().api.createVerificationOTP({ body: { email, type: "sign-in" } }) : null;
          await sendSignInEmail(email, url, code);
        },
      }),
      // Only used to create and verify the optional typed code; no OTP email is sent on its own.
      emailOTP({ expiresIn: 600, storeOTP: "hashed", sendVerificationOTP: async () => {} }),
      nextCookies(), // must stay last
    ],
  });
}

let instance: ReturnType<typeof create> | undefined;
/** Lazy, so `next build` needs no secrets or database. */
export function getAuth() {
  return (instance ??= create());
}
