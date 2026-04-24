"use client";

import { useEffect } from "react";
import { useSession } from "@/lib/auth/session-context";
import { hydrateAttemptsFromDb } from "@/lib/attempts";

// Fires once per session transition: when a logged-in user's tree mounts, pull
// their attempts from the DB and merge into LS so the UI (which reads LS) shows
// their cross-device history. Re-runs whenever the user identity changes.
export function AttemptsHydrator() {
  const user = useSession();
  const userId = user?.id ?? null;

  useEffect(() => {
    if (!userId) return;
    void hydrateAttemptsFromDb(userId);
  }, [userId]);

  return null;
}
