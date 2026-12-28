import { describe, expect, it } from "vitest";
import { categoryForPlatform, LINK_CATEGORIES, matchCategoryByName, PLATFORM_GROUPS } from "./categories";
import { PLATFORMS } from "./discovery/types";

describe("categories", () => {
  it("maps creator and project platforms to their expected category", () => {
    expect(categoryForPlatform("spotify")?.id).toBe("music");
    expect(categoryForPlatform("apple_podcasts")?.id).toBe("music");
    expect(categoryForPlatform("github")?.id).toBe("projects");
    expect(categoryForPlatform("figma")?.id).toBe("projects");
    expect(categoryForPlatform("vercel")?.id).toBe("projects");
    expect(categoryForPlatform("instagram")?.id).toBe("social");
    expect(categoryForPlatform("discord")?.id).toBe("community");
    expect(categoryForPlatform("gumroad")?.id).toBe("shop");
    expect(categoryForPlatform("shopify")?.id).toBe("shop");
    expect(categoryForPlatform("substack")?.id).toBe("writing");
    expect(categoryForPlatform("calendly")?.id).toBe("events");
    expect(categoryForPlatform("other")).toBeNull();
  });

  it("matches custom section headings by exact name and keyword", () => {
    expect(matchCategoryByName("Music")?.id).toBe("music");
    expect(matchCategoryByName("My Side Projects")?.id).toBe("projects");
    expect(matchCategoryByName("Social Networks")?.id).toBe("social");
    expect(matchCategoryByName("Merch & Store")?.id).toBe("shop");
    expect(matchCategoryByName("Upcoming Shows")?.id).toBe("events");
    expect(matchCategoryByName("Random Stuff")).toBeNull();
    expect(matchCategoryByName(null)).toBeNull();
    expect(matchCategoryByName("")).toBeNull();
  });

  it("includes every platform exactly once across PLATFORM_GROUPS", () => {
    const grouped = PLATFORM_GROUPS.flatMap((g) => g.platforms);
    expect(new Set(grouped).size).toBe(PLATFORMS.length);
    expect(grouped.length).toBe(PLATFORMS.length);
  });

  it("keeps curated category IDs and names unique", () => {
    expect(new Set(LINK_CATEGORIES.map((c) => c.id)).size).toBe(LINK_CATEGORIES.length);
    expect(new Set(LINK_CATEGORIES.map((c) => c.name)).size).toBe(LINK_CATEGORIES.length);
  });
});
