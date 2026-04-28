import { permanentRedirect } from "next/navigation";
import { getAllTaskIds } from "@/lib/tasks";

/**
 * Stary `/solve/[id]` — utrzymywany tylko jako 308 redirect na nowy widok
 * feed-list (`/zadania/[id]`). Zachowuje querystring (filtry browser-a,
 * `?from=...`, `?attempt=...`). Pliki `solve-task-shell.tsx` +
 * `solve-task-shell-trening.tsx` skasowane razem z tym redirectem; deep-linki
 * z e-maili / Discorda / `/rozwiazania` nie ulegają zepsuciu.
 *
 * `?attempt=<aid>` jest aktualnie ignorowany w feedzie (FeedCardGrader
 * hydratuje result wyłącznie z `feed-storage`); follow-up zadanie dorobi
 * `initialAttemptId` prop.
 */

// `permanentRedirect` to bare `/zadania/<id>` would drop the querystring
// (filters from the browser, `?from=`, `?attempt=`). Re-serializing
// `searchParams` here keeps every original param. We deliberately do NOT
// use `dynamicParams = false` here — that would force static evaluation
// without searchParams.
export default async function LegacySolveRedirect({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const usp = new URLSearchParams();
  for (const [key, value] of Object.entries(sp)) {
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      for (const v of value) usp.append(key, v);
    } else {
      usp.append(key, value);
    }
  }
  const qs = usp.toString();
  permanentRedirect(`/zadania/${id}${qs.length > 0 ? `?${qs}` : ""}`);
}

// Static params from the upstream task corpus so the redirect is generated
// at build time for every known task id (404s for unknown ids).
export function generateStaticParams() {
  return getAllTaskIds().map((id) => ({ id }));
}
