import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const query = vi.fn();
vi.mock("@/lib/db", () => ({ getPool: () => ({ query }) }));
import { throttle } from "./throttle";

describe("throttle", () => {
  it("allows up to the limit, then returns the seconds to wait", async () => {
    query.mockResolvedValueOnce({ rows: [{ count: 5, wait: 30 }] }).mockResolvedValueOnce({ rows: [{ count: 6, wait: 30 }] });
    expect(await throttle("k", 5, 60)).toBe(0);
    expect(await throttle("k", 5, 60)).toBe(30);
  });
  it("never sends the raw key to the database", async () => {
    query.mockResolvedValueOnce({ rows: [{ count: 1, wait: 60 }] });
    await throttle("send-min:jane@example.com", 1, 60);
    expect(JSON.stringify(query.mock.lastCall)).not.toContain("jane@example.com");
  });
});
