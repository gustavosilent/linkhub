import { describe, expect, it } from "vitest";
import { classifyDevice, countryCode, isBot, referrerHost } from "./clicks";

describe("clicks helpers", () => {
  it("detects bots and missing UAs", () => {
    expect(isBot("Mozilla/5.0 (compatible; Googlebot/2.1)")).toBe(true);
    expect(isBot("facebookexternalhit/1.1")).toBe(true);
    expect(isBot(null)).toBe(true);
    expect(isBot("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit Safari")).toBe(false);
  });
  it("classifies devices", () => {
    expect(classifyDevice("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)")).toBe("mobile");
    expect(classifyDevice("Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)")).toBe("tablet");
    expect(classifyDevice("Mozilla/5.0 (Linux; Android 14; Pixel 8) Mobile Safari")).toBe("mobile");
    expect(classifyDevice("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)")).toBe("desktop");
  });
  it("keeps only the referrer host", () => {
    expect(referrerHost("https://www.instagram.com/stories/abc?token=secret")).toBe("www.instagram.com");
    expect(referrerHost("garbage")).toBeNull();
    expect(referrerHost(null)).toBeNull();
  });
  it("validates country codes", () => {
    expect(countryCode("br")).toBe("BR");
    expect(countryCode("XXX")).toBeNull();
    expect(countryCode("'; drop")).toBeNull();
  });
});
