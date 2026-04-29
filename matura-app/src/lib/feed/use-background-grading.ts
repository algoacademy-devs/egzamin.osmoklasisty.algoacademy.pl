"use client";

import { useEffect, useState } from "react";
import { normalizeGradeResult } from "@/lib/grade-result-normalize";
import type { NormalizedGradeResult } from "@/lib/grade-result-normalize";
import { saveResult } from "@/lib/feed/feed-storage";

// Module-level singleton store. Photo-grade fetches must survive grader
// unmounts (Q10 [HUMAN] 2026-04-28: "let-it-finish") — when the user
// swipes away mid-grade or even closes the feed, the in-flight POST
// keeps running and the result lands in storage. React subscriptions
// re-attach when the user swipes back.

export type BgGradeStatus = "pending" | "done" | "error";

export interface BgGradeState {
  taskId: string;
  status: BgGradeStatus;
  // Stashed for retry — same FormData submitted again on user click.
  formData: FormData;
  result?: NormalizedGradeResult;
  error?: string;
  // 402 / 429 quota: surfaces as error with this flag so UI can render
  // upgrade card instead of generic retry. Server returns 402 for
  // anon (1 grade) + free (20 grades) caps, 429 for premium per-min.
  quotaExceeded?: boolean;
  // 401 anon hitting an authed-only path. UI swaps the retry CTA for
  // a "Zaloguj się" link instead of an opaque error.
  needsAuth?: boolean;
  // Login URL provided by /api/grade in the 402 anon-quota response
  // (more accurate than building locally). Only set when server
  // includes it.
  loginUrl?: string;
  // For optional cancel via × button. Unmount does NOT trigger this.
  controller?: AbortController;
}

export interface BgGradeEvent {
  taskId: string;
  state: BgGradeState;
}

type Subscriber = (event: BgGradeEvent) => void;

const states = new Map<string, BgGradeState>();
const subscribers = new Set<Subscriber>();

function emit(event: BgGradeEvent): void {
  subscribers.forEach((fn) => {
    try {
      fn(event);
    } catch (err) {
      // Never let one bad subscriber break the rest, but DO log —
      // silently swallowing made the missing-toast bug invisible
      // during the 2026-04-29 debug session.
      console.error("[bg-grading] subscriber threw", err);
    }
  });
}

function setStateAndEmit(taskId: string, patch: Partial<BgGradeState>): void {
  const prev = states.get(taskId);
  if (!prev) return;
  const next: BgGradeState = { ...prev, ...patch };
  states.set(taskId, next);
  emit({ taskId, state: next });
}

async function runFetch(taskId: string): Promise<void> {
  const state = states.get(taskId);
  if (!state) return;
  const controller = new AbortController();
  state.controller = controller;
  try {
    const res = await fetch("/api/grade", {
      method: "POST",
      body: state.formData,
      signal: controller.signal,
    });
    if (!res.ok) {
      // Status mapping:
      //   401 → needs auth (anon hit a logged-only path or session expired)
      //   402 → quota (anon 1-cap or free 20-cap exhausted)
      //   429 → quota (premium per-minute / per-day rate limit)
      //   else → generic, retry button
      const needsAuth = res.status === 401;
      const quota = res.status === 402 || res.status === 429;
      let message = `HTTP ${res.status}`;
      let loginUrl: string | undefined;
      try {
        const body = (await res.json()) as {
          error?: { message?: string; login_url?: string };
        };
        if (body.error?.message) message = body.error.message;
        if (body.error?.login_url) loginUrl = body.error.login_url;
      } catch {
        // body wasn't JSON — keep status message
      }
      setStateAndEmit(taskId, {
        status: "error",
        error: message,
        quotaExceeded: quota,
        needsAuth,
        loginUrl,
        controller: undefined,
      });
      return;
    }
    const raw = (await res.json()) as unknown;
    const normalized = normalizeGradeResult(raw);
    saveResult({
      taskId,
      result: normalized,
      source: "ai-photo",
      savedAt: Date.now(),
    });
    setStateAndEmit(taskId, {
      status: "done",
      result: normalized,
      controller: undefined,
    });
  } catch (err: unknown) {
    if (err instanceof DOMException && err.name === "AbortError") {
      // User-cancelled. Drop state silently — feed-card returns to intro.
      states.delete(taskId);
      emit({
        taskId,
        state: {
          taskId,
          status: "error",
          formData: new FormData(),
          error: "cancelled",
        },
      });
      return;
    }
    if (!(err instanceof Error)) {
      // Non-Error throw is rare but real (string throws, plain objects).
      // Log so it's diagnosable from devtools.
      console.error("[bg-grading] runFetch non-Error throw", err);
    }
    const message =
      err instanceof Error ? err.message : "Nieznany błąd przy ocenianiu.";
    setStateAndEmit(taskId, {
      status: "error",
      error: message,
      controller: undefined,
    });
  }
}

export function bgSubmit(taskId: string, formData: FormData): void {
  states.set(taskId, {
    taskId,
    status: "pending",
    formData,
  });
  emit({ taskId, state: states.get(taskId)! });
  void runFetch(taskId);
}

export function bgRetry(taskId: string): void {
  const prev = states.get(taskId);
  if (!prev) return;
  states.set(taskId, {
    ...prev,
    status: "pending",
    error: undefined,
    quotaExceeded: undefined,
  });
  emit({ taskId, state: states.get(taskId)! });
  void runFetch(taskId);
}

export function bgCancel(taskId: string): void {
  const prev = states.get(taskId);
  if (!prev) return;
  prev.controller?.abort();
}

export function bgGetState(taskId: string): BgGradeState | undefined {
  return states.get(taskId);
}

export function bgClear(taskId: string): void {
  states.delete(taskId);
}

export function bgSubscribe(fn: Subscriber): () => void {
  subscribers.add(fn);
  return () => {
    subscribers.delete(fn);
  };
}

// React hook for shell-level subscription. Returns the latest event so
// the shell can render a toast / dot indicator. Module store is the
// source of truth; this hook just bridges into React's render lifecycle.
export interface UseBackgroundGradingApi {
  lastEvent: BgGradeEvent | null;
  getState: (taskId: string) => BgGradeState | undefined;
  submit: typeof bgSubmit;
  retry: typeof bgRetry;
  cancel: typeof bgCancel;
  clear: typeof bgClear;
}

export function useBackgroundGrading(): UseBackgroundGradingApi {
  const [lastEvent, setLastEvent] = useState<BgGradeEvent | null>(null);
  useEffect(() => {
    const unsubscribe = bgSubscribe((event) => setLastEvent(event));
    return unsubscribe;
  }, []);
  return {
    lastEvent,
    getState: bgGetState,
    submit: bgSubmit,
    retry: bgRetry,
    cancel: bgCancel,
    clear: bgClear,
  };
}
