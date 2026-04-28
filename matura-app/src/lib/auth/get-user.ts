import "server-only";
import { createHash } from "crypto";
import { cache } from "react";
import { headers } from "next/headers";

export type MaturaUser = {
  id: string;
  email: string;
  name: string | null;
  role: string;
  imageUrl: string | null;
};

// SSO model: algoacademy.pl owns the user + session tables. We trust the
// session cookie (`Domain=.algoacademy.pl`, shared across subdomains) and
// validate it over HTTP against algoacademy.pl's /api/auth/matura-check on
// every server request. `cache()` dedupes within a single render tree.
//
// AUTH_URL: base URL of the primary app. Defaults to production.
// DEV_MOCK_USER_EMAIL: escape hatch for running matura-app without
// algoacademy.pl running locally. Ignored in production builds.
const AUTH_URL = process.env.AUTH_URL ?? "https://www.algoacademy.pl";
const DEV_MOCK_USER_EMAIL = process.env.DEV_MOCK_USER_EMAIL;

// Fixed namespace UUID for deriving deterministic mock-user IDs from email.
// UUID v5 (SHA-1) — same email always maps to the same DB row across
// restarts/worktrees, but different emails get isolated identities (separate
// quota buckets, separate attempt history). Rotate the email in `.env.local`
// to start fresh. Production never executes this branch.
const DEV_MOCK_NAMESPACE = "f1e1d3c2-7a6b-5e4d-9c8b-3a2f1e0d4c5b";

function mockUserIdFromEmail(email: string): string {
  const nsBytes = Buffer.from(DEV_MOCK_NAMESPACE.replace(/-/g, ""), "hex");
  const hash = createHash("sha1")
    .update(nsBytes)
    .update(email)
    .digest();
  const bytes = Buffer.from(hash.subarray(0, 16));
  bytes[6] = (bytes[6]! & 0x0f) | 0x50; // version 5
  bytes[8] = (bytes[8]! & 0x3f) | 0x80; // RFC 4122 variant
  const hex = bytes.toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

export const getUser = cache(async (): Promise<MaturaUser | null> => {
  if (process.env.NODE_ENV !== "production" && DEV_MOCK_USER_EMAIL) {
    // Deterministic UUID v5 from email — change DEV_MOCK_USER_EMAIL to
    // rotate identity (and quota bucket). Same email = same DB row, so
    // attempt history persists across restarts within one identity.
    return {
      id: mockUserIdFromEmail(DEV_MOCK_USER_EMAIL),
      email: DEV_MOCK_USER_EMAIL,
      name: DEV_MOCK_USER_EMAIL.split("@")[0] ?? "Dev",
      role: "Student",
      imageUrl: null,
    };
  }

  const cookieHeader = (await headers()).get("cookie") ?? "";
  if (!cookieHeader.includes("better-auth")) return null;

  const res = await fetch(`${AUTH_URL}/api/auth/matura-check`, {
    headers: { cookie: cookieHeader },
    cache: "no-store",
  }).catch(() => null);

  if (!res?.ok) return null;

  const data = (await res.json().catch(() => null)) as
    | { user?: MaturaUser }
    | null;
  return data?.user ?? null;
});
