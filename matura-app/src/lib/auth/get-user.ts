import "server-only";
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

export const getUser = cache(async (): Promise<MaturaUser | null> => {
  if (process.env.NODE_ENV !== "production" && DEV_MOCK_USER_EMAIL) {
    // Fixed dev UUID — real `users.id` column is UUID, so string "dev-mock" would
    // fail insert. Stable value = every local session maps to the same DB row.
    return {
      id: "00000000-0000-0000-0000-000000000001",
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
