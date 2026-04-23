"use client";

import { useEffect } from "react";
import { useBreadcrumbTracker } from "@/lib/feedback/breadcrumb";
import { installErrorCapture } from "@/lib/feedback/session-context";

/**
 * BreadcrumbTracker — invisible client component that:
 *   1. pushes each pathname into sessionStorage on navigation (breadcrumb)
 *   2. subscribes to `window.onerror` + `unhandledrejection` and buffers
 *      the last 5 error messages in sessionStorage (for inclusion with
 *      any feedback submit)
 *
 * Mounted ONCE in the root layout so both effects run for every page.
 * Renders nothing — effect-only.
 */
export function BreadcrumbTracker() {
  useBreadcrumbTracker();

  useEffect(() => {
    return installErrorCapture();
  }, []);

  return null;
}
