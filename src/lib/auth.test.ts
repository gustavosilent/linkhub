import { describe, expect, it, vi } from "vitest";
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("next/headers", () => ({ headers: vi.fn() }));
vi.mock("@/lib/auth-server", () => ({ getAuth: vi.fn() }));
vi.mock("@/lib/db", () => ({ getPool: vi.fn() }));
import { safeNext } from "./auth";

describe("safeNext", () => {
  it("allows local paths", () => expect(safeNext("/dashboard/pages/1?x=1")).toBe("/dashboard/pages/1?x=1"));
  it.each([null, undefined, "", "https://evil.com", "//evil.com", "/\\evil.com", "javascript:alert(1)", "evil.com"])(
    "falls back for %s",
    (v) => expect(safeNext(v as string)).toBe("/dashboard"),
  );
});
