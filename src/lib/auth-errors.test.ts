import { describe, expect, it } from "vitest";
import { logSafe, waitMessage } from "./auth-errors";

describe("waitMessage", () => {
  it("gives seconds for short waits and minutes for long ones", () => {
    expect(waitMessage(42)).toBe("Please wait 42 seconds before requesting another link.");
    expect(waitMessage(1)).toMatch(/a few seconds/);
    expect(waitMessage(3000)).toMatch(/50 minutes/);
  });
});

describe("logSafe", () => {
  it("masks email addresses", () => {
    expect(logSafe({ status: 400, code: "x", message: "Email address \"jane@example.com\" is invalid" })).not.toMatch(/jane@example/);
  });
});
