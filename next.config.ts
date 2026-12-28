import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), interest-cohort=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  // Script/style CSP needs per-request nonces (and makes every page dynamic); only the
  // nonce-free, always-safe directives are set here.
  {
    key: "Content-Security-Policy",
    value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'",
  },
];

// Next/Image may optimise only our own Blob store (page backgrounds).
const blobHost = process.env.BLOB_PUBLIC_HOST;

const nextConfig: NextConfig = {
  images: {
    remotePatterns: blobHost ? [{ protocol: "https", hostname: blobHost, pathname: "/page-images/**" }] : [],
  },
  experimental: { serverActions: { bodySizeLimit: "4.5mb" } },
  cacheComponents: true,
  partialPrefetching: true,
  serverExternalPackages: ["undici"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
