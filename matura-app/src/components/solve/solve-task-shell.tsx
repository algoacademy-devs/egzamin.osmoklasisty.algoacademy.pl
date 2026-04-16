"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Confetti from "react-confetti";
import type { Task } from "@/lib/types";
import { formatMegaTag, formatSubTag } from "@/lib/task-presentation";
import { loadAttemptsForTask, saveAttempt, type StoredAttempt } from "@/lib/attempts";

const CONFETTI_STORAGE_KEY = "matura:confetti-enabled";

function isConfettiEnabled(): boolean {
  if (typeof window === "undefined") return true;
  const stored = window.localStorage.getItem(CONFETTI_STORAGE_KEY);
  return stored !== "false";
}

type GradeCriterion = {
  criterion?: string;
  points?: number;
  explanation?: string;
};

type NormalizedGradeResult = {
  pointsAwarded?: number;
  maxPoints?: number;
  confidence?: number;
  needHumanReview?: boolean;
  summary?: string;
  extractedSolution?: string;
  scoreRationale?: string;
  matchedRubricClause?: string;
  mistakesFound: string[];
  strengths: string[];
  criteria: GradeCriterion[];
  raw: Record<string, unknown>;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function asNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function asBoolean(value: unknown): boolean | undefined {
  return typeof value === "boolean" ? value : undefined;
}

function asString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim().length > 0 ? value : undefined;
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
}

function asCriteria(value: unknown): GradeCriterion[] {
  if (!Array.isArray(value)) return [];

  return value
    .filter(isRecord)
    .map((item) => ({
      criterion: asString(item.criterion),
      points: asNumber(item.points),
      explanation: asString(item.explanation),
    }))
    .filter(
      (item) =>
        Boolean(item.criterion) || typeof item.points === "number" || Boolean(item.explanation),
    );
}

function extractErrorMessage(payload: unknown, fallbackMessage: string): string {
  if (!isRecord(payload)) {
    return fallbackMessage;
  }

  const topLevelMessage = asString(payload.message);
  if (topLevelMessage) {
    return topLevelMessage;
  }

  if (isRecord(payload.error)) {
    const nestedMessage = asString(payload.error.message);
    const nestedDetails = asString(payload.error.details);
    if (nestedMessage && nestedDetails) {
      return `${nestedMessage} ${nestedDetails}`;
    }
    return nestedMessage ?? nestedDetails ?? fallbackMessage;
  }

  return fallbackMessage;
}

function normalizeGradeResult(payload: unknown): NormalizedGradeResult {
  const raw = isRecord(payload) ? payload : {};

  const pointsAwarded = asNumber(
    raw.points_awarded ?? raw.pointsAwarded ?? raw.awarded_points,
  );
  const maxPoints = asNumber(raw.max_points ?? raw.maxPoints);
  const confidence = asNumber(raw.confidence);
  const needHumanReview = asBoolean(
    raw.need_human_review ?? raw.needHumanReview,
  );
  const summary = asString(raw.summary);
  const scoreRationale = asString(raw.score_rationale);
  const matchedRubricClause = asString(raw.matched_rubric_clause);

  return {
    pointsAwarded,
    maxPoints,
    confidence,
    needHumanReview,
    summary,
    extractedSolution: asString(raw.extracted_solution),
    scoreRationale,
    matchedRubricClause,
    mistakesFound: asStringArray(raw.mistakes_found ?? raw.errors),
    strengths: asStringArray(raw.strengths),
    criteria: asCriteria(raw.criteria),
    raw,
  };
}

function formatTimestamp(timestamp: string): string {
  try {
    return new Intl.DateTimeFormat("pl-PL", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(timestamp));
  } catch {
    return timestamp;
  }
}

function scorePercent(result: NormalizedGradeResult): number | null {
  if (
    typeof result.pointsAwarded !== "number" ||
    typeof result.maxPoints !== "number" ||
    result.maxPoints === 0
  ) return null;
  return Math.round((result.pointsAwarded / result.maxPoints) * 100);
}

function scoreBadgeClass(pct: number): string {
  if (pct >= 80) return "bg-emerald-100 text-emerald-800";
  if (pct >= 50) return "bg-amber-100 text-amber-900";
  return "bg-rose-100 text-rose-800";
}

