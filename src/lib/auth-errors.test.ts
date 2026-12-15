import { describe, expect, it } from "vitest";
import { describeSignInError, GENERIC_SEND_ERROR, logSafe } from "./auth-errors";

describe("describeSignInError", () => {
  it("explains the per-address cooldown with the seconds", () => {
    expect(describeSignInError({ status: 429, code: "over_email_send_rate_limit", message: "For security purposes, you can only request this after 42 seconds." }))
      .toBe("Please wait 42 seconds before requesting another link.");
  });
  it("does not say '0 seconds'", () => {
    expect(describeSignInError({ status: 429, code: "over_email_send_rate_limit", message: "For security purposes, you can only request this after 0 seconds." }))
      .toBe("Please wait a few seconds before requesting another link.");
  });
  it("maps Supabase validation_failed to the invalid-email message", () => {
    expect(describeSignInError({ status: 400, code: "validation_failed", message: "Unable to validate email address: invalid format" })).toMatch(/invalid/);
  });
  it("explains the project-wide email rate limit", () => {
    expect(describeSignInError({ status: 429, code: "over_email_send_rate_limit", message: "email rate limit exceeded" })).toMatch(/Too many sign-in emails/);
  });
  it("handles generic 429 and invalid email", () => {
    expect(describeSignInError({ status: 429 })).toMatch(/Too many attempts/);
    expect(describeSignInError({ code: "email_address_invalid" })).toMatch(/invalid/);
  });
  it("falls back to the generic message and never leaks raw text", () => {
    const out = describeSignInError({ status: 500, message: "relation \"secret_table\" does not exist" });
    expect(out).toBe(GENERIC_SEND_ERROR);
    expect(out).not.toMatch(/secret_table/);
  });
});

describe("logSafe", () => {
  it("masks email addresses", () => {
    expect(logSafe({ status: 400, code: "x", message: "Email address \"jane@example.com\" is invalid" })).not.toMatch(/jane@example/);
  });
});
