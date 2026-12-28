import { describe, expect, it } from "vitest";
import { cleanPastedSlug, cleanPastedUrl } from "./paste";

describe("cleanPastedUrl", () => {
  it("preserves exact casing and query params on clean URLs", () => {
    expect(cleanPastedUrl("https://open.spotify.com/artist/4tZwfgrHOc3mvqYlEYSvVi?si=abc")).toBe(
      "https://open.spotify.com/artist/4tZwfgrHOc3mvqYlEYSvVi?si=abc",
    );
  });

  it("strips zero-width characters, whitespace, and newlines", () => {
    expect(cleanPastedUrl(" \n https://example.com/page\u200b\uFEFF \t")).toBe("https://example.com/page");
  });

  it("extracts URL from share-sheet text snippets and trims trailing punctuation", () => {
    expect(cleanPastedUrl("Listen to this: https://open.spotify.com/artist/4tZwfgrHOc3mvqYlEYSvVi! Check it")).toBe(
      "https://open.spotify.com/artist/4tZwfgrHOc3mvqYlEYSvVi",
    );
    expect(cleanPastedUrl("(https://github.com/alexrivera/synthpad),")).toBe("https://github.com/alexrivera/synthpad");
  });

  it("keeps domain-only URLs without scheme", () => {
    expect(cleanPastedUrl("  example.com/my-work  ")).toBe("example.com/my-work");
  });

  it("returns empty string for empty or invisible-only input", () => {
    expect(cleanPastedUrl(" \u200b\n ")).toBe("");
  });
});

describe("cleanPastedSlug", () => {
  it("slugifies plain names and accents", () => {
    expect(cleanPastedSlug("Estúdio La Fenêtre!")).toBe("estudio-la-fenetre");
  });

  it("extracts last path segment from a pasted URL", () => {
    expect(cleanPastedSlug("https://studiolafenetre.com/My Studio!")).toBe("my-studio");
    expect(cleanPastedSlug("https://example.com/artists/alex-rivera/")).toBe("alex-rivera");
  });

  it("falls back to first hostname label for root URLs", () => {
    expect(cleanPastedSlug("https://www.studiolafenetre.com")).toBe("studiolafenetre");
  });

  it("clamps result to 40 chars", () => {
    const out = cleanPastedSlug("a very long studio name that keeps going and going forever and ever");
    expect(out.length).toBeLessThanOrEqual(40);
    expect(out.endsWith("-")).toBe(false);
  });
});
