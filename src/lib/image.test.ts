import { describe, expect, it } from "vitest";
import { isImportableImageHost, sniffImage, blobPathFromUrl } from "./image";

const bytes = (...n: number[]) => new Uint8Array(n);

describe("sniffImage", () => {
  it("detects jpeg, png and webp by magic bytes", () => {
    expect(sniffImage(bytes(0xff, 0xd8, 0xff, 0xe0, 0))?.ext).toBe("jpg");
    expect(sniffImage(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0))?.ext).toBe("png");
    const webp = new Uint8Array(16); webp.set([..."RIFF"].map((c) => c.charCodeAt(0))); webp.set([..."WEBP"].map((c) => c.charCodeAt(0)), 8);
    expect(sniffImage(webp)?.mime).toBe("image/webp");
  });
  it("rejects html, svg, gif, scripts and tiny inputs", () => {
    const enc = (s: string) => new TextEncoder().encode(s);
    for (const s of ["<html><script>alert(1)</script>", "<svg xmlns='http://www.w3.org/2000/svg'/>", "GIF89a......", "RIFF....WAVE"]) {
      expect(sniffImage(enc(s))).toBeNull();
    }
    expect(sniffImage(new Uint8Array(0))).toBeNull();
    expect(sniffImage(bytes(0xff, 0xd8))).toBeNull();
  });
});

describe("blobPathFromUrl", () => {
  const host = "abc123.public.blob.vercel-storage.com";
  const uid = "00000000-0000-0000-0000-00000000000a";
  const ok = `https://${host}/page-images/${uid}/bg-1.jpg`;
  it("extracts only our own object paths", () => {
    expect(blobPathFromUrl(ok, host)).toBe(`page-images/${uid}/bg-1.jpg`);
    expect(blobPathFromUrl(ok, "other.public.blob.vercel-storage.com")).toBeNull();
    expect(blobPathFromUrl(`https://evil.example/page-images/${uid}/x.jpg`, host)).toBeNull();
    expect(blobPathFromUrl(`https://${host}.evil.example/page-images/${uid}/x.jpg`, undefined)).toBeNull();
    expect(blobPathFromUrl(ok.replace("bg-1.jpg", "../../etc"), host)).toBeNull();
    expect(blobPathFromUrl(null, host)).toBeNull();
  });
});

describe("isImportableImageHost", () => {
  it.each([
    ["https://cdn-images.dzcdn.net/images/artist/x/1000x1000.jpg", true],
    ["https://e-cdns-images.dzcdn.net/a.jpg", true],
    ["https://coverartarchive.org/release-group/x/front-500", true],
    ["http://cdn-images.dzcdn.net/a.jpg", false],
    ["https://dzcdn.net.evil.io/a.jpg", false],
    ["https://evildzcdn.net/a.jpg", false],
    ["https://127.0.0.1/a.jpg", false],
    ["https://user@cdn-images.dzcdn.net/a.jpg", false],
    ["https://cdn-images.dzcdn.net:8443/a.jpg", false],
    ["not a url", false],
  ])("%s → %s", (u, expected) => expect(isImportableImageHost(u)).toBe(expected));
});
