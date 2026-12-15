import { describe, expect, it } from "vitest";
import { albumKey, overlap } from "./cross";

describe("albumKey / overlap", () => {
  it("ignores Single/EP suffixes, edition tags, case and punctuation", () => {
    expect(albumKey("Hello - Single")).toBe(albumKey("hello"));
    expect(albumKey("Night Drive - EP")).toBe(albumKey("Night Drive"));
    expect(albumKey("Great Album (Deluxe Edition)")).toBe(albumKey("Great Album"));
    expect(albumKey("Great Album [Remastered 2020]")).toBe(albumKey("Great Album"));
  });
  it("counts distinct shared titles", () => {
    expect(overlap(["A", "B - Single", "C"], ["b", "C (Deluxe)", "D"])).toBe(2);
    expect(overlap(["A"], ["B"])).toBe(0);
    expect(overlap([], ["B"])).toBe(0);
  });
  it("does not match different albums that merely share words", () => {
    expect(overlap(["OK Computer"], ["OK Computer OKNOTOK 1997 2017"])).toBe(0);
  });
});
