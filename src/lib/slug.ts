import { z } from "zod";

// Keep in sync with pages_slug_not_reserved in db/migrations/0002_moderation.sql
export const RESERVED_SLUGS = new Set([
  "api", "auth", "dashboard", "login", "logout", "r", "_next", "admin", "static", "assets",
  "public", "favicon", "robots", "sitemap", "privacy", "terms", "about", "help", "support", "new", "lost",
]);

export const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/;

export function slugify(input: string): string {
  return input
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
}

export const rootSlugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(SLUG_RE, "Use 1–40 lowercase letters, numbers or hyphens")
  .refine((s) => !RESERVED_SLUGS.has(s), "That name is reserved");

export const childSlugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(SLUG_RE, "Use 1–40 lowercase letters, numbers or hyphens");
