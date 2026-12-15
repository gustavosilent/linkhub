import { describe, expect, it } from "vitest";
import { escapeLucene, isMbid, relationsToLinks } from "./musicbrainz";
import { matchKey } from "./providers";
import { mergeLinks } from "./index";
import type { DiscoveredLink } from "./types";

const rel = (type: string, resource: string) => ({ type, url: { resource } });

describe("relationsToLinks", () => {
  it("keeps known platforms, drops reference sites and unsafe URLs", () => {
    const links = relationsToLinks([
      rel("allmusic", "https://www.allmusic.com/artist/mn0000326249"),
      rel("wikidata", "https://www.wikidata.org/wiki/Q44190"),
      rel("streaming music", "https://open.spotify.com/artist/4Z8W4fKeB5YxbusRsdQVPb?si=abc"),
      rel("social network", "http://twitter.com/radiohead"),
      rel("official homepage", "http://www.radiohead.com/"),
      rel("bandcamp", "https://radiohead.bandcamp.com/"),
      rel("streaming music", "javascript:alert(1)"),
      rel("streaming music", "https://127.0.0.1/x"),
      { type: "weird" },
    ]);
    expect(links.map((l) => [l.platform, l.url])).toEqual([
      ["spotify", "https://open.spotify.com/artist/4Z8W4fKeB5YxbusRsdQVPb"],
      ["x", "https://twitter.com/radiohead"],
      ["website", "https://www.radiohead.com"],
      ["bandcamp", "https://radiohead.bandcamp.com"],
    ]);
    expect(links.every((l) => l.source === "musicbrainz" && l.status === "unchecked")).toBe(true);
  });
  it("handles missing relations", () => expect(relationsToLinks(undefined)).toEqual([]));
});

describe("escapeLucene / isMbid", () => {
  it("escapes query operators", () => {
    expect(escapeLucene('AC/DC "Back" (in) black*')).toBe('AC\\/DC \\"Back\\" \\(in\\) black\\*');
    expect(escapeLucene("a AND b || c")).toBe("a AND b \\|\\| c");
  });
  it("validates MBIDs", () => {
    expect(isMbid("a74b1b7f-71a5-4011-9441-d0b5e4122711")).toBe(true);
    expect(isMbid("a74b1b7f-71a5-4011-9441-d0b5e4122711/../x")).toBe(false);
    expect(isMbid("")).toBe(false);
  });
});

describe("matchKey", () => {
  it("treats punctuation, case and diacritics as equal", () => {
    expect(matchKey("Beyoncé")).toBe(matchKey("beyonce"));
    expect(matchKey("OK Computer")).toBe(matchKey("ok  computer!"));
    expect(matchKey("Fire & Ice")).toBe(matchKey("Fire and Ice"));
  });
  it("does NOT match covers or reissues", () => {
    expect(matchKey("MCP Performs Radiohead: OK Computer (Instrumental Version)")).not.toBe(matchKey("OK Computer"));
    expect(matchKey("OK Computer OKNOTOK 1997 2017")).not.toBe(matchKey("OK Computer"));
  });
});

const L = (platform: DiscoveredLink["platform"], url: string, source: DiscoveredLink["source"]): DiscoveredLink => ({
  label: platform, url, platform, source, status: "unchecked",
});

describe("mergeLinks", () => {
  it("prefers MusicBrainz and keeps one link per streaming store for releases", () => {
    const merged = mergeLinks(
      [
        L("apple_music", "https://music.apple.com/us/album/x/1", "itunes"),
        L("apple_music", "https://music.apple.com/gb/album/x/1", "musicbrainz"),
        L("deezer", "https://www.deezer.com/album/1", "deezer"),
        L("bandcamp", "https://a.bandcamp.com/album/x", "musicbrainz"),
        L("bandcamp", "https://b.bandcamp.com/album/x", "musicbrainz"),
      ],
      true,
    );
    expect(merged.map((l) => l.url)).toEqual([
      "https://music.apple.com/gb/album/x/1",
      "https://a.bandcamp.com/album/x",
      "https://b.bandcamp.com/album/x",
      "https://www.deezer.com/album/1",
    ]);
  });
  it("keeps several profiles for artists", () => {
    const merged = mergeLinks([L("spotify", "https://open.spotify.com/artist/1", "musicbrainz"), L("spotify", "https://open.spotify.com/artist/2", "musicbrainz")], false);
    expect(merged).toHaveLength(2);
  });
});

describe("mergeLinks de-duplication across spellings", () => {
  it("drops the same Deezer artist (language prefix), Apple artist (itunes vs music) and www/non-www sites", () => {
    const merged = mergeLinks(
      [
        L("deezer", "https://www.deezer.com/artist/399", "musicbrainz"),
        L("deezer", "https://www.deezer.com/en/artist/399", "link"),
        L("apple_music", "https://itunes.apple.com/us/artist/id657515", "musicbrainz"),
        L("apple_music", "https://music.apple.com/gb/artist/657515", "musicbrainz"),
        L("website", "https://radiohead.com", "musicbrainz"),
        L("website", "https://www.radiohead.com", "musicbrainz"),
        L("deezer", "https://www.deezer.com/artist/323887691", "musicbrainz"),
      ],
      false,
    );
    expect(merged.map((l) => l.url)).toEqual([
      "https://www.deezer.com/en/artist/399",
      "https://itunes.apple.com/us/artist/id657515",
      "https://radiohead.com",
      "https://www.deezer.com/artist/323887691",
    ]);
  });
});
