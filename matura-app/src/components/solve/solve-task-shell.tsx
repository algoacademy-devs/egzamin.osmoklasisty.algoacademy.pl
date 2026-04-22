"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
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
import Button from "@/components/ui/button";
import Chip from "@/components/ui/chip";
import {
  ArrowRightIcon,
  BackIcon,
  CameraIcon,
  CheckIcon,
  CloseIcon,
} from "@/components/ui/icons";

// ═════════════════════════════════════════════════════════════════════════════
// Storage / helpers (unchanged from pre-3D implementation)
// ═════════════════════════════════════════════════════════════════════════════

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
  return value.filter(
    (item): item is string => typeof item === "string" && item.trim().length > 0,
  );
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
        Boolean(item.criterion) ||
        typeof item.points === "number" ||
        Boolean(item.explanation),
    );
}

function extractErrorMessage(payload: unknown, fallbackMessage: string): string {
  if (!isRecord(payload)) return fallbackMessage;

  const topLevelMessage = asString(payload.message);
  if (topLevelMessage) return topLevelMessage;

  if (isRecord(payload.error)) {
    const nestedMessage = asString(payload.error.message);
    const nestedDetails = asString(payload.error.details);
    if (nestedMessage && nestedDetails) return `${nestedMessage} ${nestedDetails}`;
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
  ) {
    return null;
  }
  return Math.round((result.pointsAwarded / result.maxPoints) * 100);
}

type ResultTone = "ok" | "warn" | "bad" | "neutral";

function deriveResultTone(result: NormalizedGradeResult): ResultTone {
  const pct = scorePercent(result);
  if (pct === null) return "neutral";
  if (pct >= 80) return "ok";
  if (pct >= 40) return "warn";
  return "bad";
}

const INSTANT_GRADE_LETTERS = ["A", "B", "C", "D"] as const;
type AnswerLetter = (typeof INSTANT_GRADE_LETTERS)[number];

// ═════════════════════════════════════════════════════════════════════════════
// Phase state machine
//
// intro    — initial view. For instant-grade ABCD, shows answer picker inline.
//            For non-instant, shows camera CTA that opens the native file picker.
// capture  — brief transient state while the selected file is being validated
//            (preprocessing happens inline too — current pipeline is synchronous
//            validation only; EXIF/resize are owned by the server-side path).
// grading  — POST /api/grade is in flight; an animated 5-stage list renders.
// result   — response received (or instant-grade answer selected); shows the
//            color-coded hero + criteria breakdown.
//
// Transitions:
//   intro   --(file selected, passes validation)-->  capture --> grading
//   intro   --(ABCD answer picked)-------------->  result        (instant-grade)
//   grading --(API response)----------------------->  result
//   result  --(Rozwiąż jeszcze raz)----------------->  intro
// ═════════════════════════════════════════════════════════════════════════════

type Phase = "intro" | "capture" | "grading" | "result";

