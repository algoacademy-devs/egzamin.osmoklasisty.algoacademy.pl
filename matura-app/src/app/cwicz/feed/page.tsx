import { permanentRedirect } from "next/navigation";

/**
 * `/cwicz/feed` — historyczny URL prototypu feeda (TikTok-style). Po
 * promocji feeda na domyślny widok zadań (`/trening` + `/zadania/[id]`)
 * route jest tylko 308 redirectem do `/trening`. Zachowuje `?t=<id>` na
 * wypadek udostępnionych linków sprzed migracji.
 */
export default async function LegacyCwiczFeedRedirect({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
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
  permanentRedirect(`/trening${qs.length > 0 ? `?${qs}` : ""}`);
}
