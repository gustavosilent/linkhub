import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@vercel/blob", () => ({ del: vi.fn(), put: vi.fn() }));
import { del } from "@vercel/blob";
import { removePageImage } from "./storage";

const A = "00000000-0000-0000-0000-00000000000a";
const B = "00000000-0000-0000-0000-00000000000b";
const url = (uid: string) => `https://abc123.public.blob.vercel-storage.com/page-images/${uid}/x.jpg`;

describe("removePageImage", () => {
  beforeEach(() => vi.mocked(del).mockClear());
  it("deletes an image in the caller's own folder", async () => {
    await removePageImage(A, url(A));
    expect(del).toHaveBeenCalledWith(url(A));
  });
  it("does not delete from a preview, which shares the production store", async () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    await removePageImage(A, url(A));
    vi.unstubAllEnvs();
    expect(del).not.toHaveBeenCalled();
  });
  it("never deletes another user's image or a foreign URL", async () => {
    await removePageImage(A, url(B));
    await removePageImage(A, `https://evil.example/page-images/${A}/x.jpg`);
    await removePageImage(A, null);
    expect(del).not.toHaveBeenCalled();
  });
});
