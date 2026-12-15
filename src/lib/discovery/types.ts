export const PLATFORMS = [
  "spotify", "apple_music", "youtube", "youtube_music", "bandcamp", "soundcloud", "deezer",
  "tidal", "amazon_music", "beatport", "instagram", "facebook", "tiktok", "x", "threads",
  "patreon", "website", "other",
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
  instagram: "Instagram",
  facebook: "Facebook",
  tiktok: "TikTok",
  x: "X",
  threads: "Threads",
  patreon: "Patreon",
  website: "Website",
  other: "Link",
};

export type LinkStatus = "ok" | "dead" | "unknown" | "unchecked";
export type DiscoverySource = "link" | "musicbrainz" | "itunes" | "deezer" | "odesli";

export interface DiscoveredLink {
  label: string;
  url: string;
  platform: Platform;
  source: DiscoverySource;
  status: LinkStatus;
}

export interface Candidate {
  mbid: string;
  name: string;
  detail: string; // disambiguation / artist / year, for the human to pick the right match
  score: number;
}

export interface DiscoveryResult {
  title: string;
  artist?: string;
  artworkUrl: string | null;
  links: DiscoveredLink[];
  notice?: string;
}