export function SolveTaskShell({ task }: { task: Task }) {
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<NormalizedGradeResult | null>(null);
  const [attempts, setAttempts] = useState<StoredAttempt[]>([]);
  const [studentText, setStudentText] = useState("");
  const [showConfetti, setShowConfetti] = useState(false);
  const [confettiEnabled, setConfettiEnabled] = useState(true);
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    setConfettiEnabled(isConfettiEnabled());
  }, []);

  useEffect(() => {
    setAttempts(loadAttemptsForTask(task.id));
  }, [task.id]);

  useEffect(() => {
    if (!photo) {
      setPhotoPreviewUrl(null);
      return;
    }

    const nextUrl = URL.createObjectURL(photo);
    setPhotoPreviewUrl(nextUrl);

    return () => URL.revokeObjectURL(nextUrl);
  }, [photo]);

  const latestAttempt = attempts[0] ?? null;
  const currentResult = result ?? (latestAttempt ? normalizeGradeResult(latestAttempt.result) : null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!photo) {
      setError("Dodaj zdjęcie rozwiązania przed wysłaniem.");
      return;
    }

    setIsSubmitting(true);

    try {
      const formData = new FormData();
      formData.set("taskId", task.id);
      formData.set("photo", photo);
      if (studentText.trim()) {
        formData.set("studentText", studentText.trim());
      }

      const response = await fetch("/api/grade", {
        method: "POST",
        body: formData,
      });

      const payload = (await response.json().catch(() => null)) as unknown;

      if (!response.ok) {
        const fallbackMessage = `Ocena nie powiodła się (${response.status}).`;
        const message = extractErrorMessage(payload, fallbackMessage);
        throw new Error(message);
      }

      const normalized = normalizeGradeResult(payload);
      setResult(normalized);

      if (
        confettiEnabled &&
        typeof normalized.pointsAwarded === "number" &&
        typeof normalized.maxPoints === "number" &&
        normalized.maxPoints > 0 &&
        normalized.pointsAwarded / normalized.maxPoints >= 0.8
      ) {
        setShowConfetti(true);
        setTimeout(() => setShowConfetti(false), 5000);
      }

      const attempt: StoredAttempt = {
        id:
          typeof crypto !== "undefined" && "randomUUID" in crypto
            ? crypto.randomUUID()
            : `${task.id}-${Date.now()}`,
        taskId: task.id,
        taskNumber: task.number,
        taskTitle: task.title,
        sourceYear: task.source_year,
        sourceLevel: task.source_level,
        fileName: photo.name,
        fileSize: photo.size,
        createdAt: new Date().toISOString(),
        result: normalized,
      };

      const nextAttempts = saveAttempt(attempt);
      setAttempts(nextAttempts.filter((item) => item.taskId === task.id));
    } catch (submissionError) {
      setError(
        submissionError instanceof Error
          ? submissionError.message
          : "Nie udało się ocenić rozwiązania.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-zinc-50 px-4 py-5 sm:px-6 sm:py-8">
      {showConfetti ? (
        <Confetti
          recycle={false}
          numberOfPieces={300}
          style={{ position: "fixed", top: 0, left: 0, width: "100%", height: "100%", zIndex: 50, pointerEvents: "none" }}
        />
      ) : null}

      <div className="mx-auto max-w-2xl space-y-4">
        {/* ── Header ── */}
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="text-sm font-medium text-zinc-500 transition hover:text-zinc-900"
          >
            ← Lista zadań
          </Link>
          <button
            className="flex items-center gap-1.5 text-xs text-zinc-400 transition hover:text-zinc-600"
            onClick={() => {
              const next = !confettiEnabled;
              setConfettiEnabled(next);
              window.localStorage.setItem(CONFETTI_STORAGE_KEY, String(next));
            }}
            type="button"
          >
            {confettiEnabled ? "🎉" : "○"}
          </button>
        </div>

        {/* ── Task card ── */}
        <section className="overflow-hidden rounded-2xl border border-zinc-200 bg-white">
          <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-4">
            <h1 className="text-lg font-semibold text-zinc-950">
              Zadanie {task.number}
            </h1>
            <div className="flex gap-2">
              <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-semibold text-zinc-600">
                {task.source_year} {task.source_level}
              </span>
              <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-semibold text-sky-700">
                {task.max_points} pkt
              </span>
            </div>
          </div>

          <div className="px-5 py-4">
            <p className="text-sm leading-7 text-zinc-700">
              {task.title}
            </p>
            <a
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-zinc-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-zinc-700"
              href={`${task.pdf_urls.arkusz}#page=${task.arkusz_pdf_page}`}
              rel="noopener noreferrer"
              target="_blank"
            >
              Otwórz pełną treść — str. {task.arkusz_pdf_page}
              <span className="text-zinc-400">↗</span>
            </a>
          </div>
        </section>

        {/* ── Upload form ── */}
        <section className="rounded-2xl border border-zinc-200 bg-white px-5 py-5">
          <form onSubmit={handleSubmit}>
            <h2 className="text-base font-semibold text-zinc-950">
              Prześlij rozwiązanie
            </h2>

            <label
              className={`mt-4 block cursor-pointer rounded-xl border-2 border-dashed px-4 py-6 text-center transition ${
                isDragging
                  ? "border-sky-400 bg-sky-50"
                  : "border-zinc-300 bg-zinc-50 hover:border-zinc-400"
              }`}
              onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const file = e.dataTransfer.files[0];
                if (file?.type.startsWith("image/")) {
                  setError(null);
                  setResult(null);
                  setPhoto(file);
                }
              }}
            >
              <span className="block text-sm font-medium text-zinc-800">
                {isDragging ? "Upuść zdjęcie tutaj" : "Przeciągnij zdjęcie lub kliknij"}
              </span>
              <span className="mt-0.5 block text-xs text-zinc-500">
                PNG, JPG lub HEIC
              </span>
              <input
                className="mt-3 block w-full cursor-pointer text-sm text-zinc-700 file:mr-3 file:rounded-lg file:border-0 file:bg-zinc-900 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-white hover:file:bg-zinc-700"
                accept="image/*"
                capture="environment"
                onChange={(event) => {
                  setError(null);
                  setResult(null);
                  setPhoto(event.target.files?.[0] ?? null);
                }}
                type="file"
              />
            </label>

            {photoPreviewUrl ? (
              <div className="mt-4 overflow-hidden rounded-xl border border-zinc-200">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  alt="Podgląd zdjęcia"
                  className="h-48 w-full object-cover sm:h-56"
                  src={photoPreviewUrl}
                />
              </div>
            ) : null}

            <details className="mt-4">
              <summary className="cursor-pointer text-sm text-zinc-500 hover:text-zinc-700">
                Dodaj opis (opcjonalne)
              </summary>
              <textarea
                className="mt-2 min-h-20 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-sm leading-6 text-zinc-900 outline-none transition focus:border-sky-400 focus-visible:ring-2 focus-visible:ring-sky-100"
                onChange={(event) => setStudentText(event.target.value)}
                placeholder="Tok rozumowania, wynik, uwagi..."
                value={studentText}
              />
            </details>

            <div className="mt-4 flex gap-3">
              <button
                className="flex-1 rounded-xl bg-sky-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-sky-500 disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-400"
                disabled={isSubmitting || !photo}
                type="submit"
              >
                {isSubmitting ? "Ocenianie..." : "Oceń rozwiązanie"}
              </button>
              {photo ? (
                <button
                  className="rounded-xl border border-zinc-200 px-4 py-3 text-sm font-medium text-zinc-600 transition hover:bg-zinc-50"
                  onClick={() => {
                    setPhoto(null);
                    setError(null);
                    setResult(null);
                    setStudentText("");
                  }}
                  type="button"
                >
                  Wyczyść
                </button>
              ) : null}
            </div>

            {isSubmitting ? (
              <p className="mt-3 text-center text-sm text-zinc-500">
                AI odczytuje Twoje rozwiązanie i ocenia je według rubryki CKE...
              </p>
            ) : null}

            {error ? (
              <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
                {error}
              </div>
            ) : null}
          </form>
        </section>

        {/* ── Result (only when exists) ── */}
        {currentResult ? (
          <ResultCard result={currentResult} />
        ) : null}

        {/* ── Post-grading: tags + details (only after result) ── */}
        {currentResult ? (
          <details className="group rounded-2xl border border-zinc-200 bg-white">
            <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-4">
              <span className="text-sm font-semibold text-zinc-950">Szczegóły zadania</span>
              <span className="text-xs text-zinc-400 transition group-open:rotate-90">▶</span>
            </summary>
            <div className="space-y-2 border-t border-zinc-100 px-5 py-4 text-sm text-zinc-600">
              <div><span className="font-medium text-zinc-500">Temat:</span> {formatMegaTag(task.mega_tag)} / {formatSubTag(task.sub_tag)}</div>
              <div><span className="font-medium text-zinc-500">Wymaganie:</span> {task.cke_requirement_code}</div>
              <div><span className="font-medium text-zinc-500">Obszar:</span> {task.cke_area}</div>
            </div>
          </details>
        ) : null}

        {/* ── Attempt history (only when has attempts) ── */}
        {attempts.length > 0 ? (
          <details className="group rounded-2xl border border-zinc-200 bg-white">
            <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-4">
              <span className="text-sm font-semibold text-zinc-950">
                Historia prób ({attempts.length})
              </span>
              <span className="text-xs text-zinc-400 transition group-open:rotate-90">▶</span>
            </summary>
            <div className="space-y-3 border-t border-zinc-100 px-5 py-4">
              {attempts.map((attempt) => {
                const normalizedResult = normalizeGradeResult(attempt.result);
                const pct = scorePercent(normalizedResult);

                return (
                  <div
                    className="flex items-center justify-between rounded-xl bg-zinc-50 px-4 py-3"
                    key={attempt.id}
                  >
                    <div>
                      <div className="text-sm font-medium text-zinc-900">
                        {formatTimestamp(attempt.createdAt)}
                      </div>
                      {normalizedResult.summary ? (
                        <p className="mt-0.5 line-clamp-1 text-xs text-zinc-500">
                          {normalizedResult.summary}
                        </p>
                      ) : null}
                    </div>
                    {pct !== null ? (
                      <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${scoreBadgeClass(pct)}`}>
                        {normalizedResult.pointsAwarded}/{normalizedResult.maxPoints}
                      </span>
                    ) : (
                      <span className="text-xs text-zinc-400">brak wyniku</span>
                    )}
                  </div>
                );
              })}
            </div>
          </details>
        ) : null}
      </div>
    </main>
  );
}

function ResultCard({ result }: { result: NormalizedGradeResult }) {
  const pct = scorePercent(result);

  return (
    <section className="overflow-hidden rounded-2xl border border-zinc-200 bg-white">
      {/* Score header */}
      {typeof result.pointsAwarded === "number" && typeof result.maxPoints === "number" ? (
        <div className={`flex items-center justify-between px-5 py-4 ${
          pct !== null && pct >= 80
            ? "bg-emerald-50"
            : pct !== null && pct >= 50
              ? "bg-amber-50"
              : "bg-rose-50"
        }`}>
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Wynik</div>
            <div className="mt-1 text-2xl font-bold text-zinc-950">
              {result.pointsAwarded}/{result.maxPoints}
              {pct !== null ? <span className="ml-2 text-base font-semibold text-zinc-500">{pct}%</span> : null}
            </div>
          </div>
          {result.needHumanReview ? (
            <span className="rounded-full bg-amber-200 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
              do weryfikacji
            </span>
          ) : null}
        </div>
      ) : null}

      <div className="space-y-4 px-5 py-4">
        {result.summary ? (
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-zinc-400">Podsumowanie</div>
            <p className="mt-1 text-sm leading-7 text-zinc-700">{result.summary}</p>
          </div>
        ) : null}

        {result.scoreRationale ? (
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-zinc-400">Uzasadnienie</div>
            <p className="mt-1 text-sm leading-7 text-zinc-700">{result.scoreRationale}</p>
          </div>
        ) : null}

        {result.criteria.length > 0 ? (
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-zinc-400">Kryteria</div>
            <div className="mt-2 space-y-2">
              {result.criteria.map((criterion, index) => (
                <div
                  key={`${criterion.criterion ?? "c"}-${index}`}
                  className="flex items-start justify-between gap-3 rounded-xl bg-zinc-50 px-4 py-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-zinc-900">
                      {criterion.criterion ?? "Kryterium"}
                    </div>
                    {criterion.explanation ? (
                      <p className="mt-1 text-xs leading-5 text-zinc-600">{criterion.explanation}</p>
                    ) : null}
                  </div>
                  {typeof criterion.points === "number" ? (
                    <span className="shrink-0 text-sm font-semibold text-emerald-700">
                      {criterion.points} pkt
                    </span>
                  ) : null}
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {result.mistakesFound.length > 0 ? (
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-rose-500">Błędy</div>
            <ul className="mt-1 space-y-1 text-sm text-zinc-700">
              {result.mistakesFound.map((item) => (
                <li key={item}>• {item}</li>
              ))}
            </ul>
          </div>
        ) : null}

        {result.strengths.length > 0 ? (
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-emerald-600">Co było dobre</div>
            <ul className="mt-1 space-y-1 text-sm text-zinc-700">
              {result.strengths.map((item) => (
                <li key={item}>• {item}</li>
              ))}
            </ul>
          </div>
        ) : null}

        {result.extractedSolution ? (
          <details>
            <summary className="cursor-pointer text-xs font-medium text-zinc-500 hover:text-zinc-700">
              Co odczytał AI z Twojego zdjęcia
            </summary>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-zinc-600">
              {result.extractedSolution}
            </p>
          </details>
        ) : null}

        {result.matchedRubricClause ? (
          <details>
            <summary className="cursor-pointer text-xs font-medium text-zinc-500 hover:text-zinc-700">
              Trafiona rubryka CKE
            </summary>
            <p className="mt-2 text-sm leading-7 text-zinc-600">
              {result.matchedRubricClause}
            </p>
          </details>
        ) : null}

        {typeof result.confidence === "number" ? (
          <div className="text-xs text-zinc-400">
            Pewność modelu: {Math.round(result.confidence * 100)}%
          </div>
        ) : null}
      </div>
    </section>
  );
}
