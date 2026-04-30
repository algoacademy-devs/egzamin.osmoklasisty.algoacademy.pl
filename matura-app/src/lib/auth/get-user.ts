import "server-only";
import { createHash } from "crypto";
import { cache } from "react";
import { headers } from "next/headers";
import { upsertUser } from "@/db/queries";
import { safeLogEvent, errorPayload } from "@/lib/events";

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
  let user: MaturaUser | null = null;

  if (process.env.NODE_ENV !== "production" && DEV_MOCK_USER_EMAIL) {
    // Deterministic UUID v5 from email — change DEV_MOCK_USER_EMAIL to
    // rotate identity (and quota bucket). Same email = same DB row, so
    // attempt history persists across restarts within one identity.
    user = {
      id: mockUserIdFromEmail(DEV_MOCK_USER_EMAIL),
      email: DEV_MOCK_USER_EMAIL,
      name: DEV_MOCK_USER_EMAIL.split("@")[0] ?? "Dev",
      role: "Student",
      imageUrl: null,
    };
  } else {
    const cookieHeader = (await headers()).get("cookie") ?? "";
    if (!cookieHeader.includes("better-auth")) return null;

    const res = await fetch(`${AUTH_URL}/api/auth/matura-check`, {
      headers: { cookie: cookieHeader },
      cache: "no-store",
    }).catch((e) => {
      safeLogEvent(
        "auth.session_check_fetch_failed",
        null,
        errorPayload(e),
      );
      return null;
    });

    if (!res) return null;
    if (!res.ok) {
      safeLogEvent("auth.session_check_not_ok", null, { status: res.status });
      return null;
    }

    const data = (await res.json().catch((e) => {
      safeLogEvent(
        "auth.session_check_parse_failed",
        null,
        errorPayload(e),
      );
      return null;
    })) as { user?: MaturaUser } | null;

    if (!data?.user) {
      // Reached only when matura-check returned 200 but body had no user
      // — protocol drift from algoacademy.pl side. Worth knowing if it ever fires.
      safeLogEvent("auth.session_check_missing_user", null, {
        has_data: Boolean(data),
      });
      return null;
    }
    user = data.user;
  }

  // Eager-upsert into local users cache so a logged-in user appears in
  // matura.users on the first authed page load, not delayed until they
  // grade / save attempt / set PP-PR / pay. Without this the lazy path in
  // /api/{grade,attempts,payment,profile/target-level} keeps users out of
  // matura.users for the entire "wszedł, popatrzył, wyszedł" cohort, which
  // breaks retention metrics and customer-support correlation.
  // Fire-and-forget: cache() above dedupes to ≤1 DB write per render tree.
  // Covers BOTH dev-mock branch and SSO branch — without this the dev-mock
  // user's deterministic UUID never lands in matura.users until their first
  // content action, recreating the same race window we're fixing.
  void upsertUser(user).catch((e) =>
    safeLogEvent("auth.upsert_user_failed", user.id, errorPayload(e)),
  );
  return user;
});
