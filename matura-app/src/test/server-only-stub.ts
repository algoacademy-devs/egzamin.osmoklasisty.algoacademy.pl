// Empty stub for `server-only` import in vitest.
// The real `server-only` package is provided by Next.js at build time and
// throws when imported into client components. In a Node test runner there
// is no such concern, so we resolve it to this no-op module via a vitest
// alias (see vitest.config.ts).
export {};
