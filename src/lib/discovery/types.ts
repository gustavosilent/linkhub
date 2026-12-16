export const PLATFORMS = [
  "spotify", "apple_music", "youtube", "youtube_music", "bandcamp", "soundcloud", "deezer",
  "tidal", "amazon_music", "beatport", "instagram", "facebook", "tiktok", "x", "threads",
  "patreon", "elastic_stage", "website", "other",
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
  elastic_stage: "Elastic Stage",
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
