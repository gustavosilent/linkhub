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

/** Curated Swiss categories for link grouping, pictograms, and filtering. */
export const LINK_CATEGORIES: LinkCategory[] = [
  {
    id: "projects",
    name: "Projects",
    icon: "projects",
    accentBg: "bg-[#141414]",
    accentText: "text-[#F4F2EE]",
    description: "Apps, repos, portfolios, designs.",
    keywords: ["project", "work", "portfolio", "app", "code", "dev", "build", "product", "design", "site", "web"],
    platforms: ["github", "figma", "dribbble", "behance", "notion", "vercel", "producthunt", "portfolio", "website"],
  },
  {
    id: "music",
    name: "Music",
    icon: "music",
    accentBg: "bg-[#141414]",
    accentText: "text-[#F4F2EE]",
    description: "Streaming, releases, podcasts.",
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
    accentBg: "bg-[#141414]",
    accentText: "text-[#F4F2EE]",
    description: "Profiles and feeds.",
    keywords: ["social", "follow", "profile", "network", "connect", "feed", "update"],
    platforms: ["instagram", "tiktok", "x", "threads", "bluesky", "facebook", "linkedin", "pinterest"],
  },
  {
    id: "video",
    name: "Video & Live",
    icon: "video",
    accentBg: "bg-[#141414]",
    accentText: "text-[#F4F2EE]",
    description: "Channels, streams, films.",
    keywords: ["video", "watch", "stream", "live", "film", "clip", "channel", "vlog"],
    platforms: ["youtube", "twitch", "vimeo", "video"],
  },
  {
    id: "community",
    name: "Community",
    icon: "community",
    accentBg: "bg-[#141414]",
    accentText: "text-[#F4F2EE]",
    description: "Servers, chats, forums.",
    keywords: ["community", "group", "club", "chat", "server", "forum", "member", "crew", "team"],
    platforms: ["discord", "telegram", "whatsapp", "reddit", "group"],
  },
  {
    id: "shop",
    name: "Shop & Support",
    icon: "shop",
    accentBg: "bg-[#141414]",
    accentText: "text-[#F4F2EE]",
    description: "Stores, merch, tips.",
    keywords: ["shop", "store", "merch", "buy", "support", "tip", "sponsor", "donate", "patreon", "coffee"],
    platforms: ["shopify", "gumroad", "etsy", "patreon", "kofi", "buymeacoffee", "shop"],
  },
  {
    id: "writing",
    name: "Writing",
    icon: "writing",
    accentBg: "bg-[#141414]",
    accentText: "text-[#F4F2EE]",
    description: "Newsletters, essays, notes.",
    keywords: ["write", "writing", "blog", "article", "essay", "newsletter", "note", "read", "press", "journal"],
    platforms: ["substack", "medium", "article"],
  },
  {
    id: "events",
    name: "Events & Photos",
    icon: "events",
    accentBg: "bg-[#141414]",
    accentText: "text-[#F4F2EE]",
    description: "Shows, bookings, albums.",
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

/** Matches a user-written section heading (exact or word-boundary keyword) to a curated category. */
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
