import { describe, expect, it } from "vitest";
import { getClientIp, isPrivateOrLoopback } from "./client-ip";

function makeRequest(headers: Record<string, string>): Request {
  return new Request("https://example.com/", { headers });
}

describe("getClientIp", () => {
  it("extracts the leftmost IP from X-Forwarded-For", () => {
    const r = makeRequest({ "x-forwarded-for": "1.2.3.4, 10.0.0.1, 172.16.0.1" });
    expect(getClientIp(r)).toBe("1.2.3.4");
  });

  it("trims whitespace around the leftmost IP", () => {
    const r = makeRequest({ "x-forwarded-for": "  1.2.3.4  , 10.0.0.1" });
    expect(getClientIp(r)).toBe("1.2.3.4");
  });

  it("falls back to X-Real-IP when XFF is missing", () => {
    const r = makeRequest({ "x-real-ip": "5.6.7.8" });
    expect(getClientIp(r)).toBe("5.6.7.8");
  });

  it("returns null when no IP header is present", () => {
    const r = makeRequest({});
    expect(getClientIp(r)).toBeNull();
  });

  it("returns null for empty XFF value", () => {
    const r = makeRequest({ "x-forwarded-for": "" });
    expect(getClientIp(r)).toBeNull();
  });

  it("returns null for whitespace-only XFF value", () => {
    const r = makeRequest({ "x-forwarded-for": "   " });
    expect(getClientIp(r)).toBeNull();
  });

  it("strips :PORT from IPv4 XFF value (HAProxy-style proxy chain)", () => {
    const r = makeRequest({ "x-forwarded-for": "1.2.3.4:54321" });
    expect(getClientIp(r)).toBe("1.2.3.4");
  });

  it("strips :PORT from IPv4 X-Real-IP fallback", () => {
    const r = makeRequest({ "x-real-ip": "5.6.7.8:443" });
    expect(getClientIp(r)).toBe("5.6.7.8");
  });

  it("leaves IPv6 untouched (port stripping is IPv4-only)", () => {
    const r = makeRequest({ "x-forwarded-for": "2001:db8::1" });
    expect(getClientIp(r)).toBe("2001:db8::1");
  });
});

describe("isPrivateOrLoopback", () => {
  it.each([
    "10.0.0.1",
    "10.255.255.255",
    "172.16.0.1",
    "172.31.255.254",
    "192.168.1.1",
    "127.0.0.1",
    "127.0.0.53",
    "169.254.10.20",
    "::1",
    "::",
    "fc00::1",
    "fd12:3456:789a::1",
    "fe80::1",
    "::ffff:10.0.0.1",
    "::ffff:127.0.0.1",
  ])("returns true for private/loopback: %s", (ip) => {
    expect(isPrivateOrLoopback(ip)).toBe(true);
  });

  it.each([
    "8.8.8.8",
    "1.1.1.1",
    "172.15.0.1", // just outside 172.16.0.0/12
    "172.32.0.1", // just outside 172.16.0.0/12
    "192.167.1.1", // just outside 192.168.0.0/16
    "169.255.0.1", // just outside link-local
    "11.0.0.1",
    "126.0.0.1",
    "128.0.0.1",
    "2001:db8::1", // public-ish IPv6 (RFC documentation prefix, not private)
    "::ffff:8.8.8.8",
  ])("returns false for public: %s", (ip) => {
    expect(isPrivateOrLoopback(ip)).toBe(false);
  });

  it("returns false for malformed input", () => {
    expect(isPrivateOrLoopback("not-an-ip")).toBe(false);
    expect(isPrivateOrLoopback("")).toBe(false);
    expect(isPrivateOrLoopback("1.2.3")).toBe(false);
    expect(isPrivateOrLoopback("999.0.0.1")).toBe(false);
  });
});
