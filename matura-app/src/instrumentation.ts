/**
 * Boot-time environment assertions.
 *
 * Runs once when the Node server starts (per Next.js instrumentation API:
 * see node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/instrumentation.md).
 *
 * The goal is to make a misconfigured deploy CRASH the container at boot
 * rather than silently 503-ing every request — Dokploy will surface the
 * crash loop in its dashboard, on-call sees it within minutes instead of
 * hearing about it from a confused user.
 *
 * In dev (`NODE_ENV !== "production"`) we LOG missing vars but DON'T
 * crash — local dev workflows often run with partial env (e.g. no
 * Stripe keys when working on the grading flow only).
 *
 * Edge runtime is skipped because (a) we don't currently run any route
 * on Edge (the grading flow is `runtime: "nodejs"`) and (b) some env
 * vars (DATABASE_URL → pg client) only matter on the Node side. The
 * NEXT_RUNTIME guard mirrors the pattern in the official Next.js docs.
 *
 * Env vars asserted here mirror the Auth model HARD RULE block in
 * CLAUDE.md and the requirement notes in `.env.local.example`. Add new
 * entries as new env requirements land via ADR (e.g. STRIPE_SECRET_KEY
 * once payments become mandatory rather than optional).
 *
 * Lives in `src/instrumentation.ts` (NOT repo root) because this app
 * uses the `src/` folder convention — Next.js docs explicitly say:
 * "If you're using the src folder, then place the file inside src
 * alongside pages and app." (instrumentation.md §Convention).
 */
// Pepper sentinels — values that pass a naive presence check but are NOT
// real secrets. Common ops typo or template-not-filled-in patterns. If
// any of these reach prod, the SHA-256 hash of every IP becomes publicly
// derivable (the pepper is "secret" in name only) → ADR 0010 GDPR-
// pseudonymity claim is broken. Boot-crash on detection is the safety floor.
const PEPPER_SENTINELS = new Set([
  "undefined",
  "null",
  "changeme",
  "change-me",
  "placeholder",
  "secret",
  "password",
  "todo",
  "replace_me",
  "replaceme",
  "your-secret-here",
  "example",
  "test",
  "dev",
  "x",
]);

// Minimum pepper length in bytes (interpreted as UTF-8). 32 bytes = 256 bits
// of entropy, matching SHA-256 digest size — anything shorter weakens the
// pseudonymity guarantee. Generated via `openssl rand -hex 32` produces a
// 64-char hex string (still 32 bytes of entropy, the hex is just encoding).
const PEPPER_MIN_LENGTH = 32;

function validatePepper(value: string): string | null {
  const trimmed = value.trim();
  if (trimmed.length < PEPPER_MIN_LENGTH) {
    return `must be at least ${PEPPER_MIN_LENGTH} characters (got ${trimmed.length}). Generate via: openssl rand -hex 32`;
  }
  if (PEPPER_SENTINELS.has(trimmed.toLowerCase())) {
    return `must not be a placeholder value. Generate a real secret via: openssl rand -hex 32`;
  }
  return null;
}

export async function register() {
  // Only run on the Node.js runtime. Edge runtime instances also call
  // `register` but env-var availability + crash semantics differ; we
  // don't deploy any Edge routes today, so skip cleanly.
  if (process.env.NEXT_RUNTIME && process.env.NEXT_RUNTIME !== "nodejs") {
    return;
  }

  const isProd = process.env.NODE_ENV === "production";
  const failures: { name: string; reason: string }[] = [];

  // Presence check — refuses missing/empty/whitespace-only values.
  const required = [
    {
      name: "OPENAI_API_KEY",
      reason: "AI grading requires OpenAI access (ADR 0009)",
    },
    {
      name: "GRADING_IP_PEPPER",
      reason: "Anon quota IP-hash requires secret pepper (ADR 0010)",
    },
    {
      name: "DATABASE_URL",
      reason: "Postgres persistence (users, attempts, events, payments)",
    },
  ];
  for (const { name, reason } of required) {
    if (!process.env[name]?.trim()) {
      failures.push({ name, reason: `${reason} (missing or whitespace-only)` });
    }
  }

  // Quality check on GRADING_IP_PEPPER — guards against the operator
  // pasting `"undefined"`, `"changeme"`, or any short non-secret value
  // that satisfies the presence check but breaks the pseudonymity
  // guarantee. Length floor matches the SHA-256 digest size so the
  // pepper carries at least as much entropy as the hash output.
  const pepper = process.env.GRADING_IP_PEPPER?.trim();
  if (pepper) {
    const pepperError = validatePepper(pepper);
    if (pepperError) {
      failures.push({
        name: "GRADING_IP_PEPPER",
        reason: pepperError,
      });
    }
  }

  if (failures.length === 0) return;

  const lines = failures
    .map(({ name, reason }) => `  - ${name}: ${reason}`)
    .join("\n");
  const message = `[boot-check] Environment validation failed:\n${lines}`;

  if (isProd) {
    console.error(message);
    // Crash the process so Dokploy surfaces the failure rather than
    // serving 503s on every grading request.
    throw new Error(message);
  } else {
    console.warn(
      `${message}\n[boot-check] Continuing in dev mode (NODE_ENV=${process.env.NODE_ENV ?? "undefined"}).`,
    );
  }
}
