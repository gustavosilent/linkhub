import {
  siApplemusic, siApplepodcasts, siBandcamp, siBeatport, siBehance, siBluesky, siBuymeacoffee, siCalendly,
  siDeezer, siDiscord, siDribbble, siEtsy, siFacebook, siFigma, siFlickr, siGithub, siGooglephotos, siGumroad,
  siInstagram, siKofi, siMedium, siMeetup, siMixcloud, siNotion, siPatreon, siPinterest, siProducthunt,
  siReddit, siShopify, siSoundcloud, siSpotify, siSubstack, siTelegram, siThreads, siTidal, siTiktok,
  siTwitch, siVercel, siVimeo, siWhatsapp, siX, siYoutube, siYoutubemusic,
} from "simple-icons";
import type { Platform } from "@/lib/discovery/types";

interface Brand { path: string; hex: string }
const BRANDS: Partial<Record<Platform, Brand>> = {
  spotify: siSpotify, apple_music: siApplemusic, apple_podcasts: siApplepodcasts, youtube: siYoutube,
  youtube_music: siYoutubemusic, bandcamp: siBandcamp, soundcloud: siSoundcloud, deezer: siDeezer,
  tidal: siTidal, beatport: siBeatport, instagram: siInstagram, facebook: siFacebook, tiktok: siTiktok,
  x: siX, threads: siThreads, patreon: siPatreon, github: siGithub, bluesky: siBluesky, reddit: siReddit,
  pinterest: siPinterest, twitch: siTwitch, vimeo: siVimeo, mixcloud: siMixcloud, whatsapp: siWhatsapp,
  telegram: siTelegram, discord: siDiscord, meetup: siMeetup, calendly: siCalendly,
  google_photos: siGooglephotos, flickr: siFlickr, substack: siSubstack, medium: siMedium, kofi: siKofi,
  buymeacoffee: siBuymeacoffee, etsy: siEtsy, gumroad: siGumroad, shopify: siShopify, figma: siFigma,
  dribbble: siDribbble, behance: siBehance, notion: siNotion, vercel: siVercel, producthunt: siProducthunt,
};

const GLYPHS: Partial<Record<Platform, [color: string, path: string]>> = {
  website: ["#F4F2EE", "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9S9.5 5.5 12 3z"],
  portfolio: ["#F4F2EE", "M3 7h18v12H3zM8 7V4h8v3M3 12h18"],
  shop: ["#F59E0B", "M5 8h14l-1 12H6L5 8zM9 8V7a3 3 0 0 1 6 0v1"],
  photos: ["#F4F2EE", "M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 6M15 9h.01"],
  video: ["#FF2A1F", "M3 6h12v12H3zM15 10l6-3v10l-6-3"],
  group: ["#F4F2EE", "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 19c0-3 2.7-5 6-5s6 2 6 5M16 5.5a3 3 0 0 1 0 5.5M17.5 14.5c2 .7 3.5 2.3 3.5 4.5"],
  event: ["#22C55E", "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4"],
  article: ["#F4F2EE", "M6 3h9l4 4v14H6zM15 3v4h4M9 12h7M9 16h7"],
  eventbrite: ["#F05537", "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4"],
  linkedin: ["#0A66C2", "M7 10v8M7 6h.01M12 18v-8M12 13c0-2 1.5-3 3-3s2.5 1 2.5 3v5"],
  elastic_stage: ["#F4F2EE", "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 12h.01"],
  amazon_music: ["#3B82F6", "M9 18V5h10v11M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM19 16a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z"],
  other: ["#FF2A1F", "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"],
};

/** Sharp Swiss monochrome square icon with a razor-thin bottom brand accent bar. */
export function PlatformIcon({ platform, size = 38 }: { platform: string; size?: number }) {
  const brand = BRANDS[platform as Platform];
  const [glyphColor, path] = GLYPHS[platform as Platform] ?? GLYPHS.other!;
  const accent = brand ? (brand.hex.toLowerCase() === "000000" ? "#F4F2EE" : `#${brand.hex}`) : glyphColor;
  const icon = Math.round(size * 0.48);
  return (
    <span
      aria-hidden="true"
      className="inline-flex shrink-0 items-center justify-center rounded-none border border-[var(--line)] border-b-2 bg-[#111111] text-[#F4F2EE]"
      style={{ width: size, height: size, borderBottomColor: accent }}
    >
      {brand ? (
        <svg viewBox="0 0 24 24" width={icon} height={icon} fill="#F4F2EE">
          <path d={brand.path} />
        </svg>
      ) : (
        <svg
          viewBox="0 0 24 24"
          width={icon}
          height={icon}
          fill="none"
          stroke="#F4F2EE"
          strokeWidth="1.6"
          strokeLinecap="square"
          strokeLinejoin="miter"
        >
          <path d={path} />
        </svg>
      )}
    </span>
  );
}
