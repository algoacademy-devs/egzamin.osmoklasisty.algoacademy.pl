"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { MaturaUser } from "./get-user";

type SessionValue = {
  user: MaturaUser | null;
  isPremium: boolean;
};

type SessionQueryState =
  | { status: "loading" }
  | { status: "done"; user: MaturaUser | null; isPremium: boolean };

const SessionContext = createContext<SessionValue | undefined>(undefined);

// Wrap the entire app in RootLayout — server fetches user + premium status
// and passes both here so client components can read without a round-trip.
export function SessionProvider({
  user,
  isPremium,
  children,
}: {
  user: MaturaUser | null;
  isPremium: boolean;
  children: React.ReactNode;
}) {
  const value = useMemo<SessionValue>(
    () => ({ user, isPremium }),
    [user, isPremium],
  );
  return (
    <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
  );
}

// Returns the logged-in user (null when anon). Zero network cost.
export function useSession(): MaturaUser | null {
  return useContext(SessionContext)?.user ?? null;
}

// Returns true when the current user has a completed payment. Zero network cost.
// Used to gate the upgrade card + show premium distinctions.
export function useIsPremium(): boolean {
  return useContext(SessionContext)?.isPremium ?? false;
}

// Fetches auth state from /api/auth/session — for live re-check after an action
// (e.g. Stripe return, logout). Prefer useSession()/useIsPremium() for reads.
export function useSessionQuery(): SessionQueryState {
  const [state, setState] = useState<SessionQueryState>({ status: "loading" });

  useEffect(() => {
    fetch("/api/auth/session", { credentials: "include" })
      .then((r) => r.json())
      .then(
        (data: { user: MaturaUser | null; isPremium?: boolean }) => {
          setState({
            status: "done",
            user: data.user ?? null,
            isPremium: Boolean(data.isPremium),
          });
        },
      )
      .catch(() => {
        setState({ status: "done", user: null, isPremium: false });
      });
  }, []);

  return state;
}
