import { describe, expect, it } from "vitest";
import { getClientIp } from "./client-ip";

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
