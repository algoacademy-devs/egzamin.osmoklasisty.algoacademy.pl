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
export async function register() {
  // Only run on the Node.js runtime. Edge runtime instances also call
  // `register` but env-var availability + crash semantics differ; we
  // don't deploy any Edge routes today, so skip cleanly.
  if (process.env.NEXT_RUNTIME && process.env.NEXT_RUNTIME !== "nodejs") {
    return;
  }

  const isProd = process.env.NODE_ENV === "production";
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
  const missing = required.filter(({ name }) => !process.env[name]?.trim());
  if (missing.length === 0) return;

  const lines = missing
    .map(({ name, reason }) => `  - ${name}: ${reason}`)
    .join("\n");
  const message = `[boot-check] Missing required env vars:\n${lines}`;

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
