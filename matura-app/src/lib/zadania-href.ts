import type { ReadonlyURLSearchParams } from "next/navigation";

/**
 * Task browser state is carried on the URL. When that query is copied onto
 * /task or /solve links, solve-only keys must be stripped before linking back
 * to /zadania so Rok / Temat / Trudność (and the rest) still apply.
 */
const SOLVE_ONLY_PARAM_KEYS = ["attempt", "from"] as const;

export function hrefToZadaniaList(
  searchParams: ReadonlyURLSearchParams | URLSearchParams,
): string {
  const next = new URLSearchParams(searchParams.toString());
  for (const key of SOLVE_ONLY_PARAM_KEYS) {
    next.delete(key);
  }
  const q = next.toString();
  return q.length > 0 ? `/zadania?${q}` : "/zadania";
}
