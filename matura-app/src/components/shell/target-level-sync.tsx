"use client";

import { useEffect } from "react";
import { DEFAULT_TARGET_LEVEL } from "@/lib/target-level";

const KEY = "matura:target-level";

/**
 * Bridges the localStorage-based `matura:target-level` and the server-side
 * `user_settings.target_level` column. Mounted unconditionally in RootLayout —
 * fires for both authed and anon users so the global default ([HUMAN]
 * 2026-04-28: "PR") is applied everywhere.
 *
 * On mount, in priority order:
 *   1. If DB has a saved level (authed user with row in user_settings) →
 *      write it to localStorage. Server-truth wins on hydration; same student
 *      on a new device sees their preference without per-component round-trips.
 *   2. Else if localStorage already has PP/PR/all → leave it alone.
 *   3. Else (truly fresh visitor) → seed localStorage with DEFAULT_TARGET_LEVEL
 *      ("PR") so the task browser, recommender, progress tracker etc. all
 *      filter to rozszerzona by default. User can override via toggle.
 *
 * Each write dispatches a synthetic "storage" event so same-tab subscribers
 * (useSyncExternalStore on the storage event) re-read immediately — the
 * native event only fires in OTHER tabs.
 *
 * After mount: listen for "storage" events and POST PP/PR changes up to
 * /api/profile/target-level (fire-and-forget) — but ONLY when authed.
 * Anon visitors stay LS-only; the endpoint would 401 anyway, but skipping
 * the call keeps logs quiet.
 */
export function TargetLevelSync({
  initialServerLevel,
  userIsAuthed,
}: {
  initialServerLevel: "PP" | "PR" | null;
  userIsAuthed: boolean;
}) {
  useEffect(() => {
    let lastSynced: "PP" | "PR" | null = initialServerLevel;

    const current = window.localStorage.getItem(KEY);

    if (initialServerLevel) {
      if (current !== initialServerLevel) {
        window.localStorage.setItem(KEY, initialServerLevel);
        window.dispatchEvent(new StorageEvent("storage", { key: KEY }));
      }
    } else if (current !== "PP" && current !== "PR" && current !== "all") {
      // Truly fresh visitor — seed default so first paint of /zadania,
      // recommender, etc. filter consistently. No DB write (anon, or
      // authed-without-row); user picks via toggle to persist.
      window.localStorage.setItem(KEY, DEFAULT_TARGET_LEVEL);
      window.dispatchEvent(new StorageEvent("storage", { key: KEY }));
    }

    if (!userIsAuthed) return;

    function onStorage(event: StorageEvent) {
      if (event.key && event.key !== KEY) return;
      const value = window.localStorage.getItem(KEY);
      if (value !== "PP" && value !== "PR") return;
      if (value === lastSynced) return;
      lastSynced = value;
      void fetch("/api/profile/target-level", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetLevel: value }),
        credentials: "include",
      }).catch(() => {
        // Best-effort: localStorage already reflects the choice; a failed
        // POST means the next device won't see it, but the current session
        // is fine. Will retry on next change.
      });
    }

    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [initialServerLevel, userIsAuthed]);

  return null;
}
