import { describe, expect, it, vi } from "vitest";
vi.mock("./index", () => ({ mergeLinks: (l: unknown[]) => l }));
import { parseMusicUrl, urlKey } from "./fromUrl";

describe("parseMusicUrl", () => {
  it.each([
    ["https://open.spotify.com/artist/4Z8W4fKeB5YxbusRsdQVPb?si=abc", "spotify", "artist", "4Z8W4fKeB5YxbusRsdQVPb"],
    ["https://open.spotify.com/intl-pt/album/6dVIqQ8qmQ5GBnJ9shOYGE", "spotify", "release", "6dVIqQ8qmQ5GBnJ9shOYGE"],
    ["https://www.deezer.com/en/artist/399", "deezer", "artist", "399"],
    ["https://www.deezer.com/album/14879699", "deezer", "release", "14879699"],
    ["https://music.apple.com/us/artist/radiohead/657515", "apple_music", "artist", "657515"],
    ["https://itunes.apple.com/us/artist/id657515", "apple_music", "artist", "657515"],
    ["https://music.apple.com/us/album/ok-computer/1097861387?uo=4", "apple_music", "release", "1097861387"],
    ["https://soundcloud.com/radiohead", "soundcloud", "artist", "radiohead"],
    ["https://soundcloud.com/radiohead/sets/ok-computer", "soundcloud", "release", "radiohead"],
  ])("%s", (url, platform, kind, id) => {
    expect(parseMusicUrl(url)).toMatchObject({ platform, kind, id });
  });
  it.each([
    "https://open.spotify.com/track/4Z8W4fKeB5YxbusRsdQVPb", "https://open.spotify.com.evil.io/artist/4Z8W4fKeB5YxbusRsdQVPb",
    "https://evil.io/open.spotify.com/artist/4Z8W4fKeB5YxbusRsdQVPb", "https://soundcloud.com/discover", "https://example.com",
    "javascript:alert(1)", "https://127.0.0.1/artist/1", "", "not a url",
  ])("rejects %s", (u) => expect(parseMusicUrl(u)).toBeNull());
});

describe("urlKey", () => {
  it("treats different spellings of the same Apple artist as equal", () => {
    expect(urlKey("https://itunes.apple.com/us/artist/id657515")).toBe(urlKey("https://music.apple.com/gb/artist/657515"));
  });
  it("ignores tracking params and www", () => {
    expect(urlKey("https://www.deezer.com/artist/399?utm_source=x")).toBe(urlKey("https://deezer.com/fr/artist/399"));
  });
  it("distinguishes artists from albums with the same id", () => {
    expect(urlKey("https://www.deezer.com/artist/399")).not.toBe(urlKey("https://www.deezer.com/album/399"));
  });
});
