"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Confetti from "react-confetti";
import type { Task, TaskListItem } from "@/lib/types";
import { formatMegaTag, formatSubTag } from "@/lib/task-presentation";
import {
  loadAttemptsForTask,
  loadAttempts,
  subscribeToAttempts,
  getServerSnapshot,
  saveAttempt,
  type StoredAttempt,
} from "@/lib/attempts";
import { selectNextTask, type SelectableTask } from "@/lib/task-selection";
import { computeEloRatings, buildTaskLookup } from "@/lib/ratings";
import { validateSubmissionFile } from "@/lib/file-validation";
import { prepareUploadImage } from "@/lib/image-processing";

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
  keyMistake?: string;
  extractedSolution?: string;
  scoreRationale?: string;
  matchedRubricClause?: string;
  rejectionReason?: string;
  mistakesFound: string[];
  strengths: string[];
  criteria: GradeCriterion[];
  raw: Record<string, unknown>;
};

// Mirror of BLOCKING_REJECTIONS in src/lib/grading.ts — kept inline so the client
// bundle doesn't pull in the server-side Gemini SDK via grading.ts.
const BLOCKING_REJECTIONS = new Set(["blank", "unreadable", "not_a_solution", "wrong_task"]);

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
  const keyMistakeRaw = raw.key_mistake ?? raw.keyMistake;
  const keyMistake =
    typeof keyMistakeRaw === "string" && keyMistakeRaw.trim().length > 0
      ? keyMistakeRaw.trim()
      : undefined;

  return {
    pointsAwarded,
    maxPoints,
    confidence,
    needHumanReview,
    summary,
    keyMistake,
    extractedSolution: asString(raw.extracted_solution),
    scoreRationale,
    matchedRubricClause,
    rejectionReason: asString(raw.rejection_reason ?? raw.rejectionReason),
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

const INSTANT_GRADE_LETTERS = ["A", "B", "C", "D"] as const;
type AnswerLetter = (typeof INSTANT_GRADE_LETTERS)[number];

export function SolveTaskShell({ task, allTasks }: { task: Task; allTasks: TaskListItem[] }) {
  // Instant local grading for single-point ABCD tasks — no API call needed
  const isInstantGrade = task.task_type === "closed_abcd" && task.max_points === 1;
  // PP exams have multiple versions (Wersja I / Wersja II / Wersja III) in the same answer_key
  const answerVersions = task.answer_key.split(" / ").map((s) => s.trim().toUpperCase());
  const isMultiVersion = answerVersions.length > 1;
  const ROMAN = ["I", "II", "III", "IV"] as const;

  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<NormalizedGradeResult | null>(null);
  const [attempts, setAttempts] = useState<StoredAttempt[]>([]);
  const [studentText, setStudentText] = useState("");
  const [showConfetti, setShowConfetti] = useState(false);
  const [confettiEnabled, setConfettiEnabled] = useState(true);
  const [formOpen, setFormOpen] = useState(true);
  const [selectedAnswer, setSelectedAnswer] = useState<AnswerLetter | null>(null);
  // null = not yet chosen; for single-version tasks defaults to 0 immediately
  const [selectedVersion, setSelectedVersion] = useState<number | null>(isMultiVersion ? null : 0);
  const resultRef = useRef<HTMLDivElement>(null);

  // All attempts across all tasks — used for Elo-based next-task selection
  const allAttempts = useSyncExternalStore(subscribeToAttempts, loadAttempts, getServerSnapshot);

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

  // Auto-scroll to result after grading completes
  useEffect(() => {
    if (result && resultRef.current) {
      const id = setTimeout(() => {
        resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 80);
      return () => clearTimeout(id);
    }
  }, [result]);

  const latestAttempt = attempts[0] ?? null;
  // For instant-grade: suppress latestAttempt fallback while picker is reset for retry
  const suppressAttemptFallback =
    isInstantGrade &&
    result === null &&
    selectedAnswer === null &&
    (isMultiVersion ? selectedVersion === null : true) &&
    attempts.length > 0;
  const currentResult = result ?? (!suppressAttemptFallback && latestAttempt ? normalizeGradeResult(latestAttempt.result) : null);

  // Smart next task: exclude current task, use Elo ratings over all attempts
  const nextTask = (() => {
    const taskLookup = buildTaskLookup(allTasks);
    const eloRatings = computeEloRatings(allAttempts, taskLookup);
    const selectableTasks: SelectableTask[] = allTasks
      .filter((t) => t.id !== task.id)
      .map((t) => ({
        id: t.id,
        sub_tag: t.sub_tag,
        difficulty_rating: t.difficulty_rating,
      }));
    return selectNextTask(selectableTasks, eloRatings, allAttempts);
  })();

  function handleAnswerSelect(letter: AnswerLetter) {
    if (selectedAnswer !== null || selectedVersion === null) return;

    const effectiveKey = answerVersions[selectedVersion] ?? task.answer_key.toUpperCase();
    const correct = letter === effectiveKey;
    setSelectedAnswer(letter);

    const normalized: NormalizedGradeResult = {
      pointsAwarded: correct ? 1 : 0,
      maxPoints: 1,
      needHumanReview: false,
      summary: correct
        ? `Prawidłowa odpowiedź: ${effectiveKey}.`
        : `Błąd — prawidłowa odpowiedź to ${effectiveKey}.`,
      mistakesFound: [],
      strengths: [],
      criteria: [],
      raw: {
        points_awarded: correct ? 1 : 0,
        max_points: 1,
        selected_answer: letter,
        correct_answer: task.answer_key,
      },
    };

    setResult(normalized);

    if (confettiEnabled && correct) {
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
      fileName: "",
      fileSize: 0,
      createdAt: new Date().toISOString(),
      result: normalized,
    };

    const nextAttempts = saveAttempt(attempt);
    setAttempts(nextAttempts.filter((item) => item.taskId === task.id));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!photo) {
      setError("Dodaj zdjęcie rozwiązania przed wysłaniem.");
      return;
    }

    const validationError = validateSubmissionFile(photo);
    if (validationError) {
      setError(validationError);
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

      // Blocking rejections (blank / unreadable / not_a_solution / wrong_task):
      // don't persist as an attempt — they'd pollute per-tag stats and Elo with
      // photo-quality zeros instead of math-skill zeros. Also keep the form
      // open so the user can retake the photo immediately. The server-side
      // Polish prefix in `summary` already tells them what went wrong.
      const isBlockingRejection =
        typeof normalized.rejectionReason === "string" &&
        BLOCKING_REJECTIONS.has(normalized.rejectionReason);

      if (isBlockingRejection) {
        return;
      }

      setFormOpen(false);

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
    <main className="min-h-screen bg-ground px-4 py-5 sm:px-6 sm:py-8">
      {showConfetti ? (
        <Confetti
          recycle={false}
          numberOfPieces={300}
          style={{ position: "fixed", top: 0, left: 0, width: "100%", height: "100%", zIndex: 50, pointerEvents: "none" }}
        />
      ) : null}

      <div className="mx-auto max-w-xl space-y-3">
        {/* ── Nav row ── */}
        <div className="flex items-center justify-between">
          <Link
            href="/zadania"
            className="-ml-2 flex min-h-[44px] items-center rounded-sm px-2 text-sm text-ink-muted hover:text-ink"
            style={{ transition: "color var(--motion-fast) ease-out" }}
          >
            ← Lista zadań
          </Link>
          <button
            className="text-xs text-ink-subtle hover:text-ink-muted"
            style={{ transition: "color var(--motion-fast) ease-out" }}
            onClick={() => {
              const next = !confettiEnabled;
              setConfettiEnabled(next);
              window.localStorage.setItem(CONFETTI_STORAGE_KEY, String(next));
            }}
            title={confettiEnabled ? "Wyłącz konfetti" : "Włącz konfetti"}
            type="button"
          >
            {confettiEnabled ? "🎉" : "konfetti wył."}
          </button>
        </div>

        {/* ── Task card ── */}
        <section className="bg-surface border border-border rounded-sm p-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs bg-chip text-ink-muted px-2.5 py-1 rounded-pill tabular-nums">
              Zadanie {task.number}
            </span>
            <span className="text-xs bg-chip text-ink-muted px-2.5 py-1 rounded-pill tabular-nums">
              {task.source_year} {task.source_level}
            </span>
            <span className="text-xs bg-chip text-ink-muted px-2.5 py-1 rounded-pill tabular-nums">
              {task.max_points} pkt
            </span>
          </div>
          <h1 className="mt-3 font-serif text-base leading-snug text-ink line-clamp-4">
            {task.title}
          </h1>
          <a
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-sm bg-ink px-4 py-3 text-sm font-medium text-surface"
            style={{ transition: "background-color var(--motion-fast) ease-out" }}
            href={`${task.pdf_urls.arkusz}#page=${task.arkusz_pdf_page}`}
            rel="noopener noreferrer"
            target="_blank"
          >
            Otwórz treść zadania — str. {task.arkusz_pdf_page}
            <span className="text-surface/60 text-xs">↗</span>
          </a>
        </section>

        {/* ── Answer input — ABCD picker for 1-pt closed tasks, photo upload otherwise ── */}
        {isInstantGrade ? (
          <section className="bg-surface border border-border rounded-sm p-4">
            {/* Version picker — only for PP exams with multiple exam versions */}
            {isMultiVersion && selectedVersion === null ? (
              <>
                <h2 className="text-sm font-semibold text-ink">Która wersja arkusza?</h2>
                <div className="mt-3 flex gap-2">
                  {answerVersions.map((_, idx) => (
                    <button
                      className="flex-1 min-h-[48px] rounded-sm border border-border bg-chip text-sm font-semibold text-ink"
                      key={idx}
                      onClick={() => setSelectedVersion(idx)}
                      type="button"
                    >
                      {ROMAN[idx]}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-ink">Wybierz odpowiedź</h2>
                  {isMultiVersion && selectedVersion !== null ? (
                    <span className="text-xs text-ink-subtle">
                      Wersja {ROMAN[selectedVersion]}
                    </span>
                  ) : null}
                </div>
                <div className="mt-3 grid grid-cols-4 gap-2">
                  {INSTANT_GRADE_LETTERS.map((letter) => {
                    const isSelected = selectedAnswer === letter;
                    const effectiveKey = selectedVersion !== null
                      ? (answerVersions[selectedVersion] ?? "")
                      : "";
                    const isCorrectLetter = effectiveKey === letter;
                    const isAnswered = selectedAnswer !== null;

                    let cls =
                      "min-h-[56px] rounded-sm text-lg font-semibold tabular-nums transition-colors ";
                    if (!isAnswered) {
                      cls += "border border-border bg-chip text-ink";
                    } else if (isSelected && isCorrectLetter) {
                      cls += "border border-success/40 bg-success/10 text-success";
                    } else if (isSelected && !isCorrectLetter) {
                      cls += "border border-danger/40 bg-danger/10 text-danger line-through";
                    } else if (!isSelected && isCorrectLetter) {
                      cls += "border border-success/40 bg-success/10 text-success";
                    } else {
                      cls += "border border-border bg-chip text-ink-subtle opacity-40";
                    }

                    return (
                      <button
                        className={cls}
                        disabled={isAnswered}
                        key={letter}
                        onClick={() => handleAnswerSelect(letter)}
                        type="button"
                      >
                        {letter}
                      </button>
                    );
                  })}
                </div>
                {selectedAnswer !== null ? (
                  <button
                    className="mt-3 w-full text-xs text-ink-subtle hover:text-ink-muted"
                    style={{ transition: "color var(--motion-fast) ease-out" }}
                    onClick={() => {
                      setSelectedAnswer(null);
                      setSelectedVersion(isMultiVersion ? null : 0);
                      setResult(null);
                    }}
                    type="button"
                  >
                    Spróbuj ponownie
                  </button>
                ) : null}
              </>
            )}
          </section>
        ) : formOpen ? (
          <section className="bg-surface border border-border rounded-sm p-4">
            <form onSubmit={handleSubmit}>
              <h2 className="text-sm font-semibold text-ink">Prześlij rozwiązanie</h2>

              {/* Photo upload — full-area tap target, opens camera on mobile */}
              <label className="mt-3 block cursor-pointer">
                {photoPreviewUrl ? (
                  <div className="overflow-hidden rounded-sm border border-border bg-chip">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      alt="Podgląd zdjęcia"
                      className="max-h-80 w-full object-contain"
                      src={photoPreviewUrl}
                    />
                  </div>
                ) : (
                  <div
                    className="flex flex-col items-center justify-center gap-3 rounded-sm border-2 border-dashed border-border py-12 text-center"
                    style={{ transition: "border-color var(--motion-fast) ease-out, background-color var(--motion-fast) ease-out" }}
                  >
                    <svg
                      className="h-9 w-9 text-ink-subtle"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={1.5}
                      aria-hidden="true"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" d="M6.827 6.175A2.31 2.31 0 0 1 5.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 0 0 2.25 2.25h15A2.25 2.25 0 0 0 21.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 0 0-1.134-.175 2.31 2.31 0 0 1-1.64-1.055l-.822-1.316a2.192 2.192 0 0 0-1.736-1.039 48.774 48.774 0 0 0-5.232 0 2.192 2.192 0 0 0-1.736 1.039l-.821 1.316Z" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 12.75a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0ZM18.75 10.5h.008v.008h-.008V10.5Z" />
                    </svg>
                    <div>
                      <span className="text-sm font-medium text-ink-muted">Dotknij, aby dodać zdjęcie</span>
                      <span className="mt-0.5 block text-xs text-ink-subtle">JPG, PNG, HEIC</span>
                    </div>
                  </div>
                )}
                <input
                  className="sr-only"
                  accept="image/*"
                  capture="environment"
                  onChange={async (event) => {
                    setError(null);
                    setResult(null);
                    const input = event.target;
                    const file = input.files?.[0] ?? null;
                    if (!file) {
                      setPhoto(null);
                      return;
                    }

                    // Normalise first (EXIF rotation + resize + JPEG), then validate the
                    // resulting file. Falls back to the original on any browser-API failure.
                    let uploadFile = file;
                    try {
                      uploadFile = await prepareUploadImage(file);
                    } catch {
                      uploadFile = file;
                    }

                    const validationError = validateSubmissionFile(uploadFile);
                    if (validationError) {
                      setError(validationError);
                      setPhoto(null);
                      input.value = "";
                      return;
                    }
                    setPhoto(uploadFile);
                  }}
                  type="file"
                />
              </label>

              {/* Optional student notes */}
              <details className="mt-3">
                <summary
                  className="cursor-pointer text-xs text-ink-subtle hover:text-ink-muted"
                  style={{ transition: "color var(--motion-fast) ease-out" }}
                >
                  Dodaj opis (opcjonalne)
                </summary>
                <textarea
                  className="mt-2 min-h-20 w-full rounded-sm border border-border bg-surface px-3 py-2.5 text-sm leading-6 text-ink outline-none focus:border-border-strong"
                  onChange={(event) => setStudentText(event.target.value)}
                  placeholder="Tok rozumowania, wynik, uwagi..."
                  value={studentText}
                />
              </details>

              {/* Actions */}
              <div className="mt-3 flex gap-2">
                <button
                  className="flex-1 rounded-sm bg-ink py-3 text-sm font-medium text-surface disabled:bg-chip disabled:text-ink-subtle"
                  style={{ transition: "background-color var(--motion-fast) ease-out" }}
                  disabled={isSubmitting || !photo}
                  type="submit"
                >
                  {isSubmitting ? "Ocenianie..." : "Oceń rozwiązanie"}
                </button>
                {photo ? (
                  <button
                    className="rounded-sm border border-border px-4 py-3 text-sm text-ink-muted hover:bg-chip"
                    style={{ transition: "background-color var(--motion-fast) ease-out" }}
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
                <p className="mt-3 text-center text-xs text-ink-subtle">
                  AI odczytuje i ocenia według rubryki CKE...
                </p>
              ) : null}

              {error ? (
                <div className="mt-3 rounded-sm border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger">
                  {error}
                </div>
              ) : null}
            </form>
          </section>
        ) : (
          /* Collapsed form — shown after grading completes */
          <section className="bg-surface border border-border rounded-sm">
            <div className="flex items-center justify-between px-4 py-3">
              <span className="text-sm text-ink-muted">Rozwiązanie ocenione</span>
              <button
                className="-mr-1 min-h-[44px] rounded-sm px-3 text-sm text-ink-muted hover:text-ink"
                style={{ transition: "color var(--motion-fast) ease-out" }}
                onClick={() => setFormOpen(true)}
                type="button"
              >
                Prześlij ponownie
              </button>
            </div>
          </section>
        )}

        {/* ── Result card ── */}
        {currentResult ? (
          <div ref={resultRef}>
            <ResultCard result={currentResult} />
          </div>
        ) : null}

        {/* ── Post-grading navigation ── */}
        {currentResult ? (
          <div className="flex flex-col gap-2">
            {nextTask ? (
              <Link
                href={`/solve/${nextTask.taskId}`}
                className="flex items-center justify-center rounded-sm bg-ink py-3.5 text-sm font-medium text-surface"
                style={{ transition: "background-color var(--motion-fast) ease-out" }}
              >
                Następne zadanie →
              </Link>
            ) : null}
            <div className="flex gap-2">
              <Link
                href={`/task/${task.id}`}
                className="flex flex-1 items-center justify-center rounded-sm border border-border bg-surface py-3 text-sm text-ink-muted hover:bg-chip"
                style={{ transition: "background-color var(--motion-fast) ease-out" }}
              >
                Rubryka i odp.
              </Link>
              <Link
                href="/zadania"
                className="flex flex-1 items-center justify-center rounded-sm border border-border bg-surface py-3 text-sm text-ink-muted hover:bg-chip"
                style={{ transition: "background-color var(--motion-fast) ease-out" }}
              >
                Lista zadań
              </Link>
            </div>
          </div>
        ) : null}

        {/* ── Task details (collapsed, after result) ── */}
        {currentResult ? (
          <details className="group bg-surface border border-border rounded-sm">
            <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3">
              <span className="text-sm font-semibold text-ink">Szczegóły zadania</span>
              <span className="text-xs text-ink-subtle transition-transform group-open:rotate-90">▶</span>
            </summary>
            <div className="space-y-3 border-t border-border px-4 py-3">
              <div>
                <div className="text-xs text-ink-subtle">Dział</div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  <span className="rounded-pill border border-border bg-chip px-2.5 py-1 text-xs font-medium text-ink-muted">
                    {formatMegaTag(task.mega_tag)}
                  </span>
                  <span className="rounded-pill border border-border bg-chip px-2.5 py-1 text-xs font-medium text-ink-muted">
                    {formatSubTag(task.sub_tag)}
                  </span>
                </div>
              </div>
              <div className="text-sm text-ink-muted">
                <span className="text-ink-subtle">Wymaganie: </span>
                {task.cke_requirement_code}
              </div>
            </div>
          </details>
        ) : null}

        {/* ── Attempt history ── */}
        {attempts.length > 0 ? (
          <details className="group bg-surface border border-border rounded-sm">
            <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3">
              <span className="text-sm font-semibold text-ink">
                Historia prób ({attempts.length})
              </span>
              <span className="text-xs text-ink-subtle transition-transform group-open:rotate-90">▶</span>
            </summary>
            <div className="space-y-2 border-t border-border px-4 py-3">
              {attempts.map((attempt) => {
                const normalizedResult = normalizeGradeResult(attempt.result);
                const pct = scorePercent(normalizedResult);

                return (
                  <div
                    className="flex items-center justify-between rounded-sm bg-chip px-3 py-2.5"
                    key={attempt.id}
                  >
                    <div className="min-w-0">
                      <div className="text-sm tabular-nums text-ink">
                        {formatTimestamp(attempt.createdAt)}
                      </div>
                      {normalizedResult.summary ? (
                        <p className="mt-0.5 line-clamp-1 text-xs text-ink-subtle">
                          {normalizedResult.summary}
                        </p>
                      ) : null}
                    </div>
                    {pct !== null ? (
                      <span className={`ml-3 shrink-0 rounded-pill px-2.5 py-0.5 text-xs font-semibold tabular-nums ${
                        pct >= 80
                          ? "bg-success/10 text-success"
                          : pct >= 40
                            ? "bg-warning/10 text-warning"
                            : "bg-danger/10 text-danger"
                      }`}>
                        {normalizedResult.pointsAwarded}/{normalizedResult.maxPoints}
                      </span>
                    ) : (
                      <span className="ml-3 text-xs text-ink-subtle">brak wyniku</span>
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

  const headerBg =
    pct !== null && pct >= 80
      ? "bg-success/5"
      : pct !== null && pct >= 40
        ? "bg-warning/5"
        : "bg-danger/5";

  const pctColor =
    pct !== null && pct >= 80
      ? "text-success"
      : pct !== null && pct >= 40
        ? "text-warning"
        : "text-danger";

  return (
    <div className="bg-surface border border-border rounded-sm overflow-hidden">
      {/* Score header */}
      {typeof result.pointsAwarded === "number" && typeof result.maxPoints === "number" ? (
        <div className={`flex items-start justify-between gap-4 px-4 py-4 border-b border-border ${headerBg}`}>
          <div>
            <div className="font-serif text-3xl font-medium tabular-nums text-ink leading-none">
              {result.pointsAwarded}
              <span className="text-ink-subtle text-xl">/{result.maxPoints}</span>
            </div>
            {pct !== null ? (
              <div className={`mt-1.5 text-sm tabular-nums font-medium ${pctColor}`}>
                {pct}%
              </div>
            ) : null}
          </div>
          {result.needHumanReview ? (
            <span className="rounded-pill bg-warning/10 px-2.5 py-1 text-xs font-medium text-warning">
              do weryfikacji
            </span>
          ) : null}
        </div>
      ) : null}

      <div className="space-y-4 px-4 py-4">
        {result.keyMistake ? (
          <div className="rounded-sm border border-danger/30 bg-danger/5 px-3 py-3">
            <div className="text-xs font-semibold uppercase tracking-[0.08em] text-danger">Kluczowy błąd</div>
            <p className="mt-1 text-sm leading-relaxed text-ink">{result.keyMistake}</p>
          </div>
        ) : null}

        {result.summary ? (
          <div>
            <div className="text-xs uppercase tracking-[0.08em] text-ink-subtle">Podsumowanie</div>
            <p className="mt-1.5 text-sm leading-relaxed text-ink">{result.summary}</p>
          </div>
        ) : null}

        {result.scoreRationale ? (
          <div>
            <div className="text-xs uppercase tracking-[0.08em] text-ink-subtle">Uzasadnienie</div>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">{result.scoreRationale}</p>
          </div>
        ) : null}

        {result.criteria.length > 0 ? (
          <div>
            <div className="text-xs uppercase tracking-[0.08em] text-ink-subtle">Kryteria</div>
            <div className="mt-2 space-y-1.5">
              {result.criteria.map((criterion, index) => (
                <div
                  key={`${criterion.criterion ?? "c"}-${index}`}
                  className="flex items-start justify-between gap-3 rounded-sm bg-chip px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="text-sm text-ink">
                      {criterion.criterion ?? "Kryterium"}
                    </div>
                    {criterion.explanation ? (
                      <p className="mt-0.5 text-xs leading-relaxed text-ink-subtle">
                        {criterion.explanation}
                      </p>
                    ) : null}
                  </div>
                  {typeof criterion.points === "number" ? (
                    <span className="shrink-0 text-sm font-semibold tabular-nums text-success">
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
            <div className="text-xs uppercase tracking-[0.08em] text-danger">Błędy</div>
            <ul className="mt-1.5 space-y-1 text-sm text-ink-muted">
              {result.mistakesFound.map((item) => (
                <li key={item}>• {item}</li>
              ))}
            </ul>
          </div>
        ) : null}

        {result.strengths.length > 0 ? (
          <div>
            <div className="text-xs uppercase tracking-[0.08em] text-success">Co było dobre</div>
            <ul className="mt-1.5 space-y-1 text-sm text-ink-muted">
              {result.strengths.map((item) => (
                <li key={item}>• {item}</li>
              ))}
            </ul>
          </div>
        ) : null}

        {result.extractedSolution ? (
          <details>
            <summary className="cursor-pointer text-xs text-ink-subtle hover:text-ink-muted">
              Co odczytał AI z Twojego zdjęcia
            </summary>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-ink-muted">
              {result.extractedSolution}
            </p>
          </details>
        ) : null}

        {result.matchedRubricClause ? (
          <details>
            <summary className="cursor-pointer text-xs text-ink-subtle hover:text-ink-muted">
              Trafiona rubryka CKE
            </summary>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">
              {result.matchedRubricClause}
            </p>
          </details>
        ) : null}

        {typeof result.confidence === "number" ? (
          <div className="text-xs tabular-nums text-ink-subtle">
            Pewność modelu: {Math.round(result.confidence * 100)}%
          </div>
        ) : null}
      </div>
    </div>
  );
}
