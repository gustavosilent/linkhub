import { describe, expect, it } from "vitest";
import { rateLimit } from "./ratelimit";

describe("rateLimit", () => {
  it("allows up to the limit then blocks, and resets after the window", () => {
    const k = "t:" + Math.random();
    expect([1, 2, 3].map(() => rateLimit(k, 3, 1000, 0))).toEqual([true, true, true]);
    expect(rateLimit(k, 3, 1000, 10)).toBe(false);
    expect(rateLimit(k, 3, 1000, 1001)).toBe(true);
  });
  it("tracks keys independently", () => {
    expect(rateLimit("a:x", 1, 1000, 0)).toBe(true);
    expect(rateLimit("b:x", 1, 1000, 0)).toBe(true);
  });
});
