import { describe, expect, it } from "vitest";
import { formatRemaining, nextMonthStart, nextQuotaReset } from "./quota-time";

describe("nextQuotaReset", () => {
  it.each([
    ["2026-12-28T00:00:00.000Z", "2026-12-29T00:00:00.000Z"],
    ["2026-12-28T23:59:59.999Z", "2026-12-29T00:00:00.000Z"],
    ["2026-12-31T12:00:00.000Z", "2027-01-01T00:00:00.000Z"],
  ])("%s resets at %s", (now, reset) => expect(new Date(nextQuotaReset(Date.parse(now))).toISOString()).toBe(reset));
});

describe("formatRemaining", () => {
  it("formats hours, minutes and seconds and never goes negative", () => {
    expect(formatRemaining(3 * 3600_000 + 5 * 60_000 + 9_000)).toBe("03:05:09");
    expect(formatRemaining(-5)).toBe("00:00:00");
  });
});

describe("monthly reset", () => {
  it("is the first of the next month, across years", () => {
    expect(new Date(nextMonthStart(Date.parse("2026-12-31T23:59:59Z"))).toISOString()).toBe("2027-01-01T00:00:00.000Z");
  });
  it("shows days for long waits", () => expect(formatRemaining(5 * 86_400_000)).toBe("5 days"));
});
