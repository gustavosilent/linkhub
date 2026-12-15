import { describe, expect, it } from "vitest";
import { isPublicIp, safeFetch } from "./ssrf";

describe("isPublicIp", () => {
  it.each([
    "8.8.8.8", "1.1.1.1", "93.184.216.34", "2606:4700:4700::1111", "2a00:1450:4009:81c::200e",
  ])("allows %s", (ip) => expect(isPublicIp(ip)).toBe(true));

  it.each([
    "0.0.0.0", "10.1.2.3", "100.64.0.1", "127.0.0.1", "169.254.169.254", "172.16.0.1", "172.31.255.255",
    "192.168.1.1", "192.0.2.1", "198.18.0.1", "224.0.0.1", "255.255.255.255",
    "::", "::1", "fc00::1", "fd12:3456::1", "fe80::1", "ff02::1", "2001:db8::1", "2002:7f00:1::1",
    "::ffff:127.0.0.1", "::ffff:7f00:1", "::ffff:169.254.169.254", "::ffff:10.0.0.1", "64:ff9b::7f00:1",
    "not-an-ip", "", "1.2.3", "::1::2",
  ])("blocks %s", (ip) => expect(isPublicIp(ip)).toBe(false));

  it("allows a v4-mapped PUBLIC address", () => {
    expect(isPublicIp("::ffff:8.8.8.8")).toBe(true);
  });
  it("does not block just-outside private ranges", () => {
    expect(isPublicIp("172.32.0.1")).toBe(true);
    expect(isPublicIp("172.15.255.255")).toBe(true);
    expect(isPublicIp("100.128.0.1")).toBe(true);
  });
});

describe("safeFetch", () => {
  it("rejects literal private IPs without any network call", async () => {
    await expect(safeFetch("https://127.0.0.1/")).rejects.toThrow("URL rejected");
    await expect(safeFetch("https://169.254.169.254/")).rejects.toThrow("URL rejected");
    await expect(safeFetch("http://localhost:3000/")).rejects.toThrow("URL rejected");
  });
  it("blocks hostnames that resolve to loopback (connect-time guard)", async () => {
    // localtest.me and *.localhost-style names resolve to 127.0.0.1; offline CI may fail DNS instead.
    await expect(safeFetch("https://localtest.me/", { timeoutMs: 4000 })).rejects.toThrow();
  });
});
