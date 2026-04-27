"use client";

import { useEffect, useRef } from "react";
import { CloseIcon } from "@/components/ui/icons";
import { buildLoginUrl, buildRegisterUrl } from "@/lib/auth/auth-urls";

/**
 * Anon-submission gate. Opens whenever an unauthenticated visitor tries to
 * send a solution (photo, ABCD/PF/3-digit click, or "Prześlij rozwiązanie")
 * and replaces the action with a register-or-login choice. Per [HUMAN]
 * 2026-04-27: anon = zero grades, all submission paths funnel here.
 *
 * Does not call /api/grade. Does not perform login itself — both CTAs
 * navigate to algoacademy.pl SSO (ADR 0006).
 */
export interface RegistrationPromptModalProps {
  open: boolean;
  onClose: () => void;
  /**
   * Where SSO sends the user back after auth completes. Defaults to the
   * page that opened the modal (preserves task / view context).
   */
  redirectTo?: string;
}

export function RegistrationPromptModal({
  open,
  onClose,
  redirectTo,
}: RegistrationPromptModalProps) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const registerHrefRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    registerHrefRef.current?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    document.addEventListener("keydown", onKey);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      previouslyFocused?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  const here =
    redirectTo ??
    (typeof window !== "undefined" ? window.location.href : undefined);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="reg-prompt-title"
      aria-describedby="reg-prompt-body"
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 px-4 py-4 sm:items-center sm:py-12"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-md border border-border bg-surface p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <h2
            id="reg-prompt-title"
            className="font-serif text-2xl leading-tight text-ink"
          >
            Załóż konto, żeby odesłać rozwiązanie
          </h2>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Zamknij"
            className="-mr-2 -mt-2 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-pill text-ink-muted transition hover:bg-chip hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <CloseIcon width={18} height={18} />
          </button>
        </div>

        <p id="reg-prompt-body" className="mt-4 text-sm leading-relaxed text-ink-muted">
          Aby odblokować darmowe odsyłanie rozwiązań oraz zapisywanie postępów
          między urządzeniami, załóż konto. Trwa chwilę.
        </p>

        <div className="mt-6 flex flex-col gap-2">
          <a
            ref={registerHrefRef}
            href={buildRegisterUrl(here)}
            className="inline-flex h-12 w-full items-center justify-center rounded-md bg-accent px-5 text-base font-semibold text-surface transition hover:brightness-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            Załóż konto
          </a>
          <a
            href={buildLoginUrl(here)}
            className="inline-flex h-11 w-full items-center justify-center rounded-md border border-border bg-surface px-5 text-sm font-medium text-ink-muted transition hover:bg-chip focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            Mam już konto — zaloguj się
          </a>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-4 block w-full text-center text-xs text-ink-subtle transition hover:text-ink-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          Zamknij i przeglądaj dalej
        </button>
      </div>
    </div>
  );
}

export default RegistrationPromptModal;
