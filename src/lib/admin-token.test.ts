import { describe, expect, it } from "vitest";
import { issueToken, passwordMatches, tokenValid, usablePassword } from "./admin-token";

const secret = "s".repeat(32);
const password = "correct horse battery staple";

describe("admin token", () => {
  it("refuses missing or short passwords", () => {
    expect(usablePassword(undefined)).toBe(false);
    expect(usablePassword("short-password")).toBe(false);
    expect(usablePassword(password)).toBe(true);
  });
  it("matches only the exact password", () => {
    expect(passwordMatches(password, password)).toBe(true);
    expect(passwordMatches(password + " ", password)).toBe(false);
  });
  it("accepts its own token until it expires", () => {
    const t = issueToken(secret, password, 0);
    expect(tokenValid(t, secret, password, 1000)).toBe(true);
    expect(tokenValid(t, secret, password, 3 * 60 * 60 * 1000)).toBe(false);
  });
  it("rejects tampering and a changed password", () => {
    const t = issueToken(secret, password, 0);
    expect(tokenValid(t.replace(/^\d+/, "9999999999"), secret, password, 0)).toBe(false);
    expect(tokenValid(t, secret, "another long password here", 0)).toBe(false);
    expect(tokenValid(undefined, secret, password, 0)).toBe(false);
    expect(tokenValid("garbage", secret, password, 0)).toBe(false);
  });
});
