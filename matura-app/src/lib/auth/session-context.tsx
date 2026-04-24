"use client";

import { createContext, useContext, useEffect, useState } from "react";
import type { MaturaUser } from "./get-user";

type SessionState = { status: "loading" } | { status: "done"; user: MaturaUser | null };

const SessionContext = createContext<MaturaUser | null | undefined>(undefined);

// Wrap the entire app in RootLayout — server fetches user and passes it here.
export function SessionProvider({
  user,
  children,
}: {
  user: MaturaUser | null;
  children: React.ReactNode;
}) {
  return (
    <SessionContext.Provider value={user}>{children}</SessionContext.Provider>
  );
}

// Returns the logged-in user from the nearest SessionProvider (zero network cost).
// Returns null when not authenticated, undefined when the provider is missing.
export function useSession(): MaturaUser | null {
  const ctx = useContext(SessionContext);
  // Provider is always present in the app shell — fall back to null if somehow absent.
  return ctx ?? null;
}

// Fetches auth state from /api/auth/session — useful for components that need
// to re-check login state after an action (e.g. logout button, payment success).
// Prefer useSession() for read-only display; use this only when you need a live re-check.
export function useSessionQuery(): SessionState {
  const [state, setState] = useState<SessionState>({ status: "loading" });

  useEffect(() => {
    fetch("/api/auth/session", { credentials: "include" })
      .then((r) => r.json())
      .then((data: { user: MaturaUser | null }) => {
        setState({ status: "done", user: data.user ?? null });
      })
      .catch(() => {
        setState({ status: "done", user: null });
      });
  }, []);

  return state;
}
