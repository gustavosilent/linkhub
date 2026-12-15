import {
  siApplemusic, siBandcamp, siBeatport, siDeezer, siFacebook, siInstagram, siPatreon, siSoundcloud,
  siSpotify, siThreads, siTidal, siTiktok, siX, siYoutube, siYoutubemusic,
} from "simple-icons";
import type { Platform } from "@/lib/discovery/types";

interface Brand { path: string; hex: string }
const BRANDS: Partial<Record<Platform, Brand>> = {
  spotify: siSpotify, apple_music: siApplemusic, youtube: siYoutube, youtube_music: siYoutubemusic, bandcamp: siBandcamp,
  soundcloud: siSoundcloud, deezer: siDeezer, tidal: siTidal, beatport: siBeatport, instagram: siInstagram,
  facebook: siFacebook, tiktok: siTiktok, x: siX, threads: siThreads, patreon: siPatreon,
};
// Simple generic glyphs for platforms without a brand logo in the icon set.
const GENERIC: Partial<Record<Platform, string>> = {
  amazon_music: "M9 3v10.26A4 4 0 1 0 11 17V7h6V3H9z",
  website: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm6.9 9h-3.1a15.6 15.6 0 0 0-1.2-5.2A8 8 0 0 1 18.9 11zM12 4c.8 1.1 1.7 3.1 1.8 7h-3.6C10.3 7.1 11.2 5.1 12 4zM9.4 5.8A15.6 15.6 0 0 0 8.2 11H5.1a8 8 0 0 1 4.3-5.2zM5.1 13h3.1c.1 1.9.5 3.7 1.2 5.2A8 8 0 0 1 5.1 13zm6.9 7c-.8-1.1-1.7-3.1-1.8-7h3.6c-.1 3.9-1 5.9-1.8 7zm2.6-1.8c.7-1.5 1.1-3.3 1.2-5.2h3.1a8 8 0 0 1-4.3 5.2z",
  other: "M10.6 13.4a1 1 0 0 1 0-1.4l3-3a3 3 0 1 1 4.2 4.2l-1.5 1.5-1.4-1.4 1.5-1.5a1 1 0 0 0-1.4-1.4l-3 3a1 1 0 0 1-1.4 0zm2.8-2.8a1 1 0 0 1 0 1.4l-3 3a3 3 0 1 1-4.2-4.2l1.5-1.5 1.4 1.4-1.5 1.5a1 1 0 0 0 1.4 1.4l3-3a1 1 0 0 1 1.4 0z",
};

const SOCIAL = new Set<Platform>(["instagram", "facebook", "tiktok", "x", "threads", "patreon"]);
export const isSocial = (p: string) => SOCIAL.has(p as Platform);

function luminance(hex: string): number {
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Brand logo on a round brand-coloured chip (icon colour chosen for contrast). Decorative: the link text carries the name. */
export function PlatformIcon({ platform, size = 40, chip = true }: { platform: string; size?: number; chip?: boolean }) {
  const brand = BRANDS[platform as Platform];
  const path = brand?.path ?? GENERIC[platform as Platform] ?? GENERIC.other!;
  const bg = brand ? `#${brand.hex}` : "#52525b";
  const fg = brand && luminance(brand.hex) > 0.45 ? "#000" : "#fff";
  const icon = Math.round(size * 0.55);
  if (!chip) {
    return <svg aria-hidden="true" viewBox="0 0 24 24" width={icon} height={icon} fill="currentColor"><path d={path} /></svg>;
  }
  return (
    <span aria-hidden="true" className="inline-flex shrink-0 items-center justify-center rounded-full" style={{ width: size, height: size, background: bg }}>
      <svg viewBox="0 0 24 24" width={icon} height={icon} fill={fg}><path d={path} /></svg>
    </span>
  );
}
