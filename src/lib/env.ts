export function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing required environment variable ${name}`);
  return v;
}

export const siteUrl = () => (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
export const emailCodeLogin = () => process.env.NEXT_PUBLIC_EMAIL_CODE_LOGIN === "1";
