"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { CloseIcon } from "@/components/ui/icons";
import { buildRegisterUrl } from "@/lib/auth/auth-urls";
import { loadOnboarded, markOnboarded } from "@/lib/onboarding-state";

/**
 * 4-step onboarding overlay shown when a visitor lands on
 * `/zadania?onboarding=1`. Walks through Baza, Progres, Trening (static
 * mock result), and Konto. On completion writes the localStorage flag and
 * removes `?onboarding=1` from the URL so reload doesn't re-open it.
 *
 * Per [HUMAN] 2026-04-27: anon = zero grades. Step 3 result is a STATIC
 * mock — never calls `/api/grade`. Step 4 has Załóż konto + Zaloguj się
 * + "Zaczynam przeglądać".
 */

type Step = 1 | 2 | 3 | 4;

interface StepConfig {
  index: Step;
  eyebrow: string;
  title: string;
  body: string;
  visual: "baza" | "progres" | "trening" | "konto";
}

const STEPS: StepConfig[] = [
  {
    index: 1,
    eyebrow: "1 z 4 — Baza zadań",
    title: "541 zadań z lat 2015–2025.",
    body: "Każde z oficjalnym kluczem CKE — podstawa i rozszerzenie. Filtruj po roku, temacie, trudności i typie zadania.",
    visual: "baza",
  },
  {
    index: 2,
    eyebrow: "2 z 4 — Progres",
    title: "Pamiętamy, w czym jesteś dobry.",
    body: "Każde rozwiązane zadanie zasila Twój ranking po temacie. System dobiera kolejne zadania pod Twoje słabe miejsca. Dzięki temu nie tracisz czasu na to, co już umiesz.",
    visual: "progres",
  },
  {
    index: 3,
    eyebrow: "3 z 4 — Trening",
    title: "Zrób zdjęcie. Dostaniesz punkty.",
    body: "Robisz zdjęcie rozwiązania na kartce i w ~30 sekund widzisz, ile punktów dostałoby Twoje rozwiązanie na maturze — z komentarzem do każdego kryterium z rubryki CKE.",
    visual: "trening",
  },
  {
    index: 4,
    eyebrow: "4 z 4 — Konto",
    title: "Załóż konto, żeby odsyłać rozwiązania.",
    body: "Bez konta przeglądasz bazę i progres. Z kontem odsyłasz zdjęcia rozwiązań do oceny i zapisujesz postępy między urządzeniami.",
    visual: "konto",
  },
];

