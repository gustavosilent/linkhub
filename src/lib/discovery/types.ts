export const PLATFORMS = [
  "spotify", "apple_music", "youtube", "youtube_music", "bandcamp", "soundcloud", "deezer",
  "tidal", "amazon_music", "beatport", "apple_podcasts", "instagram", "facebook", "tiktok", "x", "threads",
  "patreon", "elastic_stage", "linkedin", "github", "bluesky", "reddit", "pinterest", "twitch", "vimeo", "mixcloud",
  "whatsapp", "telegram", "discord", "meetup", "eventbrite", "calendly", "google_photos", "flickr", "substack", "medium",
  "kofi", "buymeacoffee", "etsy", "gumroad", "shopify", "figma", "dribbble", "behance", "notion", "vercel", "producthunt",
  "portfolio", "shop", "photos", "video", "group", "event", "article", "website", "other",
] as const;
export type Platform = (typeof PLATFORMS)[number];

export const PLATFORM_LABELS: Record<Platform, string> = {
  spotify: "Spotify",
  apple_music: "Apple Music",
  youtube: "YouTube",
  youtube_music: "YouTube Music",
  bandcamp: "Bandcamp",
  soundcloud: "SoundCloud",
  deezer: "Deezer",
  tidal: "TIDAL",
  amazon_music: "Amazon Music",
  beatport: "Beatport",
  apple_podcasts: "Apple Podcasts",
  instagram: "Instagram",
  facebook: "Facebook",
  tiktok: "TikTok",
  x: "X",
  threads: "Threads",
  patreon: "Patreon",
  elastic_stage: "Elastic Stage",
  linkedin: "LinkedIn",
  github: "GitHub",
  bluesky: "Bluesky",
  reddit: "Reddit",
  pinterest: "Pinterest",
  twitch: "Twitch",
  vimeo: "Vimeo",
  mixcloud: "Mixcloud",
  whatsapp: "WhatsApp",
  telegram: "Telegram",
  discord: "Discord",
  meetup: "Meetup",
  eventbrite: "Eventbrite",
  calendly: "Calendly",
  google_photos: "Google Photos",
  flickr: "Flickr",
  substack: "Substack",
  medium: "Medium",
  kofi: "Ko-fi",
  buymeacoffee: "Buy Me a Coffee",
  etsy: "Etsy",
  gumroad: "Gumroad",
  shopify: "Shopify",
  figma: "Figma",
  dribbble: "Dribbble",
  behance: "Behance",
  notion: "Notion",
  vercel: "Vercel",
  producthunt: "Product Hunt",
  portfolio: "Portfolio",
  shop: "Shop",
  photos: "Photos",
  video: "Video",
  group: "Group",
  event: "Event",
  article: "Article",
  website: "Website",
  other: "Link",
};

export type LinkStatus = "ok" | "dead" | "unknown" | "unchecked";
export type DiscoverySource = "link" | "musicbrainz" | "itunes" | "deezer" | "odesli";

export type Confidence = "verified" | "suggested";

export interface DiscoveredLink {
  label: string;
  url: string;
  platform: Platform;
  source: DiscoverySource;
  status: LinkStatus;
  /** "suggested" = matched by name only; the owner must confirm it is really them. Absent = trusted source. */
  confidence?: Confidence;
}

export interface Candidate {
  key: string; // unique within one result list
  source: "musicbrainz" | "deezer" | "apple_music";
  mbid?: string; // MusicBrainz candidates
  url?: string; // platform candidates: canonical public URL, resolved through /api/discover/from-url
  name: string;
  detail: string; // disambiguation / artist / year, for the human to pick the right match
  score: number;
}

export interface DiscoveryResult {
  title: string;
  artist?: string;
  artworkUrl: string | null;
  /** Optional artist photo / cover found on a platform (Deezer, Cover Art Archive); imported as the page background. */
  imageUrl?: string | null;
  links: DiscoveredLink[];
  notice?: string;
}
