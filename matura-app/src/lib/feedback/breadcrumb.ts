"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

// Lightweight navigation breadcrumb — the last N pathnames the user visited
// in this tab, stored in sessionStorage so it resets when the tab closes.
// Read at feedback-submit time to give us "where were they before this?"
// context without any click tracking.

const STORAGE_KEY = "matura:feedback-breadcrumb:v1";
const MAX_ENTRIES = 5;

function read(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((x): x is string => typeof x === "string").slice(-MAX_ENTRIES);
  } catch {
    return [];
  }
}

function write(entries: string[]): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // sessionStorage blocked — silently drop; breadcrumb is best-effort.
  }
}

export function useBreadcrumbTracker(): void {
  const pathname = usePathname();
  useEffect(() => {
    if (!pathname) return;
    const current = read();
    if (current[current.length - 1] === pathname) return;
    const next = [...current, pathname].slice(-MAX_ENTRIES);
    write(next);
  }, [pathname]);
}

export function getBreadcrumb(): string[] {
  return read();
}
