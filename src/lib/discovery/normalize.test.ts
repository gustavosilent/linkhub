import { describe, expect, it } from "vitest";
import { dedupeByUrl, detectPlatform, normalizeUrl } from "./normalize";

describe("normalizeUrl", () => {
  it("upgrades http, strips tracking and fragments", () => {
    expect(normalizeUrl("http://Open.Spotify.com/artist/abc?si=xyz&utm_source=a#frag")).toBe(
      "https://open.spotify.com/artist/abc",
    );
  });
  it("keeps meaningful query params", () => {
    expect(normalizeUrl("https://www.youtube.com/watch?v=abc&utm_medium=x")).toBe("https://www.youtube.com/watch?v=abc");
  });
  it("drops the bare trailing slash", () => {
    expect(normalizeUrl("https://example.com/")).toBe("https://example.com");
  });
  it.each([
    "javascript:alert(1)", "data:text/html,hi", "ftp://example.com/x", "file:///etc/passwd",
    "https://user:pw@example.com/", "https://example.com:8443/", "https://127.0.0.1/", "https://[::1]/",
    "https://169.254.169.254/latest/meta-data", "https://localhost/", "https://intranet/", "https://foo.local/",
    "https://exa mple.com/", "", "not a url", "https://2130706433/",
  ])("rejects %s", (u) => {
    expect(normalizeUrl(u)).toBeNull();
  });
  it("rejects over-long URLs", () => {
    expect(normalizeUrl("https://example.com/" + "a".repeat(2100))).toBeNull();
  });
  it("accepts IDN hosts via punycode", () => {
    expect(normalizeUrl("https://bücher.example/x")).toBe("https://xn--bcher-kva.example/x");
  });
});

describe("detectPlatform", () => {
  it.each([
    ["https://open.spotify.com/artist/1", "spotify"],
    ["https://music.apple.com/us/album/x/1", "apple_music"],
    ["https://music.youtube.com/channel/1", "youtube_music"],
    ["https://www.youtube.com/@a", "youtube"],
    ["https://artist.bandcamp.com", "bandcamp"],
    ["https://music.amazon.co.uk/artists/1", "amazon_music"],
    ["https://twitter.com/a", "x"],
    ["https://www.elasticstage.com/shop/some-vinyl", "elastic_stage"],
    ["https://www.figma.com/file/abc", "figma"],
    ["https://dribbble.com/alex", "dribbble"],
    ["https://www.behance.net/alex", "behance"],
    ["https://alex.notion.site/notes", "notion"],
    ["https://my-app.vercel.app", "vercel"],
    ["https://www.producthunt.com/products/demo", "producthunt"],
    ["https://alex.gumroad.com/l/synth", "gumroad"],
    ["https://shop.myshopify.com", "shopify"],
    ["https://calendly.com/alex/30min", "calendly"],
    ["https://podcasts.apple.com/us/podcast/demo/id123", "apple_podcasts"],
    ["https://notelasticstage.com/a", "other"],
    ["https://evilspotify.com/a", "other"],
    ["https://spotify.com.evil.io/a", "other"],
  ])("%s → %s", (u, p) => expect(detectPlatform(u)).toBe(p));
  it("uses MusicBrainz relation hints for custom domains", () => {
    expect(detectPlatform("https://music.band.example", "bandcamp")).toBe("bandcamp");
    expect(detectPlatform("https://band.example", "official homepage")).toBe("website");
  });
});

describe("dedupeByUrl", () => {
  it("is case and trailing-slash insensitive, keeps first", () => {
    const out = dedupeByUrl([{ url: "https://a.com/X/" }, { url: "https://a.com/x" }, { url: "https://b.com" }]);
    expect(out).toHaveLength(2);
    expect(out[0].url).toBe("https://a.com/X/");
  });
});
