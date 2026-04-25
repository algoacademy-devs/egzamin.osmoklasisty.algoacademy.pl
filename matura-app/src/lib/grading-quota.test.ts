import { describe, expect, it } from "vitest";
import { hashClientIp } from "./grading-quota";

describe("hashClientIp", () => {
  it("returns a 64-char hex SHA-256 hash", () => {
    const h = hashClientIp("1.2.3.4", "test-pepper");
    expect(h).toMatch(/^[0-9a-f]{64}$/);
  });

  it("is deterministic for the same input", () => {
    expect(hashClientIp("1.2.3.4", "p")).toBe(hashClientIp("1.2.3.4", "p"));
  });

  it("differs when pepper differs", () => {
    const a = hashClientIp("1.2.3.4", "pepperA");
    const b = hashClientIp("1.2.3.4", "pepperB");
    expect(a).not.toBe(b);
  });

  it("differs when IP differs", () => {
    expect(hashClientIp("1.2.3.4", "p")).not.toBe(hashClientIp("1.2.3.5", "p"));
  });

  it("throws when pepper is empty string", () => {
    expect(() => hashClientIp("1.2.3.4", "")).toThrow(/pepper is required/i);
  });

  it("throws when pepper is whitespace only", () => {
    expect(() => hashClientIp("1.2.3.4", "   ")).toThrow(/pepper is required/i);
  });

  it("hashes IPv6 to /64 prefix (different /64 = different hash)", () => {
    const a = hashClientIp("2001:db8:0:1::1", "p");
    const b = hashClientIp("2001:db8:0:2::1", "p");
    expect(a).not.toBe(b); // different /64
  });

  it("hashes IPv6 to /64 prefix (same /64 different host = same hash)", () => {
    const a = hashClientIp("2001:db8:0:1::abcd", "p");
    const b = hashClientIp("2001:db8:0:1::beef", "p");
    expect(a).toBe(b); // same /64, attacker can't bypass via host rotation
  });

  it("hashes IPv4-mapped-IPv6 as IPv4", () => {
    const v4 = hashClientIp("1.2.3.4", "p");
    const mapped = hashClientIp("::ffff:1.2.3.4", "p");
    expect(v4).toBe(mapped);
  });
});
