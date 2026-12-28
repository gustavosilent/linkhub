import type { IconName } from "@/components/Icon";
import { PLATFORMS, PLATFORM_LABELS, type Platform } from "@/lib/discovery/types";

export interface LinkCategory {
  id: string;
  name: string;
  icon: IconName;
  accentBg: string;
  accentText: string;
  description: string;
  keywords: string[];
  platforms: Platform[];
}

/** Curated, browser-safe categories used for smart link grouping, pictograms, and filters. */
export const LINK_CATEGORIES: LinkCategory[] = [
  {
    id: "projects",
    name: "Projects",
    icon: "projects",
    accentBg: "bg-sky-500/12",
    accentText: "text-sky-700 dark:text-sky-300",
    description: "Apps, repos, portfolios, designs, and launches.",
    keywords: ["project", "work", "portfolio", "app", "code", "dev", "build", "product", "design", "site", "web"],
    platforms: ["github", "figma", "dribbble", "behance", "notion", "vercel", "producthunt", "portfolio", "website"],
  },
  {
    id: "music",
    name: "Music",
    icon: "music",
    accentBg: "bg-emerald-500/12",
    accentText: "text-emerald-700 dark:text-emerald-300",
    description: "Streaming, releases, podcasts, and audio mixes.",
    keywords: ["music", "audio", "song", "album", "track", "listen", "podcast", "sound", "beat", "mix", "release"],
    platforms: [
      "spotify", "apple_music", "youtube_music", "bandcamp", "soundcloud",
      "deezer", "tidal", "amazon_music", "beatport", "mixcloud", "apple_podcasts", "elastic_stage",
    ],
  },
  {
    id: "social",
    name: "Social",
    icon: "social",
    accentBg: "bg-rose-500/12",
    accentText: "text-rose-700 dark:text-rose-300",
    description: "Profiles across social networks and updates.",
    keywords: ["social", "follow", "profile", "network", "connect", "feed", "update"],
    platforms: ["instagram", "tiktok", "x", "threads", "bluesky", "facebook", "linkedin", "pinterest"],
  },
  {
    id: "video",
    name: "Video & Live",
    icon: "video",
    accentBg: "bg-red-500/12",
    accentText: "text-red-700 dark:text-red-300",
    description: "Channels, streams, reels, and film clips.",
    keywords: ["video", "watch", "stream", "live", "film", "clip", "channel", "vlog"],
    platforms: ["youtube", "twitch", "vimeo", "video"],
  },
  {
    id: "community",
    name: "Community",
    icon: "community",
    accentBg: "bg-indigo-500/12",
    accentText: "text-indigo-700 dark:text-indigo-300",
    description: "Servers, chats, forums, and fan clubs.",
    keywords: ["community", "group", "club", "chat", "server", "forum", "member", "crew", "team"],
    platforms: ["discord", "telegram", "whatsapp", "reddit", "group"],
  },
  {
    id: "shop",
    name: "Shop & Support",
    icon: "shop",
    accentBg: "bg-amber-500/14",
    accentText: "text-amber-800 dark:text-amber-300",
    description: "Stores, digital goods, merch, and tips.",
    keywords: ["shop", "store", "merch", "buy", "support", "tip", "sponsor", "donate", "patreon", "coffee"],
    platforms: ["shopify", "gumroad", "etsy", "patreon", "kofi", "buymeacoffee", "shop"],
  },
  {
    id: "writing",
    name: "Writing",
    icon: "writing",
    accentBg: "bg-slate-500/12",
    accentText: "text-slate-700 dark:text-slate-300",
    description: "Newsletters, essays, blogs, and notes.",
    keywords: ["write", "writing", "blog", "article", "essay", "newsletter", "note", "read", "press", "journal"],
    platforms: ["substack", "medium", "article"],
  },
  {
    id: "events",
    name: "Events & Photos",
    icon: "events",
    accentBg: "bg-teal-500/12",
    accentText: "text-teal-700 dark:text-teal-300",
    description: "Shows, meetups, bookings, and photo albums.",
    keywords: ["event", "show", "tour", "gig", "meetup", "ticket", "book", "calendar", "photo", "gallery", "pic"],
    platforms: ["eventbrite", "meetup", "calendly", "event", "google_photos", "flickr", "photos"],
  },
];

const PLATFORM_TO_CATEGORY = new Map<Platform, LinkCategory>();
for (const cat of LINK_CATEGORIES) {
  for (const p of cat.platforms) {
    PLATFORM_TO_CATEGORY.set(p, cat);
  }
}

/** Returns the default curated category for a given platform, or null for generic "other". */
export function categoryForPlatform(platform: Platform): LinkCategory | null {
  return PLATFORM_TO_CATEGORY.get(platform) ?? null;
}

/** Matches a user-written section heading (exact or keyword) to a curated category for icons and accents. */
export function matchCategoryByName(section: string | null | undefined): LinkCategory | null {
  if (!section) return null;
  const lower = section.trim().toLowerCase();
  if (!lower) return null;
  const exact = LINK_CATEGORIES.find((c) => c.name.toLowerCase() === lower || c.id === lower);
  if (exact) return exact;
  return LINK_CATEGORIES.find((c) => c.keywords.some((kw) => new RegExp(`\\b${kw}`, "i").test(lower))) ?? null;
}

/** All platforms grouped by category for clean `<optgroup>` dropdowns. */
export const PLATFORM_GROUPS: { label: string; platforms: Platform[] }[] = [
  ...LINK_CATEGORIES.map((c) => ({
    label: c.name,
    platforms: [...c.platforms].sort((a, b) => PLATFORM_LABELS[a].localeCompare(PLATFORM_LABELS[b])),
  })),
  {
    label: "General",
    platforms: PLATFORMS.filter((p) => !PLATFORM_TO_CATEGORY.has(p)),
  },
];
