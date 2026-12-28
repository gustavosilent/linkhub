import { describe, expect, it } from "vitest";
import { hubDescription } from "./seo";

describe("hubDescription", () => {
  it("uses bio when provided and clamps long bios cleanly", () => {
    expect(hubDescription({ title: "Alex", bio: "  Builder  & musician.  ", links: [] })).toBe("Builder & musician.");
    const long = "a".repeat(200);
    const out = hubDescription({ title: "Alex", bio: long, links: [] });
    expect(out.length).toBeLessThanOrEqual(160);
    expect(out.endsWith("…")).toBe(true);
  });

  it("summarizes up to 4 unique categories when bio is empty", () => {
    expect(
      hubDescription({
        title: "Alex Rivera",
        bio: null,
        links: [
          { section: "Projects" },
          { section: "Music" },
          { section: "Projects" },
          { section: "Social" },
          { section: "Community" },
          { section: "Shop" },
        ],
      }),
    ).toBe("Alex Rivera — Projects, Music, Social, Community. One link to everything on LinkHub.");
  });

  it("uses universal fallback copy when there is no bio or category", () => {
    expect(hubDescription({ title: "Studio", bio: null, links: [{ section: null }] })).toBe(
      "Studio — all links, projects, and profiles in one place on LinkHub.",
    );
  });

  it("formats sub-page descriptions cleanly", () => {
    expect(
      hubDescription({ title: "Midnight EP", rootTitle: "Alex Rivera", isRelease: true, bio: null, links: [] }),
    ).toBe("Midnight EP · Alex Rivera — links and details on LinkHub.");
  });
});