export function OnboardingOverlay() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>(1);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const param = searchParams.get("onboarding");
    if (param === "1" && !loadOnboarded()) {
      setOpen(true);
      setStep(1);
    }
  }, [searchParams]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close();
      }
    };
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  function scrubOnboardingParam() {
    const next = new URLSearchParams(searchParams.toString());
    if (next.has("onboarding")) {
      next.delete("onboarding");
      const qs = next.toString();
      router.replace(qs.length > 0 ? `${pathname}?${qs}` : pathname);
    }
  }

  function close() {
    setOpen(false);
    markOnboarded();
    scrubOnboardingParam();
  }

  function next() {
    if (step < 4) {
      setStep((s) => (s + 1) as Step);
    } else {
      close();
    }
  }

  function prev() {
    if (step > 1) setStep((s) => (s - 1) as Step);
  }

  if (!open) return null;
  const config = STEPS[step - 1];
  if (!config) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboard-title"
      aria-describedby="onboard-body"
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 px-4 py-4 sm:items-center sm:py-12"
    >
      <div
        ref={dialogRef}
        className="relative w-full max-w-md rounded-md border border-border bg-surface p-6 shadow-xl"
      >
        <button
          type="button"
          onClick={close}
          aria-label="Zamknij"
          className="absolute right-3 top-3 inline-flex h-9 w-9 items-center justify-center rounded-pill text-ink-muted transition hover:bg-chip hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <CloseIcon width={18} height={18} />
        </button>

        <p className="text-[11px] uppercase tracking-[0.25em] text-ink-subtle">
          {config.eyebrow}
        </p>
        <h2
          id="onboard-title"
          className="mt-3 font-serif text-2xl leading-tight text-ink sm:text-3xl"
        >
          {config.title}
        </h2>
        <p
          id="onboard-body"
          className="mt-3 text-sm leading-relaxed text-ink-muted"
        >
          {config.body}
        </p>
        {step === 1 && (
          <p className="mt-2 text-xs text-ink-subtle">
            Później możesz zmienić swój wybór w zakładce &bdquo;Profil&rdquo;.
          </p>
        )}

        <div className="mt-5">
          <StepVisual visual={config.visual} />
        </div>

        {step < 4 ? (
          <div className="mt-6 flex items-center justify-between gap-3">
            {step > 1 ? (
              <button
                type="button"
                onClick={prev}
                className="inline-flex h-10 items-center rounded-md px-3 text-sm text-ink-muted transition hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                Wstecz
              </button>
            ) : (
              <span aria-hidden="true" />
            )}
            <button
              type="button"
              onClick={next}
              className="inline-flex h-11 items-center rounded-md bg-accent px-5 text-sm font-semibold text-surface transition hover:brightness-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              Dalej
            </button>
          </div>
        ) : (
          <div className="mt-6 flex flex-col gap-2">
            <a
              href={buildRegisterUrl(
                typeof window !== "undefined" ? window.location.href : undefined,
              )}
              className="inline-flex h-12 w-full items-center justify-center rounded-md bg-accent px-5 text-base font-semibold text-surface transition hover:brightness-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              Załóż konto
            </a>
            <button
              type="button"
              onClick={close}
              className="inline-flex h-11 w-full items-center justify-center rounded-md border border-border bg-surface px-5 text-sm font-medium text-ink-muted transition hover:bg-chip focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              Zaczynam przeglądać
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function StepVisual({ visual }: { visual: StepConfig["visual"] }) {
  if (visual === "baza") {
    return (
      <div className="rounded-md border border-border bg-ground p-4">
        <div className="space-y-2">
          {[
            { y: "PP 2024", n: "Zadanie 5", t: "Funkcja kwadratowa" },
            { y: "PR 2023", n: "Zadanie 12", t: "Geometria analityczna" },
            { y: "PP 2022", n: "Zadanie 18", t: "Ciągi liczbowe" },
          ].map((row) => (
            <div
              key={`${row.y}-${row.n}`}
              className="flex items-center gap-2 rounded-sm border border-border bg-surface px-3 py-2 text-xs"
            >
              <span className="rounded-pill bg-chip px-2 py-0.5 text-[10px] font-medium text-ink-muted tabular-nums">
                {row.y}
              </span>
              <span className="font-medium text-ink">{row.n}</span>
              <span className="truncate text-ink-muted">· {row.t}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }
  if (visual === "progres") {
    return (
      <div className="rounded-md border border-border bg-ground p-4">
        <p className="text-[11px] uppercase tracking-[0.25em] text-ink-subtle">
          Twoje słabe tematy
        </p>
        <div className="mt-3 space-y-2">
          {[
            { tag: "Geometria analityczna", pct: 32 },
            { tag: "Trygonometria", pct: 48 },
            { tag: "Ciągi", pct: 61 },
          ].map((row) => (
            <div key={row.tag} className="space-y-1">
              <div className="flex items-baseline justify-between text-xs">
                <span className="font-medium text-ink">{row.tag}</span>
                <span className="tabular-nums text-ink-muted">{row.pct}%</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-pill bg-chip">
                <div
                  className="h-full rounded-pill bg-accent"
                  style={{ width: `${row.pct}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }
  if (visual === "trening") {
    return (
      <div className="rounded-md border border-border bg-ground p-4">
        <div className="flex items-center justify-between gap-3">
          <span className="text-[11px] uppercase tracking-[0.25em] text-ink-subtle">
            Wynik (przykład)
          </span>
          <span className="rounded-pill bg-ok px-2.5 py-0.5 text-xs font-semibold text-surface tabular-nums">
            3 / 4 pkt
          </span>
        </div>
        <ul className="mt-3 space-y-1.5 text-xs text-ink-muted">
          <li>
            <span className="font-medium text-ink">+</span> Poprawne wyznaczenie
            dziedziny.
          </li>
          <li>
            <span className="font-medium text-ink">+</span> Prawidłowe pochodne i
            punkty krytyczne.
          </li>
          <li>
            <span className="font-medium text-ink">−</span> Brak sprawdzenia
            warunku na maksimum lokalne.
          </li>
        </ul>
      </div>
    );
  }
  return (
    <div className="rounded-md border border-border bg-ground p-4 text-xs text-ink-muted">
      Konto przenosi Twoje postępy między telefonem a laptopem i odblokowuje
      odsyłanie rozwiązań do oceny.
    </div>
  );
}

export default OnboardingOverlay;
