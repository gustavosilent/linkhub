import {
  siApplemusic, siBandcamp, siBeatport, siBluesky, siBuymeacoffee, siDeezer, siDiscord, siEtsy, siFacebook,
  siFlickr, siGithub, siGooglephotos, siInstagram, siKofi, siMedium, siMeetup, siMixcloud, siPatreon, siPinterest, siReddit,
  siSoundcloud, siSpotify, siSubstack, siTelegram, siThreads, siTidal, siTiktok, siTwitch, siVimeo, siWhatsapp, siX,
  siYoutube, siYoutubemusic,
} from "simple-icons";
import type { Platform } from "@/lib/discovery/types";

interface Brand { path: string; hex: string }
const BRANDS: Partial<Record<Platform, Brand>> = {
  spotify: siSpotify, apple_music: siApplemusic, youtube: siYoutube, youtube_music: siYoutubemusic, bandcamp: siBandcamp,
  soundcloud: siSoundcloud, deezer: siDeezer, tidal: siTidal, beatport: siBeatport, instagram: siInstagram,
  facebook: siFacebook, tiktok: siTiktok, x: siX, threads: siThreads, patreon: siPatreon, github: siGithub, bluesky: siBluesky,
  reddit: siReddit, pinterest: siPinterest, twitch: siTwitch, vimeo: siVimeo, mixcloud: siMixcloud, whatsapp: siWhatsapp,
  telegram: siTelegram, discord: siDiscord, meetup: siMeetup, google_photos: siGooglephotos,
  flickr: siFlickr, substack: siSubstack, medium: siMedium, kofi: siKofi, buymeacoffee: siBuymeacoffee, etsy: siEtsy,
};

// Line pictograms, with their chip colour, for kinds of link that have no brand logo.
const GLYPHS: Partial<Record<Platform, [color: string, path: string]>> = {
  website: ["#0ea5e9", "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c2.5 2.5 3.5 5.500 3.500 9S14.500 18.500 12 21c-2.500-2.500-3.500-5.500-3.500-9S9.500 5.500 12 3z"],
  shop: ["#f97316", "M5 8h14l-1 12H6L5 8zM9 8V7a3 3 0 0 1 6 0v1"],
  photos: ["#ec4899", "M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15 9h.01"],
  video: ["#ef4444", "M4 6h11v12H4zM15 10l5-3v10l-5-3"],
  group: ["#8b5cf6", "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 19c0-3 2.700-5 6-5s6 2 6 5M16 5.500a3 3 0 0 1 0 5.500M17.500 14.500c2 .700 3.500 2.300 3.500 4.500"],
  event: ["#14b8a6", "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4"],
  article: ["#64748b", "M6 3h9l4 4v14H6zM15 3v4h4M9 12h7M9 16h7"],
  eventbrite: ["#f05537", "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4"],
  linkedin: ["#0a66c2", "M7 10v8M7 6h.01M12 18v-8M12 13c0-2 1.500-3 3-3s2.500 1 2.500 3v5"],
  elastic_stage: ["#18181b", "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 12h.01"],
  amazon_music: ["#1d4ed8", "M9 18V5h10v11M9 18a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0zM19 16a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0z"],
  other: ["#7c3aed", "M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3A4 4 0 0 0 11 18.700l1-1"],
};

function luminance(hex: string): number {
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Brand logo or pictogram on a rounded chip. Decorative: the link text carries the name. */
export function PlatformIcon({ platform, size = 40 }: { platform: string; size?: number }) {
  const brand = BRANDS[platform as Platform];
  const [color, path] = GLYPHS[platform as Platform] ?? GLYPHS.other!;
  const bg = brand ? `#${brand.hex}` : color;
  const fg = brand && luminance(brand.hex) > 0.45 ? "#000" : "#fff";
  const icon = Math.round(size * 0.55);
  return (
    <span aria-hidden="true" className="inline-flex shrink-0 items-center justify-center rounded-xl" style={{ width: size, height: size, background: bg }}>
      {brand
        ? <svg viewBox="0 0 24 24" width={icon} height={icon} fill={fg}><path d={brand.path} /></svg>
        : <svg viewBox="0 0 24 24" width={icon} height={icon} fill="none" stroke={fg} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={path} /></svg>}
    </span>
  );
}
