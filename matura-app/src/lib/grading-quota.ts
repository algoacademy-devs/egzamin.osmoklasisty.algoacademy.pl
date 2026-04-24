import "server-only";
import { createHash } from "node:crypto";

/**
 * Hash a client IP with a secret pepper for storage in the
 * `anon_grade_counters` table. Raw IP is PII per GDPR — this hash
 * lets us count "unique anon devices" without retaining identifiable
 * data. Pepper rotation = effective forget for anon quota counts.
 *
 * Pepper source (caller's responsibility): `process.env.GRADING_IP_PEPPER`.
 * Without it, throws — this is a hard requirement, do not fall back to
 * no-pepper hashing.
 *
 * @throws Error when pepper is empty or whitespace-only.
 */
export function hashClientIp(ip: string, pepper: string): string {
  if (!pepper || !pepper.trim()) {
    throw new Error("hashClientIp: pepper is required (set GRADING_IP_PEPPER env)");
  }
  return createHash("sha256").update(`${ip}|${pepper}`).digest("hex");
}