export function SolveTaskShell({
  task,
  allTasks,
}: {
  task: Task;
  allTasks: TaskListItem[];
}) {
  // --- Instant-grade eligibility (Invariant D) ----------------------------
  const isInstantGrade = task.task_type === "closed_abcd" && task.max_points === 1;
  // PP exams: multiple versions share an answer_key string like "A / B / C"
  const answerVersions = task.answer_key
    .split(" / ")
    .map((s) => s.trim().toUpperCase());
  const isMultiVersion = answerVersions.length > 1;
  const ROMAN = ["I", "II", "III", "IV"] as const;

  // --- Core state ----------------------------------------------------------
  const [phase, setPhase] = useState<Phase>("intro");
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<NormalizedGradeResult | null>(null);
  const [attempts, setAttempts] = useState<StoredAttempt[]>([]);
  const [studentText, setStudentText] = useState("");
  const [showConfetti, setShowConfetti] = useState(false);
  const [confettiEnabled, setConfettiEnabled] = useState(true);
  const [selectedAnswer, setSelectedAnswer] = useState<AnswerLetter | null>(null);
  const [selectedVersion, setSelectedVersion] = useState<number | null>(
    isMultiVersion ? null : 0,
  );
  const resultRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // All attempts across all tasks — Elo-based next-task selection
  const allAttempts = useSyncExternalStore(
    subscribeToAttempts,
    loadAttempts,
    getServerSnapshot,
  );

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

  // If the user already has attempts on this task and hasn't started a new
  // flow, show the most recent result on entry.
  const latestAttempt = attempts[0] ?? null;
  const suppressAttemptFallback =
    isInstantGrade &&
    result === null &&
    selectedAnswer === null &&
    (isMultiVersion ? selectedVersion === null : true);
  const fallbackResult =
    !suppressAttemptFallback && latestAttempt
      ? normalizeGradeResult(latestAttempt.result)
      : null;
  const currentResult = result ?? fallbackResult;

  // On mount: if we have a cached attempt and we're not in a fresh-pick
  // instant-grade state, jump straight to result so returning users see
  // their last grade.
  useEffect(() => {
    if (phase === "intro" && currentResult && result === null && !suppressAttemptFallback) {
      setPhase("result");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-scroll to result when we enter the result phase.
  useEffect(() => {
    if (phase === "result" && resultRef.current) {
      const id = setTimeout(() => {
        resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 80);
      return () => clearTimeout(id);
    }
  }, [phase]);

  // Adaptive next-task suggestion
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

  // ── Instant-grade ABCD path (Invariant D) ──────────────────────────────
  const handleAnswerSelect = useCallback(
    (letter: AnswerLetter) => {
      if (selectedAnswer !== null || selectedVersion === null) return;

      const effectiveKey =
        answerVersions[selectedVersion] ?? task.answer_key.toUpperCase();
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
      setPhase("result");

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
    },
    [
      selectedAnswer,
      selectedVersion,
      answerVersions,
      task.answer_key,
      task.id,
      task.number,
      task.title,
      task.source_year,
      task.source_level,
      confettiEnabled,
    ],
  );

  // ── API-grade path (Invariant A + G) ────────────────────────────────────
  // Called when the user selects a file via the hidden <input type="file">.
  // Validation runs inline; if it passes, we briefly show the capture phase
  // (preprocessing placeholder) and then fire the POST /api/grade request.
  const handleFileSelected = useCallback(
    async (file: File) => {
      setError(null);
      setResult(null);

      // Invariant G: validate before any network call.
      const validationError = validateSubmissionFile(file);
      if (validationError) {
        setError(validationError);
        setPhoto(null);
        return;
      }

      setPhoto(file);
      setPhase("capture");

      // Give the preview URL effect a paint tick, then start grading.
      await new Promise((r) => setTimeout(r, 180));

      setPhase("grading");

      try {
        // Invariant A: request body is identical to the previous implementation.
        const formData = new FormData();
        formData.set("taskId", task.id);
        formData.set("photo", file);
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
        setPhase("result");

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

        // Invariant B: attempt shape unchanged. localStorage key unchanged
        // (owned by src/lib/attempts.ts).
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
          fileName: file.name,
          fileSize: file.size,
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
        // Return to intro so the user can retry with a new file.
        setPhase("intro");
        setPhoto(null);
      }
    },
    [
      task.id,
      task.number,
      task.title,
      task.source_year,
      task.source_level,
      studentText,
      confettiEnabled,
    ],
  );

  const handleOpenPicker = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  // "Rozwiąż jeszcze raz" — reset to intro, clear transient state, keep history.
  const handleRetry = useCallback(() => {
    setResult(null);
    setPhoto(null);
    setStudentText("");
    setError(null);
    setSelectedAnswer(null);
    setSelectedVersion(isMultiVersion ? null : 0);
    setPhase("intro");
  }, [isMultiVersion]);

  const toggleConfetti = useCallback(() => {
    const next = !confettiEnabled;
    setConfettiEnabled(next);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(CONFETTI_STORAGE_KEY, String(next));
    }
  }, [confettiEnabled]);

  // ═════════════════════════════════════════════════════════════════════
  // Render — explicit switch over phase (per IMPLEMENTATION_PLAN §9 Risk 2)
  // ═════════════════════════════════════════════════════════════════════

  return (
    <main className="min-h-screen bg-ground px-4 py-5 sm:px-6 sm:py-8">
      {showConfetti ? (
        <Confetti
          recycle={false}
          numberOfPieces={300}
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            width: "100%",
            height: "100%",
            zIndex: 50,
            pointerEvents: "none",
          }}
        />
      ) : null}

      <div className="mx-auto max-w-xl space-y-3">
        {/* Nav row — stays visible across phases except capture/grading
            (those take the full viewport for focus). */}
        {phase === "intro" || phase === "result" ? (
          <div className="flex items-center justify-between">
            <Link
              href="/zadania"
              className="-ml-2 inline-flex min-h-[44px] items-center gap-1 rounded-sm px-2 text-sm text-ink-muted hover:text-ink"
              style={{ transition: "color var(--motion-fast) ease-out" }}
            >
              <BackIcon width={14} height={14} aria-hidden="true" />
              Lista zadań
            </Link>
            <button
              aria-label={
                confettiEnabled ? "Wyłącz konfetti" : "Włącz konfetti"
              }
              aria-pressed={confettiEnabled}
              className="-mr-2 inline-flex min-h-11 items-center rounded-sm px-2 text-xs text-ink-subtle hover:text-ink-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              style={{ transition: "color var(--motion-fast) ease-out" }}
              onClick={toggleConfetti}
              title={confettiEnabled ? "Wyłącz konfetti" : "Włącz konfetti"}
              type="button"
            >
              {confettiEnabled ? "🎉" : "konfetti wył."}
            </button>
          </div>
        ) : null}

        {/* Invariant G: the single `<input type="file">` with
            accept="image/*" + capture="environment" is rendered once at the
            shell level so tapping the CTA in any phase wires through to the
            same native picker (mobile OS opens the camera directly). */}
        <input
          ref={fileInputRef}
          className="sr-only"
          accept="image/*"
          capture="environment"
          type="file"
          onChange={(event) => {
            const file = event.target.files?.[0] ?? null;
            // clear the input so re-selecting the same file re-triggers onChange
            event.target.value = "";
            if (file) {
              void handleFileSelected(file);
            }
          }}
        />

        {phase === "intro" ? (
          <SolveIntro
            task={task}
            isInstantGrade={isInstantGrade}
            answerVersions={answerVersions}
            isMultiVersion={isMultiVersion}
            roman={ROMAN}
            selectedAnswer={selectedAnswer}
            selectedVersion={selectedVersion}
            studentText={studentText}
            onStudentTextChange={setStudentText}
            onAnswerSelect={handleAnswerSelect}
            onVersionSelect={(idx) => setSelectedVersion(idx)}
            onOpenPicker={handleOpenPicker}
            error={error}
          />
        ) : null}

        {phase === "capture" ? (
          <SolveCapturing
            photoPreviewUrl={photoPreviewUrl}
            fileName={photo?.name ?? null}
          />
        ) : null}

        {phase === "grading" ? (
          <SolveGrading task={task} photoPreviewUrl={photoPreviewUrl} />
        ) : null}

        {phase === "result" && currentResult ? (
          <div ref={resultRef} className="space-y-3">
            <SolveResultView
              task={task}
              result={currentResult}
              nextTaskId={nextTask?.taskId}
              isInstantGrade={isInstantGrade}
              onRetry={handleRetry}
            />

            {/* Task details (collapsed, after result) */}
            <details className="group bg-surface border border-border rounded-md">
              <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3">
                <span className="text-sm font-semibold text-ink">
                  Szczegóły zadania
                </span>
                <span className="text-xs text-ink-subtle transition-transform group-open:rotate-90">
                  ▶
                </span>
              </summary>
              <div className="space-y-3 border-t border-border px-4 py-3">
                <div>
                  <div className="text-xs text-ink-subtle">Dział</div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    <Chip variant="neutral" size="sm">
                      {formatMegaTag(task.mega_tag)}
                    </Chip>
                    <Chip variant="neutral" size="sm">
                      {formatSubTag(task.sub_tag)}
                    </Chip>
                  </div>
                </div>
                <div className="text-sm text-ink-muted">
                  <span className="text-ink-subtle">Wymaganie: </span>
                  {task.cke_requirement_code}
                </div>
              </div>
            </details>

            {/* Attempt history — cross-tab sync preserved via saveAttempt/attempts store */}
            {attempts.length > 0 ? (
              <details className="group bg-surface border border-border rounded-md">
                <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3">
                  <span className="text-sm font-semibold text-ink">
                    Historia prób ({attempts.length})
                  </span>
                  <span className="text-xs text-ink-subtle transition-transform group-open:rotate-90">
                    ▶
                  </span>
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
                          <span
                            className={`ml-3 shrink-0 rounded-pill px-2.5 py-0.5 text-xs font-semibold tabular-nums ${
                              pct >= 80
                                ? "bg-ok-soft text-ok"
                                : pct >= 40
                                  ? "bg-warn-soft text-warn"
                                  : "bg-bad-soft text-bad"
                            }`}
                          >
                            {normalizedResult.pointsAwarded}/
                            {normalizedResult.maxPoints}
                          </span>
                        ) : (
                          <span className="ml-3 text-xs text-ink-subtle">
                            brak wyniku
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </details>
            ) : null}
          </div>
        ) : null}
      </div>
    </main>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// Phase views
// ═════════════════════════════════════════════════════════════════════════════

function SolveIntro({
  task,
  isInstantGrade,
  answerVersions,
  isMultiVersion,
  roman,
  selectedAnswer,
  selectedVersion,
  studentText,
  onStudentTextChange,
  onAnswerSelect,
  onVersionSelect,
  onOpenPicker,
  error,
}: {
  task: Task;
  isInstantGrade: boolean;
  answerVersions: string[];
  isMultiVersion: boolean;
  roman: readonly string[];
  selectedAnswer: AnswerLetter | null;
  selectedVersion: number | null;
  studentText: string;
  onStudentTextChange: (value: string) => void;
  onAnswerSelect: (letter: AnswerLetter) => void;
  onVersionSelect: (idx: number) => void;
  onOpenPicker: () => void;
  error: string | null;
}) {
  return (
    <div className="space-y-3">
      {/* Heading */}
      <div className="px-1 pt-1">
        <h1 className="font-serif text-2xl leading-tight tracking-[-0.01em] text-ink text-pretty">
          {isInstantGrade
            ? "Wybierz odpowiedź."
            : "Rozwiąż zadanie na kartce."}
        </h1>
        {!isInstantGrade ? (
          <p className="mt-1.5 text-pretty text-sm leading-relaxed text-ink-muted">
            Gdy skończysz — zrób zdjęcie. AI oceni je zgodnie z oficjalną
            rubryką CKE i pokaże, gdzie tracisz punkty.
          </p>
        ) : null}
      </div>

      {/* Task card */}
      <section className="bg-surface border border-border rounded-md p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <Chip variant="solid" size="sm">
            Zadanie {task.number}
          </Chip>
          <Chip variant="neutral" size="sm">
            {task.source_year} {task.source_level}
          </Chip>
          <Chip variant="neutral" size="sm">
            {task.max_points} pkt
          </Chip>
        </div>
        <h2 className="mt-3 font-serif text-lg leading-snug text-ink text-pretty line-clamp-4">
          {task.title}
        </h2>
        <a
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-sm bg-chip px-4 py-2.5 text-sm text-ink-muted hover:bg-ground-2"
          style={{ transition: "background-color var(--motion-fast) ease-out" }}
          href={`${task.pdf_urls.arkusz}#page=${task.arkusz_pdf_page}`}
          rel="noopener noreferrer"
          target="_blank"
        >
          Otwórz treść zadania — str. {task.arkusz_pdf_page}
          <span className="text-ink-subtle text-xs">↗</span>
        </a>
      </section>

      {/* Primary interaction zone — ABCD picker OR camera CTAs */}
      {isInstantGrade ? (
        <section className="bg-surface border border-border rounded-md p-4">
          {isMultiVersion && selectedVersion === null ? (
            <>
              <h3 className="text-sm font-semibold text-ink">
                Która wersja arkusza?
              </h3>
              <div className="mt-3 grid grid-cols-3 gap-2">
                {answerVersions.map((_, idx) => (
                  <button
                    className="min-h-[48px] rounded-sm border border-border bg-chip text-sm font-semibold text-ink hover:bg-ground-2"
                    style={{
                      transition:
                        "background-color var(--motion-fast) ease-out",
                    }}
                    key={idx}
                    onClick={() => onVersionSelect(idx)}
                    type="button"
                  >
                    Wersja {roman[idx]}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-ink">
                  Wybierz odpowiedź
                </h3>
                {isMultiVersion && selectedVersion !== null ? (
                  <span className="text-xs text-ink-subtle">
                    Wersja {roman[selectedVersion]}
                  </span>
                ) : null}
              </div>
              <div className="mt-3 grid grid-cols-4 gap-2">
                {INSTANT_GRADE_LETTERS.map((letter) => {
                  const isSelected = selectedAnswer === letter;
                  const effectiveKey =
                    selectedVersion !== null
                      ? (answerVersions[selectedVersion] ?? "")
                      : "";
                  const isCorrectLetter = effectiveKey === letter;
                  const isAnswered = selectedAnswer !== null;

                  let cls =
                    "min-h-[56px] rounded-sm text-lg font-semibold tabular-nums transition-colors ";
                  if (!isAnswered) {
                    cls +=
                      "border border-border bg-chip text-ink hover:bg-ground-2";
                  } else if (isSelected && isCorrectLetter) {
                    cls += "border border-ok/40 bg-ok-soft text-ok";
                  } else if (isSelected && !isCorrectLetter) {
                    cls +=
                      "border border-bad/40 bg-bad-soft text-bad line-through";
                  } else if (!isSelected && isCorrectLetter) {
                    cls += "border border-ok/40 bg-ok-soft text-ok";
                  } else {
                    cls += "border border-border bg-chip text-ink-subtle opacity-40";
                  }

                  return (
                    <button
                      className={cls}
                      disabled={isAnswered}
                      key={letter}
                      onClick={() => onAnswerSelect(letter)}
                      type="button"
                    >
                      {letter}
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </section>
      ) : (
        <>
          {/* Tips card */}
          <section className="bg-surface border border-border rounded-md p-4">
            <div className="text-[11px] uppercase tracking-[0.08em] text-ink-subtle mb-2">
              Wskazówki żeby AI oceniło Cię dobrze
            </div>
            <ul className="space-y-1.5 text-sm text-ink-muted">
              <li className="flex gap-2.5">
                <span className="w-5 text-center" aria-hidden="true">
                  📄
                </span>
                <span>Jedno zdjęcie = jedno zadanie. Nie łącz kilku.</span>
              </li>
              <li className="flex gap-2.5">
                <span className="w-5 text-center" aria-hidden="true">
                  ✏️
                </span>
                <span>Pisz czytelnie. Drukowanymi, jeśli możesz.</span>
              </li>
              <li className="flex gap-2.5">
                <span className="w-5 text-center" aria-hidden="true">
                  💡
                </span>
                <span>Dobre światło, kartka w kadrze, bez pomiętej.</span>
              </li>
            </ul>
          </section>

          {/* Primary CTA — opens the native file picker (camera on mobile) */}
          <div className="space-y-2">
            <Button
              variant="primary"
              size="lg"
              fullWidth
              leadingIcon={<CameraIcon width={18} height={18} />}
              onClick={onOpenPicker}
            >
              Zrób zdjęcie rozwiązania
            </Button>
            <Button
              variant="secondary"
              size="lg"
              fullWidth
              onClick={onOpenPicker}
            >
              Załącz z galerii
            </Button>
          </div>

          {/* Optional student notes — restored from [B-004] (dead code).
              Default-closed <details> so students who only want to snap
              a photo aren't pressured to type; the `studentText` state
              + formData wiring are unchanged (Invariant A). */}
          <details className="group rounded-sm border border-border bg-surface">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between px-4 py-2.5 text-sm text-ink-muted hover:text-ink">
              <span>Dodaj notatkę dla AI (opcjonalnie)</span>
              <span
                aria-hidden="true"
                className="text-xs text-ink-subtle transition-transform group-open:rotate-90"
              >
                ▶
              </span>
            </summary>
            <div className="border-t border-border px-4 py-3">
              <label
                className="mb-1.5 block text-xs text-ink-subtle"
                htmlFor="student-text"
              >
                Opisz swój tok rozumowania, jeśli chcesz pomóc AI zrozumieć
                co zapisałeś na kartce.
              </label>
              <textarea
                id="student-text"
                className="w-full min-h-[88px] rounded-sm border border-border bg-ground px-3 py-2 text-sm leading-relaxed text-ink placeholder:text-ink-subtle focus:outline focus:outline-2 focus:outline-offset-[-2px] focus:outline-accent"
                maxLength={2000}
                onChange={(e) => onStudentTextChange(e.target.value)}
                placeholder="Tok rozumowania, wynik, uwagi…"
                value={studentText}
              />
              <div className="mt-1 text-right text-[11px] tabular-nums text-ink-subtle">
                {studentText.length} / 2000
              </div>
            </div>
          </details>

          {error ? (
            <div className="rounded-sm border border-bad/30 bg-bad-soft px-4 py-3 text-sm text-bad">
              {error}
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

function SolveCapturing({
  photoPreviewUrl,
  fileName,
}: {
  photoPreviewUrl: string | null;
  fileName: string | null;
}) {
  return (
    <section className="bg-surface border border-border rounded-md p-6 text-center">
      <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-accent-soft">
        <CameraIcon width={28} height={28} className="text-accent-ink" />
      </div>
      <h2 className="mt-4 font-serif text-xl leading-tight text-ink">
        Przygotowuję zdjęcie…
      </h2>
      <p className="mt-1.5 text-sm text-ink-muted">
        Sprawdzam plik i kadruję kartkę.
      </p>
      {photoPreviewUrl ? (
        <div className="mx-auto mt-4 max-w-[240px] overflow-hidden rounded-sm border border-border bg-chip">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            alt={fileName ?? "Podgląd zdjęcia"}
            className="h-32 w-full object-cover"
            src={photoPreviewUrl}
          />
        </div>
      ) : null}
    </section>
  );
}

const GRADING_STAGES = [
  { label: "Analizuję zdjęcie", sub: "prostuję i kadruję kartkę" },
  { label: "Odczytuję pismo", sub: "OCR matematyczny" },
  { label: "Wczytuję rubrykę CKE", sub: "zasady oceniania" },
  { label: "Sprawdzam kryterium po kryterium", sub: "częściowe punkty" },
  { label: "Gotowe", sub: "przygotowuję raport" },
] as const;

function SolveGrading({
  task,
  photoPreviewUrl,
}: {
  task: Task;
  photoPreviewUrl: string | null;
}) {
  const [stage, setStage] = useState(0);

  useEffect(() => {
    // Cycle through stages every 1400ms. The final stage just sits until the
    // parent transitions to `result`.
    if (stage >= GRADING_STAGES.length - 1) return;
    const t = setTimeout(() => setStage((s) => s + 1), 1400);
    return () => clearTimeout(t);
  }, [stage]);

  const currentStage = GRADING_STAGES[stage] ?? GRADING_STAGES[GRADING_STAGES.length - 1];

  return (
    <section className="bg-surface border border-border rounded-md p-5">
      <div className="mb-4">
        <div className="text-[11px] uppercase tracking-[0.08em] text-ink-subtle">
          Ocenianie · zad. {task.number} · {task.source_year} {task.source_level}
        </div>
        <h2 className="mt-1 font-serif text-xl leading-tight text-ink">
          {currentStage?.label}
          <span className="dots" aria-hidden="true">
            ...
          </span>
        </h2>
        <div className="mt-0.5 text-xs text-ink-subtle">{currentStage?.sub}</div>
      </div>

      {/* Subtle photo preview reassures the student their image is being worked on. */}
      {photoPreviewUrl ? (
        <div className="mb-5 overflow-hidden rounded-sm border border-border bg-chip">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            alt="Podgląd ocenianego zdjęcia"
            className="max-h-48 w-full object-contain"
            src={photoPreviewUrl}
          />
        </div>
      ) : null}

      {/* Stage checklist */}
      <ul className="space-y-1">
        {GRADING_STAGES.map((s, i) => {
          const done = i < stage;
          const active = i === stage;
          return (
            <li
              key={s.label}
              className="flex items-center gap-3 py-1.5"
              style={{
                opacity: i > stage ? 0.35 : 1,
                transition: "opacity .3s",
              }}
            >
              <span
                aria-hidden="true"
                className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full"
                style={{
                  background: done
                    ? "var(--color-ok)"
                    : active
                      ? "var(--color-ink)"
                      : "var(--color-border)",
                  color: "#fff",
                  transition: "background .3s",
                }}
              >
                {done ? (
                  <CheckIcon width={10} height={10} />
                ) : active ? (
                  <span
                    className="h-1 w-1 rounded-full bg-white"
                    style={{ animation: "pulse 1s ease-in-out infinite" }}
                  />
                ) : null}
              </span>
              <span
                className="text-xs text-ink-muted"
                style={{ fontWeight: active ? 500 : 400 }}
              >
                {s.label}
              </span>
            </li>
          );
        })}
      </ul>

      {/* Progress bar */}
      <div className="mt-4">
        <div className="h-[3px] w-full overflow-hidden rounded-pill bg-border">
          <div
            className="h-full bg-ink transition-[width] duration-[800ms] ease-out"
            style={{
              width: `${((stage + 1) / GRADING_STAGES.length) * 100}%`,
            }}
          />
        </div>
        <div className="mt-1.5 flex justify-between text-[10px] tabular-nums text-ink-subtle">
          <span>
            {stage + 1} / {GRADING_STAGES.length}
          </span>
          <span>
            ~{Math.max(0, (GRADING_STAGES.length - stage - 1) * 1.4).toFixed(0)} s
          </span>
        </div>
      </div>

      <style>{`
        @keyframes pulse { 0%,100% { opacity: 0.4 } 50% { opacity: 1 } }
        .dots::after {
          content: '';
          animation: dots 1.2s steps(4) infinite;
          display: inline-block;
          width: 1ch;
        }
        @keyframes dots { 0% { content: '' } 25% { content: '.' } 50% { content: '..' } 75% { content: '...' } }
      `}</style>
    </section>
  );
}

function SolveResultView({
  task,
  result,
  nextTaskId,
  isInstantGrade,
  onRetry,
}: {
  task: Task;
  result: NormalizedGradeResult;
  nextTaskId: string | undefined;
  isInstantGrade: boolean;
  onRetry: () => void;
}) {
  const tone = deriveResultTone(result);
  const pct = scorePercent(result);

  // MISMATCH-004: hero bg keyed to score percent. Used only for hero; storage
  // and displayed % are unchanged (Invariant I).
  const heroBg: Record<ResultTone, string> = {
    ok: "bg-ok-soft",
    warn: "bg-warn-soft",
    bad: "bg-bad-soft",
    neutral: "bg-chip",
  };

  const headline: Record<ResultTone, string> = {
    ok: "Świetnie!",
    warn: "Dobry kierunek.",
    bad: "Spróbujmy jeszcze raz.",
    neutral: "Wynik gotowy.",
  };

  const pctColor: Record<ResultTone, string> = {
    ok: "text-ok",
    warn: "text-warn",
    bad: "text-bad",
    neutral: "text-ink-muted",
  };

  return (
    <div className="overflow-hidden bg-surface border border-border rounded-md">
      {/* Color-coded hero */}
      <div className={`px-5 pt-5 pb-6 ${heroBg[tone]}`}>
        <div className="text-xs text-ink-muted">
          Zadanie {task.number} · {task.source_year} {task.source_level}
        </div>
        <h2 className="mt-1 font-serif text-[22px] leading-tight tracking-[-0.01em] text-ink text-pretty sm:text-[26px]">
          {headline[tone]}
        </h2>

        {typeof result.pointsAwarded === "number" &&
        typeof result.maxPoints === "number" ? (
          <div className="mt-3 flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1">
            <span className="font-serif tabular-nums text-4xl leading-none text-ink sm:text-5xl">
              {result.pointsAwarded}
            </span>
            <span className="font-serif tabular-nums text-lg text-ink-subtle sm:text-xl">
              / {result.maxPoints} pkt
            </span>
            {pct !== null ? (
              <span
                className={`ml-auto text-sm font-medium tabular-nums ${pctColor[tone]}`}
              >
                {pct}%
              </span>
            ) : null}
          </div>
        ) : null}

        {result.needHumanReview ? (
          <div className="mt-3">
            <Chip variant="warn" size="sm">
              do weryfikacji
            </Chip>
          </div>
        ) : null}
      </div>

      {/* Body */}
      <div className="space-y-4 px-5 py-4">
        {result.keyMistake ? (
          <div className="rounded-sm border border-bad/30 bg-bad-soft px-3 py-3">
            <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-bad">
              Kluczowy błąd
            </div>
            <p className="mt-1 text-sm leading-relaxed text-ink">
              {result.keyMistake}
            </p>
          </div>
        ) : null}

        {result.summary ? (
          <div>
            <div className="text-[11px] uppercase tracking-[0.08em] text-ink-subtle">
              Podsumowanie
            </div>
            <p className="mt-1.5 text-sm leading-relaxed text-ink">
              {result.summary}
            </p>
          </div>
        ) : null}

        {result.scoreRationale ? (
          <div>
            <div className="text-[11px] uppercase tracking-[0.08em] text-ink-subtle">
              Uzasadnienie
            </div>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
              {result.scoreRationale}
            </p>
          </div>
        ) : null}

        {result.criteria.length > 0 ? (
          <div>
            <div className="text-[11px] uppercase tracking-[0.08em] text-ink-subtle">
              Oceniane kryteria — zgodnie z rubryką CKE
            </div>
            <div className="mt-2 space-y-1.5">
              {result.criteria.map((criterion, index) => (
                <CriterionRow
                  key={`${criterion.criterion ?? "c"}-${index}`}
                  criterion={criterion}
                  index={index}
                />
              ))}
            </div>
          </div>
        ) : null}

        {result.mistakesFound.length > 0 ? (
          <div>
            <div className="text-[11px] uppercase tracking-[0.08em] text-bad">
              Błędy
            </div>
            <ul className="mt-1.5 space-y-1 text-sm text-ink-muted">
              {result.mistakesFound.map((item) => (
                <li key={item}>• {item}</li>
              ))}
            </ul>
          </div>
        ) : null}

        {result.strengths.length > 0 ? (
          <div>
            <div className="text-[11px] uppercase tracking-[0.08em] text-ok">
              Co było dobre
            </div>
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

        {/* Actions — all CTAs min-h-11 for 44px tap targets. Retry label
            switches between "Spróbuj jeszcze raz" (ABCD instant-grade,
            no photo to re-upload) and the handoff "Prześlij inne
            zdjęcie tego samego zadania" for photo-based grading. */}
        <div className="flex flex-col gap-2 pt-2">
          {nextTaskId ? (
            <Link
              href={`/solve/${nextTaskId}`}
              className="inline-flex w-full min-h-11 items-center justify-center gap-2 rounded-sm bg-accent px-5 py-3.5 text-sm font-medium text-white hover:brightness-105"
              style={{ transition: "filter var(--motion-fast) ease-out" }}
            >
              Zobacz następne zadanie
              <ArrowRightIcon width={16} height={16} />
            </Link>
          ) : null}
          <button
            className="inline-flex w-full min-h-11 items-center justify-center rounded-sm border border-border bg-surface py-3 text-sm text-ink-muted hover:bg-chip"
            style={{ transition: "background-color var(--motion-fast) ease-out" }}
            onClick={onRetry}
            type="button"
          >
            {isInstantGrade
              ? "Spróbuj jeszcze raz"
              : "Rozwiąż jeszcze raz — nowe zdjęcie"}
          </button>
          <Link
            href={`/task/${task.id}`}
            className="inline-flex w-full min-h-11 items-center justify-center rounded-sm py-2 text-sm text-ink-subtle hover:text-ink-muted"
            style={{ transition: "color var(--motion-fast) ease-out" }}
          >
            Wróć do zadania
          </Link>
        </div>
      </div>
    </div>
  );
}

function CriterionRow({
  criterion,
  index,
}: {
  criterion: GradeCriterion;
  index: number;
}) {
  const hasPoints = typeof criterion.points === "number";
  const passed = hasPoints && (criterion.points ?? 0) > 0;
  const icon: ReactNode = passed ? (
    <CheckIcon width={12} height={12} />
  ) : hasPoints ? (
    <CloseIcon width={12} height={12} />
  ) : null;

  return (
    <div
      className="flex items-start gap-3 rounded-sm bg-chip px-3 py-2.5"
      style={{
        animation: `slideIn .3s ease-out ${index * 0.12}s both`,
      }}
    >
      {hasPoints ? (
        <span
          aria-hidden="true"
          className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-white"
          style={{
            background: passed ? "var(--color-ok)" : "var(--color-bad)",
          }}
        >
          {icon}
        </span>
      ) : null}
      <div className="min-w-0 flex-1">
        <div className="text-sm text-ink">
          {criterion.criterion ?? "Kryterium"}
        </div>
        {criterion.explanation ? (
          <p className="mt-0.5 text-xs leading-relaxed text-ink-subtle">
            {criterion.explanation}
          </p>
        ) : null}
      </div>
      {hasPoints ? (
        <span
          className={`shrink-0 text-sm font-semibold tabular-nums ${
            passed ? "text-ok" : "text-bad"
          }`}
        >
          {criterion.points} pkt
        </span>
      ) : null}
      <style>{`
        @keyframes slideIn {
          from { opacity: 0; transform: translateY(4px) }
          to { opacity: 1; transform: translateY(0) }
        }
      `}</style>
    </div>
  );
}
