"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { hrefToZadaniaList } from "@/lib/zadania-href";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
  type MutableRefObject,
  type ReactNode,
} from "react";
import Confetti from "react-confetti";
import type { Task, TaskListItem } from "@/lib/types";
import {
  stripTaskPrefix,
  difficultyLabel,
  formatTaskIdentity,
  levelLabel,
} from "@/lib/task-presentation";
import {
  loadAttemptsForTask,
  loadAttempts,
  subscribeToAttempts,
  getServerSnapshot,
  saveAttempt,
  type StoredAttempt,
  type SelfGradeResult,
} from "@/lib/attempts";
import { SelfGradeForm } from "@/components/solve/self-grade-form";
import { markAttemptGradeResultSeen } from "@/lib/attempt-grade-seen";
import {
  setGradingTaskInFlight,
  prepareBackgroundGradeToast,
  clearExpectBackgroundGradeForTask,
} from "@/lib/grading-in-flight";
import { selectNextTask, type SelectableTask } from "@/lib/task-selection";
import { computeEloRatings, buildTaskLookup } from "@/lib/ratings";
import { validateSubmissionFile } from "@/lib/file-validation";
import { MathText } from "@/components/math-text";
import Button from "@/components/ui/button";
import Chip from "@/components/ui/chip";
import {
  ArrowRightIcon,
  BackIcon,
  CameraIcon,
  CheckIcon,
  CloseIcon,
  SparkIcon,
} from "@/components/ui/icons";
// GradeFeedback (thumbs-up/down + reason picker, localStorage-only) was
// unmounted 2026-04-23 after shipping GradingDisputeButton — see
// docs/tasks/active/2026-04-23-grading-dispute-button.md. File kept on
// disk (src/components/solve/grade-feedback.tsx + lib/grading-feedback.ts)
// pending 2-week signal review before deletion.
import { GradingDisputeButton } from "@/components/solve/grading-dispute-button";
import { BetterModelSupportCard } from "@/components/solve/better-model-support-card";
import { SpeedUpgradeCard } from "@/components/solve/speed-upgrade-card";
import { RegistrationPromptModal } from "@/components/auth/registration-prompt-modal";
import { prepareUploadImage } from "@/lib/image-processing";
import { buildLoginUrl } from "@/lib/auth/auth-urls";
import { getSolveArkuszImagePublicUrl } from "@/lib/arkusz-task-image";
import {
  getInstantThreeDigitAcceptedAnswers,
  instantThreeDigitSummary,
} from "@/lib/instant-three-digit-answer";
import { buildExemplaryStoredAttempt } from "@/lib/exemplary-grade-attempt";
import {
  isRecord,
  asString,
  normalizeGradeResult,
  type NormalizedGradeResult,
  type GradeCriterion,
} from "@/lib/grade-result-normalize";
import { TaskDetailsModal } from "@/components/solve/task-details-modal";

// ═════════════════════════════════════════════════════════════════════════════
// Storage / helpers (unchanged from pre-3D implementation)
// ═════════════════════════════════════════════════════════════════════════════

// Mirror of BLOCKING_REJECTIONS in src/lib/grading.ts — kept inline so the client
// bundle doesn't pull in the server-side Gemini SDK via grading.ts.
const BLOCKING_REJECTIONS = new Set([
  "blank",
  "unreadable",
  "not_a_solution",
  "wrong_task",
]);

function withQuery(pathname: string, query: string): string {
  return query.length > 0 ? `${pathname}?${query}` : pathname;
}

function extractErrorMessage(
  payload: unknown,
  fallbackMessage: string,
): string {
  if (!isRecord(payload)) return fallbackMessage;

  const topLevelMessage = asString(payload.message);
  if (topLevelMessage) return topLevelMessage;

  if (isRecord(payload.error)) {
    const nestedMessage = asString(payload.error.message);
    const nestedDetails = asString(payload.error.details);
    if (nestedMessage && nestedDetails)
      return `${nestedMessage} ${nestedDetails}`;
    return nestedMessage ?? nestedDetails ?? fallbackMessage;
  }

  return fallbackMessage;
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

/**
 * Prawda/Fałsz instant tasks use `answer_key` like "FF" or "PF / FP"
 * (Wersja A / B). All versions must be the same length, only P and F.
 */
function parseInstantTfAnswerVersions(answerKey: string): string[] | null {
  const parts = answerKey.split(" / ").map((s) => s.trim().toUpperCase());
  if (parts.length === 0) return null;
  const n = parts[0]!.length;
  if (n === 0) return null;
  for (const p of parts) {
    if (p.length !== n) return null;
    for (const ch of p) {
      if (ch !== "P" && ch !== "F") return null;
    }
  }
  return parts;
}

function formatTfKeyForSummary(s: string): string {
  return [...s].join(" – ");
}

// ═════════════════════════════════════════════════════════════════════════════
// Phase state machine
//
// intro    — initial view. For instant-grade ABCD / 3-digit PR kratki, shows
//            picker inline.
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

type Phase = "intro" | "capture" | "grading" | "self-grade" | "result";

// A-030 — structured grading-error state. Distinct from the existing string
// `error` (used for pre-upload validation messages from validateSubmissionFile)
// so we can render a friendly Polish error card with headline + body + retry
// buttons on grading failures (502/503/timeout/413/network/other) without
// regressing validation UX.
//
// Lane 1 (2026-04-25): added quota_exceeded_anon, quota_exceeded_free,
// rate_limit_premium_minute, rate_limit_premium_day so the UI can render
// the right CTA per tier instead of mapping all 402/429 to "network" and
// dropping the server's Polish message + login_url + retry_after_seconds.
// See route.ts STAGE 1 for the payload shapes.
type GradingErrorKind =
  | "unavailable"
  | "too_large"
  | "network"
  | "quota_exceeded_anon"
  | "quota_exceeded_free"
  | "rate_limit_premium_minute"
  | "rate_limit_premium_day";
interface GradingError {
  kind: GradingErrorKind;
  status?: number;
  /** Raw server/transport message, retained for the "Zgłoś błąd" mail body. */
  detail?: string;
  /** Anon path — algoacademy.pl SSO login URL with redirectTo back here. */
  loginUrl?: string;
  /** Premium per-minute path — countdown seconds until the user can retry. */
  retryAfterSeconds?: number | null;
  /** Polish message from `error.message` — preferred over GRADING_ERROR_COPY. */
  serverMessage?: string;
}

function readErrorPayload(payload: unknown): {
  type?: string;
  message?: string;
  loginUrl?: string;
  retryAfterSeconds?: number | null;
} {
  if (!isRecord(payload) || !isRecord(payload.error)) return {};
  const err = payload.error;
  const type = asString(err.type);
  const message = asString(err.message);
  const loginUrl = asString(err.login_url);
  // retry_after_seconds may be explicit `null` (premium-day) — preserve the
  // distinction from "not present" so the countdown branch can decide.
  const retryRaw = err.retry_after_seconds;
  const retryAfterSeconds =
    typeof retryRaw === "number" && Number.isFinite(retryRaw)
      ? retryRaw
      : retryRaw === null
        ? null
        : undefined;
  return { type, message, loginUrl, retryAfterSeconds };
}

function classifyGradingError(
  status: number | null,
  rawMessage: string | undefined,
  payload: unknown,
): GradingError {
  const parsed = readErrorPayload(payload);

  if (status === 402 && parsed.type === "anon_quota_exceeded") {
    return {
      kind: "quota_exceeded_anon",
      status,
      detail: rawMessage,
      loginUrl: parsed.loginUrl,
      serverMessage: parsed.message,
    };
  }
  if (status === 402 && parsed.type === "free_tier_quota_exceeded") {
    return {
      kind: "quota_exceeded_free",
      status,
      detail: rawMessage,
      serverMessage: parsed.message,
    };
  }
  if (status === 429 && parsed.type === "premium_rate_limit_minute") {
    return {
      kind: "rate_limit_premium_minute",
      status,
      detail: rawMessage,
      retryAfterSeconds:
        typeof parsed.retryAfterSeconds === "number"
          ? parsed.retryAfterSeconds
          : 60,
      serverMessage: parsed.message,
    };
  }
  if (status === 429 && parsed.type === "premium_rate_limit_day") {
    return {
      kind: "rate_limit_premium_day",
      status,
      detail: rawMessage,
      serverMessage: parsed.message,
    };
  }

  if (status === 502 || status === 503 || status === 504) {
    return { kind: "unavailable", status, detail: rawMessage };
  }
  if (status === 413) {
    return { kind: "too_large", status, detail: rawMessage };
  }
  if (status !== null && status >= 500) {
    return { kind: "unavailable", status, detail: rawMessage };
  }
  // null status = network/fetch threw = offline / timeout / CORS.
  // Other 4xx (413 already handled) we surface as network — copy nudges the
  // user to check connection, which also covers timeouts that come back as
  // AbortError with no status.
  return { kind: "network", status: status ?? undefined, detail: rawMessage };
}

const GRADING_ERROR_COPY: Record<
  GradingErrorKind,
  { headline: string; body: string }
> = {
  unavailable: {
    headline: "Ocenianie się nie powiodło",
    body: "Serwis AI jest chwilowo niedostępny. Spróbuj ponownie za chwilę.",
  },
  too_large: {
    headline: "Zdjęcie jest za duże",
    body: "Spróbuj zrobić mniejsze zdjęcie lub wybrać inne z galerii.",
  },
  network: {
    headline: "Ocenianie się nie powiodło",
    body: "Coś poszło nie tak. Sprawdź połączenie internetowe i spróbuj ponownie.",
  },
  quota_exceeded_anon: {
    headline: "Darmowa ocena wykorzystana",
    body: "Zaloguj się przez algoacademy.pl, żeby dostać 20 darmowych ocen.",
  },
  quota_exceeded_free: {
    headline: "Limit 20 ocen wykorzystany",
    body: "Premium daje nieograniczone oceny i lepszy model. Dalej możesz rozwiązywać i self-grade'ować.",
  },
  rate_limit_premium_minute: {
    headline: "Spróbuj za chwilę",
    body: "Limit 5 ocen na minutę wyczerpany. Spróbuj ponownie za moment.",
  },
  rate_limit_premium_day: {
    headline: "Limit dzienny wyczerpany",
    body: "Limit 50 ocen dziennie wyczerpany. Reset o północy (czas polski).",
  },
};

/**
 * Trening (endless) variant of SolveTaskShell.
 *
 * Identical UX to /solve/[id] except:
 *  - Internal navigation (Następne zadanie, Podobny temat, sequential nav,
 *    history attempt deep links) targets `/trening/${id}` instead of
 *    `/solve/${id}` — once the user is in the endless flow they stay there
 *    until they click "Lista zadań" back to /zadania.
 *  - A "Pomiń" link in the top nav row pushes the current task into a
 *    sessionStorage skip set and redirects to the next algorithm-picked task
 *    excluding skipped + already-attempted candidates.
 *
 * The `/trening/` URL itself does NOT exist as a page beyond the redirect at
 * src/app/trening/page.tsx — every task render lands on /trening/[id].
 */
const TRENING_SKIP_STORAGE_KEY = "matura:trening-skip";

function loadTreningSkipSet(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.sessionStorage.getItem(TRENING_SKIP_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return new Set(parsed.filter((x): x is string => typeof x === "string"));
    }
  } catch {
    // Ignore corrupt sessionStorage — start fresh.
  }
  return new Set();
}

function saveTreningSkipSet(set: Set<string>): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(
      TRENING_SKIP_STORAGE_KEY,
      JSON.stringify(Array.from(set)),
    );
  } catch {
    // Ignore quota errors — skip set is best-effort UX, not load-bearing.
  }
}

export function SolveTaskShellTrening({
  task,
  allTasks,
  freeTierAiQuotaExhausted = false,
  isAuthed = true,
}: {
  task: Task;
  allTasks: TaskListItem[];
  /**
   * Logged-in free tier (20 lifetime) already at cap — skip capture/grading UI and
   * show the quota error immediately on upload (server-derived from `checkFreeQuota`).
   */
  freeTierAiQuotaExhausted?: boolean;
  /**
   * Whether the visitor is logged in. When `false`, every submission entry
   * point (photo upload, ABCD/PF/3-digit click) opens RegistrationPromptModal
   * instead of acting. Per [HUMAN] 2026-04-27: anon = zero grades.
   * Default `true` to preserve existing call sites unchanged.
   */
  isAuthed?: boolean;
}) {
  // --- Instant-grade eligibility (Invariant D) ----------------------------
  // ABCD 1-pkt, or P/F 1-pkt (CKE: all statements must match for the point).
  const maybeTfVersions = useMemo((): string[] | null => {
    if (task.task_type !== "closed_tf" || task.max_points !== 1) return null;
    return parseInstantTfAnswerVersions(task.answer_key);
  }, [task.task_type, task.max_points, task.answer_key]);
  const isInstantAbc =
    task.task_type === "closed_abcd" && task.max_points === 1;
  const isInstantTf = maybeTfVersions !== null;
  const threeDigitAccepted = useMemo(
    () => getInstantThreeDigitAcceptedAnswers(task),
    [task],
  );
  const isInstantThreeDigit = threeDigitAccepted !== null;
  const isInstantGrade = isInstantAbc || isInstantTf || isInstantThreeDigit;
  // PP exams: multiple versions share an answer_key string like "A / B / C" or "PF / FP"
  const answerVersions = useMemo(() => {
    if (maybeTfVersions) return maybeTfVersions;
    return task.answer_key.split(" / ").map((s) => s.trim().toUpperCase());
  }, [task.answer_key, maybeTfVersions]);
  const isMultiVersion = answerVersions.length > 1;

  // --- Core state ----------------------------------------------------------
  const [phase, setPhase] = useState<Phase>("intro");
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // A-030: grading-pipeline error (distinct from validation `error`). When set,
  // SolveIntro renders a branded error card above the CTAs; `lastSubmittedFile`
  // keeps the original File around so "Spróbuj ponownie z tym samym zdjęciem"
  // can resubmit without asking the user to re-pick.
  const [gradingError, setGradingError] = useState<GradingError | null>(null);
  const [lastSubmittedFile, setLastSubmittedFile] = useState<File | null>(null);
  const [result, setResult] = useState<NormalizedGradeResult | null>(null);
  const [attempts, setAttempts] = useState<StoredAttempt[]>([]);
  const [studentText, setStudentText] = useState("");
  const [showConfetti, setShowConfetti] = useState(false);
  // Anon submission gate — opens whenever an unauthed visitor tries to grade
  // (photo upload, ABCD/PF/3-digit click). Per [HUMAN] 2026-04-27.
  const [showRegPrompt, setShowRegPrompt] = useState(false);
  const requireAuthOrPrompt = useCallback((): boolean => {
    if (isAuthed) return true;
    setShowRegPrompt(true);
    return false;
  }, [isAuthed]);
  const [selectedAnswer, setSelectedAnswer] = useState<AnswerLetter | null>(
    null,
  );
  const [selectedVersion, setSelectedVersion] = useState(0);
  /** P/F per row; length matches answer key. Instant TF only. */
  const [tfChoices, setTfChoices] = useState<("P" | "F" | null)[]>([]);
  const [threeDigits, setThreeDigits] = useState<[string, string, string]>([
    "",
    "",
    "",
  ]);
  const threeDigitRefs = useRef<(HTMLInputElement | null)[]>([
    null,
    null,
    null,
  ]);
  const threeDigitLockRef = useRef(false);
  const resultRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  /** After "Rozwiąż jeszcze raz", block re-opening the cached result from intro. */
  const blockAutoResultPhaseRef = useRef(false);

  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const attemptIdFromUrl = searchParams.get("attempt");
  const backToProgressList = searchParams.get("from") === "progress";
  const buildSolveHref = useCallback(
    (taskId: string) => {
      const next = new URLSearchParams(searchParams.toString());
      if (taskId !== task.id) {
        next.delete("attempt");
      }
      return withQuery(`/trening/${taskId}`, next.toString());
    },
    [searchParams, task.id],
  );

  /** Deep-link to a saved submission on this task (mirrors /progress list). */
  const buildAttemptHref = useCallback(
    (attemptId: string) => {
      const next = new URLSearchParams(searchParams.toString());
      next.set("attempt", attemptId);
      return withQuery(pathname, next.toString());
    },
    [searchParams, pathname],
  );

  /**
   * "Pomiń to zadanie" — endless-mode escape hatch. Adds the current task to a
   * sessionStorage skip set, asks the Elo selector for the next task excluding
   * skipped + already-attempted candidates, and pushes /trening/${nextId}.
   * Fallback: if the algorithm returns nothing, push back to /trening (the
   * redirect page will retry; worst case it lands on a retry candidate).
   */
  const handleSkipCurrentTask = useCallback(() => {
    const set = loadTreningSkipSet();
    set.add(task.id);
    saveTreningSkipSet(set);

    const attempts = loadAttempts();
    const taskLookup = buildTaskLookup(allTasks);
    const eloRatings = computeEloRatings(attempts, taskLookup);
    const selectableTasks: SelectableTask[] = allTasks
      .filter((t) => t.id !== task.id && !set.has(t.id))
      .map((t) => ({
        id: t.id,
        sub_tag: t.sub_tag,
        difficulty_rating: t.difficulty_rating,
      }));
    const selection = selectNextTask(selectableTasks, eloRatings, attempts);
    if (selection !== null) {
      router.push(`/trening/${selection.taskId}`);
      return;
    }
    router.push("/trening");
  }, [allTasks, router, task.id]);

  const subTagParam = searchParams.get("sub_tag");

  /** Neighbors in corpus order; scoped to sub_tag when that param is present (wg tematu navigation). */
  const { sequentialPrev, sequentialNext } = useMemo(() => {
    const taskList = subTagParam
      ? [...allTasks.filter((t) => t.sub_tag === subTagParam)].sort((a, b) => {
          if (a.source_year !== b.source_year) return b.source_year - a.source_year;
          if (a.source_level !== b.source_level) return a.source_level === "PP" ? -1 : 1;
          return Number.parseFloat(a.number) - Number.parseFloat(b.number);
        })
      : allTasks;
    const idx = taskList.findIndex((t) => t.id === task.id);
    if (idx < 0) {
      return {
        sequentialPrev: null as TaskListItem | null,
        sequentialNext: null as TaskListItem | null,
      };
    }
    return {
      sequentialPrev: idx > 0 ? (taskList[idx - 1] ?? null) : null,
      sequentialNext:
        idx < taskList.length - 1 ? (taskList[idx + 1] ?? null) : null,
    };
  }, [allTasks, task.id, subTagParam]);

  // All attempts across all tasks — Elo-based next-task selection
  const allAttempts = useSyncExternalStore(
    subscribeToAttempts,
    loadAttempts,
    getServerSnapshot,
  );

  useEffect(() => {
    if (phase === "grading") {
      setGradingTaskInFlight(task.id);
      return () => setGradingTaskInFlight(null);
    }
    setGradingTaskInFlight(null);
  }, [phase, task.id]);

  useEffect(() => {
    setAttempts(loadAttemptsForTask(task.id));
  }, [task.id]);

  /**
   * Dev only: visiting `/solve/<open-task>?exemplary=1` inserts a fixed localStorage
   * attempt with the same math-heavy mock as `DEV_MOCK_GRADING`, then opens the result
   * view (no API call, no photo). Stripped from the URL after apply.
   */
  useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    if (isInstantGrade) return;
    const ex = searchParams.get("exemplary");
    if (ex !== "1" && ex !== "true") return;

    const attempt = buildExemplaryStoredAttempt(task);
    const next = saveAttempt(attempt);
    setAttempts(next.filter((item) => item.taskId === task.id));
    setResult(null);
    setPhase("result");

    const nextSp = new URLSearchParams(searchParams.toString());
    if (nextSp.has("exemplary")) {
      nextSp.delete("exemplary");
      router.replace(withQuery(pathname, nextSp.toString()));
    }
  }, [task, isInstantGrade, searchParams, pathname, router]);

  useEffect(() => {
    blockAutoResultPhaseRef.current = false;
  }, [task.id]);

  useEffect(() => {
    setSelectedVersion(0);
  }, [task.id]);

  useEffect(() => {
    setThreeDigits(["", "", ""]);
    threeDigitLockRef.current = false;
  }, [task.id]);

  useEffect(() => {
    if (!isInstantTf) {
      setTfChoices([]);
      return;
    }
    // Index by version only — not `answerVersions` (new [] ref each render
    // would reset tfChoices and swallow P/F clicks).
    const key = (maybeTfVersions?.[selectedVersion] ?? "").toUpperCase();
    setTfChoices(Array(key.length).fill(null));
  }, [isInstantTf, task.id, selectedVersion, maybeTfVersions]);

  useEffect(() => {
    if (!photo) {
      setPhotoPreviewUrl(null);
      return;
    }
    const nextUrl = URL.createObjectURL(photo);
    setPhotoPreviewUrl(nextUrl);
    return () => URL.revokeObjectURL(nextUrl);
  }, [photo]);

  useEffect(() => {
    if (result === null) return;
    const from = searchParams.get("from");
    if (from !== "progress" && from !== "browser") return;
    const next = new URLSearchParams(searchParams.toString());
    if (!next.has("from")) return;
    next.delete("from");
    router.replace(withQuery(pathname, next.toString()));
  }, [result, searchParams, pathname, router]);

  // Which stored row drives fallback + dispute: ?attempt=id (e.g. from /progress
  // list) or else newest; a fresh in-session `result` always ties to attempts[0].
  const primaryStoredAttempt = useMemo((): StoredAttempt | null => {
    if (attempts.length === 0) {
      return null;
    }
    if (result !== null) {
      return attempts[0] ?? null;
    }
    if (attemptIdFromUrl) {
      const fromUrl = attempts.find((a) => a.id === attemptIdFromUrl);
      if (fromUrl) {
        return fromUrl;
      }
    }
    return attempts[0] ?? null;
  }, [attempts, result, attemptIdFromUrl]);

  const tfPartial =
    isInstantTf &&
    tfChoices.length > 0 &&
    tfChoices.some((c) => c !== null) &&
    tfChoices.some((c) => c === null);
  const tfAllNull =
    isInstantTf && tfChoices.length > 0 && tfChoices.every((c) => c === null);
  const suppressAttemptFallback =
    (isInstantAbc &&
      result === null &&
      selectedAnswer === null &&
      !isMultiVersion) ||
    (isInstantTf &&
      result === null &&
      ((tfAllNull && !isMultiVersion) || tfPartial)) ||
    (isInstantThreeDigit &&
      result === null &&
      threeDigits.every((d) => d === ""));
  const fallbackResult =
    !suppressAttemptFallback && primaryStoredAttempt
      ? normalizeGradeResult(primaryStoredAttempt.result)
      : null;
  const currentResult = result ?? fallbackResult;
  /** ID of the attempt whose result is currently on screen — used by
   *  GradeFeedback to scope thumbs-up/down signals per attempt. */
  const currentAttemptId = primaryStoredAttempt?.id ?? null;

  // /progress "Sprawdź ocenę" — mark this attempt as viewed once the result is on screen.
  useEffect(() => {
    if (phase !== "result" || !currentAttemptId) {
      return;
    }
    if (currentResult == null) {
      return;
    }
    markAttemptGradeResultSeen(currentAttemptId);
  }, [phase, currentAttemptId, currentResult]);

  // Cached grade on this task: go straight to the assessment view ONLY when
  // student already maxed it (otherwise let them try again from intro — no
  // spoiler-by-default). `?attempt=<id>` URL param overrides (explicit nav
  // from /progress to view a specific attempt). `blockAutoResultPhaseRef`
  // also overrides ("Rozwiąż jeszcze raz" → stay intro).
  useEffect(() => {
    if (blockAutoResultPhaseRef.current) {
      return;
    }
    if (
      phase === "intro" &&
      currentResult &&
      result === null &&
      !suppressAttemptFallback
    ) {
      const maxPts = currentResult.maxPoints ?? 0;
      const ptsAwarded = currentResult.pointsAwarded ?? 0;
      const hasMaxScore = maxPts > 0 && ptsAwarded === maxPts;
      const explicitAttemptNav = attemptIdFromUrl !== null;
      if (hasMaxScore || explicitAttemptNav) {
        setPhase("result");
      }
    }
  }, [phase, currentResult, result, suppressAttemptFallback, attemptIdFromUrl]);

  // Auto-scroll to result when we enter the result phase.
  useEffect(() => {
    if (phase === "result" && resultRef.current) {
      const id = setTimeout(() => {
        resultRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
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

  // A-017: resolve the full TaskListItem for the suggested next task so the
  // "Podobny temat" card on the result page can render task number + title
  // excerpt + sub_tag label + difficulty chip. Null when there's no next
  // task to suggest (all-done edge case) — SolveResultView hides the card.
  const nextTaskItem =
    nextTask !== null
      ? (allTasks.find((t) => t.id === nextTask.taskId) ?? null)
      : null;

  // ── Instant-grade ABCD path (Invariant D) ──────────────────────────────
  const handleAnswerSelect = useCallback(
    (letter: AnswerLetter) => {
      if (selectedAnswer !== null) return;
      setSelectedAnswer(letter);
    },
    [selectedAnswer],
  );

  const submitAbcdInstant = useCallback(() => {
    if (!selectedAnswer) return;
    const effectiveKey =
      answerVersions[selectedVersion] ?? task.answer_key.toUpperCase();
    const correct = selectedAnswer === effectiveKey;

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
        selected_answer: selectedAnswer,
        correct_answer: task.answer_key,
      },
    };

    setResult(normalized);
    setPhase("result");

    if (correct) {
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
      source: "instant",
      result: normalized,
    };

    const nextAttempts = saveAttempt(attempt);
    setAttempts(nextAttempts.filter((item) => item.taskId === task.id));
  }, [
    selectedAnswer,
    selectedVersion,
    answerVersions,
    task.answer_key,
    task.id,
    task.number,
    task.title,
    task.source_year,
    task.source_level,
  ]);

  const submitTfInstant = useCallback(
    (chosen: string, effectiveKey: string) => {
      const correct = chosen === effectiveKey;
      const summary = correct
        ? `Prawidłowa odpowiedź: ${formatTfKeyForSummary(effectiveKey)}.`
        : `Błąd — poprawna kolejność: ${formatTfKeyForSummary(effectiveKey)}. Twoja odpowiedź: ${formatTfKeyForSummary(chosen)}.`;

      const normalized: NormalizedGradeResult = {
        pointsAwarded: correct ? 1 : 0,
        maxPoints: 1,
        needHumanReview: false,
        summary,
        mistakesFound: [],
        strengths: [],
        criteria: [],
        raw: {
          points_awarded: correct ? 1 : 0,
          max_points: 1,
          selected_tf: chosen,
          correct_tf: task.answer_key,
          instant_kind: "closed_tf",
        },
      };

      setResult(normalized);
      setPhase("result");

      if (correct) {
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
        source: "instant",
        result: normalized,
      };

      const nextAttempts = saveAttempt(attempt);
      setAttempts(nextAttempts.filter((item) => item.taskId === task.id));
    },
    [
      task.answer_key,
      task.id,
      task.number,
      task.title,
      task.source_year,
      task.source_level,
    ],
  );

  const handleTfSelect = useCallback(
    (row: number, choice: "P" | "F") => {
      if (!isInstantTf) return;
      const eff = (answerVersions[selectedVersion] ?? "").toUpperCase();
      if (row < 0 || row >= eff.length) return;
      setTfChoices((prev) => {
        const base: ("P" | "F" | null)[] =
          prev.length === eff.length
            ? [...prev]
            : Array.from({ length: eff.length }, () => null);
        base[row] = choice;
        return base;
      });
    },
    [isInstantTf, answerVersions, selectedVersion],
  );

  const submitThreeDigits = useCallback(
    (trip: [string, string, string]) => {
      if (threeDigitLockRef.current) return;
      if (!threeDigitAccepted) return;
      threeDigitLockRef.current = true;
      const joined = trip.join("");
      const correct = threeDigitAccepted.includes(joined);
      const summary = instantThreeDigitSummary(correct, threeDigitAccepted);

      const normalized: NormalizedGradeResult = {
        pointsAwarded: correct ? 2 : 0,
        maxPoints: 2,
        needHumanReview: false,
        summary,
        mistakesFound: [],
        strengths: [],
        criteria: [],
        raw: {
          points_awarded: correct ? 2 : 0,
          max_points: 2,
          selected_three_digit: joined,
          instant_kind: "three_digit",
        },
      };

      setResult(normalized);
      setPhase("result");

      if (correct) {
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
        source: "instant",
        result: normalized,
      };

      const nextAttempts = saveAttempt(attempt);
      setAttempts(nextAttempts.filter((item) => item.taskId === task.id));
    },
    [task, threeDigitAccepted],
  );

  const handleThreeDigitInput = useCallback(
    (index: number, value: string) => {
      const digit = value.replace(/\D/g, "").slice(-1);
      setThreeDigits((prev) => {
        const next: [string, string, string] = [...prev];
        next[index] = digit;
        if (digit && index < 2) {
          queueMicrotask(() => threeDigitRefs.current[index + 1]?.focus());
        }
        return next;
      });
    },
    [],
  );

  const handleThreeDigitKeyDown = useCallback(
    (index: number, e: KeyboardEvent<HTMLInputElement>) => {
      if (e.key !== "Backspace") return;
      if (threeDigits[index]) return;
      if (index <= 0) return;
      e.preventDefault();
      setThreeDigits((prev) => {
        const next: [string, string, string] = [...prev];
        next[index - 1] = "";
        return next;
      });
      queueMicrotask(() => threeDigitRefs.current[index - 1]?.focus());
    },
    [threeDigits],
  );

  const handleThreeDigitPaste = useCallback(
    (text: string) => {
      const digitsOnly = text.replace(/\D/g, "").slice(0, 3);
      if (digitsOnly.length !== 3) return;
      const trip: [string, string, string] = [
        digitsOnly[0] ?? "",
        digitsOnly[1] ?? "",
        digitsOnly[2] ?? "",
      ];
      setThreeDigits(trip);
    },
    [],
  );

  const handleInstantSubmit = useCallback(() => {
    if (isInstantTf) {
      const eff = (answerVersions[selectedVersion] ?? "").toUpperCase();
      const joined = (tfChoices as ("P" | "F")[]).join("");
      submitTfInstant(joined, eff);
    } else if (isInstantThreeDigit) {
      submitThreeDigits(threeDigits);
    } else {
      submitAbcdInstant();
    }
  }, [
    isInstantTf,
    isInstantThreeDigit,
    answerVersions,
    selectedVersion,
    tfChoices,
    submitTfInstant,
    submitThreeDigits,
    threeDigits,
    submitAbcdInstant,
  ]);

  // ── API-grade path (Invariant A + G) ────────────────────────────────────
  // Called when the user selects a file via the hidden <input type="file">.
  // Validation runs inline; if it passes, we briefly show the capture phase
  // (preprocessing placeholder) and then fire the POST /api/grade request.
  const handleFileSelected = useCallback(
    async (file: File) => {
      setError(null);
      setGradingError(null);
      setResult(null);

      // Merge from main (commit 6a66c2c): EXIF rotation + resize to 1600px +
      // JPEG re-encode BEFORE validation. iPhone photos come out rotated 90°
      // in their raw EXIF and are multi-MB; the prepared file is what we
      // upload and persist. Falls back to the original on any browser-API
      // failure (Canvas unavailable, OOM, etc) so the pipeline never dies.
      let uploadFile = file;
      try {
        uploadFile = await prepareUploadImage(file);
      } catch {
        uploadFile = file;
      }

      // Invariant G: validate before any network call (now applied to the
      // prepared file).
      const validationError = validateSubmissionFile(uploadFile);
      if (validationError) {
        setError(validationError);
        setPhoto(null);
        return;
      }

      if (freeTierAiQuotaExhausted) {
        setPhoto(uploadFile);
        setLastSubmittedFile(uploadFile);
        setGradingError({
          kind: "quota_exceeded_free",
          status: 402,
          serverMessage:
            "Limit 20 darmowych ocen wykorzystany. Premium daje nieograniczone.",
        });
        setPhase("intro");
        return;
      }

      setPhoto(uploadFile);
      // Remember the prepared file so A-030 "Spróbuj ponownie z tym samym
      // zdjęciem" can resubmit without re-prompting the picker.
      setLastSubmittedFile(uploadFile);
      setPhase("capture");

      // Give the preview URL effect a paint tick, then start grading.
      await new Promise((r) => setTimeout(r, 180));

      setPhase("grading");

      // `responseStatus` and `responsePayload` are hoisted so the catch block
      // can tell network failures (null) from non-2xx server responses
      // (number + parsed JSON) and map them to the right error-card copy
      // via classifyGradingError. Lane 1 (2026-04-25) widened classify to
      // read `error.type` / `error.login_url` / `error.retry_after_seconds`
      // for the 402/429 quota paths.
      let responseStatus: number | null = null;
      let responsePayload: unknown = null;

      try {
        // Invariant A: request body is identical to the previous implementation.
        // Upload the PREPARED file (EXIF-normalised + resized) so the server
        // sees what we validated, not the raw camera bytes.
        const formData = new FormData();
        formData.set("taskId", task.id);
        formData.set("photo", uploadFile);
        if (studentText.trim()) {
          formData.set("studentText", studentText.trim());
        }

        const response = await fetch("/api/grade", {
          method: "POST",
          body: formData,
        });
        responseStatus = response.status;

        const payload = (await response.json().catch(() => null)) as unknown;
        responsePayload = payload;

        if (!response.ok) {
          const fallbackMessage = `Ocena nie powiodła się (${response.status}).`;
          const message = extractErrorMessage(payload, fallbackMessage);
          throw new Error(message);
        }

        const normalized = normalizeGradeResult(payload);
        setResult(normalized);
        setPhase("result");

        if (
          typeof normalized.pointsAwarded === "number" &&
          typeof normalized.maxPoints === "number" &&
          normalized.maxPoints > 0 &&
          normalized.pointsAwarded / normalized.maxPoints >= 0.8
        ) {
          setShowConfetti(true);
          setTimeout(() => setShowConfetti(false), 5000);
        }

        // Merge from main (commit ecb1506): blocking rejections (blank /
        // unreadable / not_a_solution / wrong_task) are NOT persisted as
        // attempts. Photo-quality zeros would pollute per-tag stats and
        // Elo with things that aren't math-skill signals. The result view
        // still renders so the student sees the scrubbed rejection
        // message from the server and can hit retry.
        const isBlockingRejection =
          typeof normalized.rejectionReason === "string" &&
          BLOCKING_REJECTIONS.has(normalized.rejectionReason);

        if (!isBlockingRejection) {
          // Invariant B: attempt shape unchanged. localStorage key unchanged
          // (owned by src/lib/attempts.ts).
          // Prefer the UUID from the server — /api/grade generates it and
          // inserts into DB with that id. Using it locally keeps LS and DB
          // in sync on a single row (no phantom duplicates after hydrate).
          const serverAttemptId =
            typeof payload === "object" &&
            payload !== null &&
            typeof (payload as { attempt_id?: unknown }).attempt_id === "string"
              ? (payload as { attempt_id: string }).attempt_id
              : null;
          const attempt: StoredAttempt = {
            id:
              serverAttemptId ??
              (typeof crypto !== "undefined" && "randomUUID" in crypto
                ? crypto.randomUUID()
                : `${task.id}-${Date.now()}`),
            taskId: task.id,
            taskNumber: task.number,
            taskTitle: task.title,
            sourceYear: task.source_year,
            sourceLevel: task.source_level,
            fileName: uploadFile.name,
            fileSize: uploadFile.size,
            createdAt: new Date().toISOString(),
            source: "ai",
            result: normalized,
          };

          prepareBackgroundGradeToast(task.id, attempt.id);
          const nextAttempts = saveAttempt(attempt);
          setAttempts(nextAttempts.filter((item) => item.taskId === task.id));
        }
      } catch (submissionError) {
        clearExpectBackgroundGradeForTask();
        // A-030: classify into a structured error so SolveIntro can render
        // the branded error card (vs the pre-A-030 behavior of throwing the
        // raw message into the validation `error` banner).
        const rawMessage =
          submissionError instanceof Error
            ? submissionError.message
            : undefined;
        setGradingError(
          classifyGradingError(responseStatus, rawMessage, responsePayload),
        );
        // Return to intro (keeps the error card visible); photo state kept
        // so the retry button can re-post the same file via lastSubmittedFile.
        setPhase("intro");
      }
    },
    [
      task.id,
      task.number,
      task.title,
      task.source_year,
      task.source_level,
      studentText,
      freeTierAiQuotaExhausted,
    ],
  );

  const handleOpenPicker = useCallback(() => {
    if (!requireAuthOrPrompt()) return;
    fileInputRef.current?.click();
  }, [requireAuthOrPrompt]);

  // Self-grade submit — build a NormalizedGradeResult from the SelfGradeResult,
  // save the attempt to localStorage (and fire-and-forget to DB), then transition
  // to the result phase. Pattern mirrors handleAnswerSelect (instant-ABCD path).
  const handleSelfGradeSubmit = useCallback(
    (selfResult: SelfGradeResult) => {
      const normalized: NormalizedGradeResult = {
        pointsAwarded: selfResult.points_awarded,
        maxPoints: selfResult.max_points,
        summary: selfResult.note,
        needHumanReview: false,
        mistakesFound: [],
        strengths: [],
        criteria: [],
        raw: {
          points_awarded: selfResult.points_awarded,
          max_points: selfResult.max_points,
          note: selfResult.note,
          rubric_tier_index: selfResult.rubric_tier_index,
          graded_at: selfResult.graded_at,
          source: "self",
        },
      };

      setResult(normalized);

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
        createdAt: selfResult.graded_at,
        source: "self",
        result: selfResult,
      };

      const nextAttempts = saveAttempt(attempt);
      setAttempts(nextAttempts.filter((item) => item.taskId === task.id));

      if (
        selfResult.max_points > 0 &&
        selfResult.points_awarded / selfResult.max_points >= 0.8
      ) {
        setShowConfetti(true);
        setTimeout(() => setShowConfetti(false), 5000);
      }

      setPhase("result");
    },
    [
      task.id,
      task.number,
      task.title,
      task.source_year,
      task.source_level,
    ],
  );

  // "Rozwiąż jeszcze raz" — reset to intro, clear transient state, keep history.
  const handleRetry = useCallback(() => {
    blockAutoResultPhaseRef.current = true;
    setResult(null);
    setPhoto(null);
    setStudentText("");
    setError(null);
    setGradingError(null);
    setLastSubmittedFile(null);
    setSelectedAnswer(null);
    setSelectedVersion(0);
    setTfChoices([]);
    setThreeDigits(["", "", ""]);
    threeDigitLockRef.current = false;
    setPhase("intro");
  }, []);

  // A-030: "Spróbuj ponownie z tym samym zdjęciem" — re-submit the same File
  // without re-prompting the picker. Uses lastSubmittedFile snapshot so the
  // photo preview + FormData stay identical.
  const handleRetrySamePhoto = useCallback(() => {
    if (!lastSubmittedFile) return;
    void handleFileSelected(lastSubmittedFile);
  }, [lastSubmittedFile, handleFileSelected]);

  // A-030: "Zrób nowe zdjęcie" — clear the failed-photo state and open the
  // file picker. Keeps studentText + history intact; only the photo is reset.
  const handleChooseNewPhoto = useCallback(() => {
    setGradingError(null);
    setLastSubmittedFile(null);
    setPhoto(null);
    fileInputRef.current?.click();
  }, []);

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
            (those take the full viewport for focus). self-grade also shows
            the nav so the user always has a route back to the task list. */}
        {phase === "intro" || phase === "result" || phase === "self-grade" ? (
          <div className="flex items-center justify-between">
            <Link
              href={
                backToProgressList
                  ? "/progress"
                  : hrefToZadaniaList(searchParams)
              }
              className="-ml-2 inline-flex min-h-[44px] items-center gap-1 rounded-sm px-2 text-sm text-ink-muted hover:text-ink"
              style={{ transition: "color var(--motion-fast) ease-out" }}
            >
              <BackIcon width={14} height={14} aria-hidden="true" />
              {backToProgressList ? "Postępy" : "Lista zadań"}
            </Link>
            {phase === "intro" ? (
              <button
                type="button"
                onClick={handleSkipCurrentTask}
                className="-mr-2 inline-flex min-h-[44px] items-center gap-1 rounded-sm px-2 text-sm text-ink-muted hover:text-ink"
                style={{ transition: "color var(--motion-fast) ease-out" }}
              >
                Pomiń
                <ArrowRightIcon width={14} height={14} aria-hidden="true" />
              </button>
            ) : null}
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
            isInstantTf={isInstantTf}
            isInstantThreeDigit={isInstantThreeDigit}
            answerVersions={answerVersions}
            selectedAnswer={selectedAnswer}
            selectedVersion={selectedVersion}
            tfChoices={tfChoices}
            threeDigits={threeDigits}
            threeDigitRefs={threeDigitRefs}
            onTfSelect={handleTfSelect}
            onThreeDigitInput={handleThreeDigitInput}
            onThreeDigitKeyDown={handleThreeDigitKeyDown}
            onThreeDigitPaste={handleThreeDigitPaste}
            studentText={studentText}
            onStudentTextChange={setStudentText}
            onAnswerSelect={handleAnswerSelect}
            onInstantSubmit={handleInstantSubmit}
            onOpenPicker={handleOpenPicker}
            onSelfGrade={() => setPhase("self-grade")}
            error={error}
            gradingError={gradingError}
            canRetrySamePhoto={lastSubmittedFile !== null}
            onRetrySamePhoto={handleRetrySamePhoto}
            onChooseNewPhoto={handleChooseNewPhoto}
            sequentialPrev={sequentialPrev}
            sequentialNext={sequentialNext}
            buildSolveHref={buildSolveHref}
          />
        ) : null}

        {phase === "capture" ? (
          <SolveCapturing
            photoPreviewUrl={photoPreviewUrl}
            fileName={photo?.name ?? null}
          />
        ) : null}

        {phase === "grading" ? (
          <SolveGrading
            task={task}
            photoPreviewUrl={photoPreviewUrl}
            nextTaskId={nextTask?.taskId}
            buildSolveHref={buildSolveHref}
            sequentialPrev={sequentialPrev}
            sequentialNext={sequentialNext}
          />
        ) : null}

        {phase === "self-grade" ? (
          <>
            {/* Task content collapsible — student saw it on intro, defaults closed
                during self-grade to minimize mobile scroll. Click to peek if needed. */}
            <details className="group rounded-md border border-border bg-surface">
              <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2 text-[12px] text-ink-subtle hover:text-ink">
                <span aria-hidden="true" className="text-[10px] transition-transform group-open:rotate-90">▶</span>
                Pokaż treść zadania
              </summary>
              <div className="border-t border-border p-2">
                <ArkuszTaskStemImage task={task} topSpaced={false} />
              </div>
            </details>
            <SelfGradeForm
              task={task}
              onSubmit={handleSelfGradeSubmit}
              onCancel={() => setPhase("intro")}
            />
          </>
        ) : null}

        {phase === "result" && currentResult ? (
          <div ref={resultRef} className="space-y-3">
            <SolveResultView
              // Treść (obrazek z arkusza) gdy wynik jest tylko z pamięci/LS, nie ze
              // świeżej sesji — m.in. wejście z Bazy z /solve bez ?attempt= albo
              // z /progress?attempt=; po właśnie wykonanej ocenie `result` jest
              // ustawione, więc duplikatu treści u góry nie ma.
              showArkuszStem={result === null}
              task={task}
              result={currentResult}
              nextTaskId={nextTask?.taskId}
              nextTaskItem={nextTaskItem}
              nextTaskIsWeakSpot={nextTask?.isRetry ?? false}
              isInstantGrade={isInstantGrade}
              hasPhotoContext={lastSubmittedFile !== null}
              onRetry={handleRetry}
              sequentialPrev={sequentialPrev}
              sequentialNext={sequentialNext}
              buildSolveHref={buildSolveHref}
              feedbackSlot={
                /* Grading-dispute button — fresh attempts only +
                   NON-instant-grade only. Closed_abcd 1-pkt and PR
                   three-digit kratki tasks are scored locally (no AI call),
                   so "nie zgadzam się z oceną" doesn't apply.

                   Historical attempts (result === null, showing a
                   previously-saved attempt from attempts list) are
                   hidden because we don't have the original photo File
                   in memory and can't send it to Discord. Post-launch
                   iteration: persist photo reference so historical
                   disputes work.

                   Thumbs-up/down widget that used to live here was
                   unmounted 2026-04-23 — it only wrote to localStorage
                   and duplicated the dispute intent. See task
                   docs/tasks/active/2026-04-23-grading-dispute-button.md. */
                currentAttemptId &&
                !isInstantGrade &&
                photo &&
                currentResult ? (
                  <GradingDisputeButton
                    context={{
                      task,
                      attemptId: currentAttemptId,
                      photo,
                      studentText: studentText.trim() || null,
                      result: {
                        pointsAwarded: currentResult.pointsAwarded,
                        maxPoints: currentResult.maxPoints,
                        summary: currentResult.summary,
                        keyMistake: currentResult.keyMistake,
                        scoreRationale: currentResult.scoreRationale,
                        matchedRubricClause: currentResult.matchedRubricClause,
                        confidence: currentResult.confidence,
                        rejectionReason: currentResult.rejectionReason,
                      },
                    }}
                    isHistorical={result === null}
                  />
                ) : null
              }
            />

            {/* Attempt history — cross-tab sync preserved via saveAttempt/attempts store */}
            {attempts.length > 0 ? (
              <details className="group bg-surface border border-border rounded-md">
                <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3">
                  <span className="text-sm font-semibold text-ink">
                    {/* Polish: 1 → próba, 2-4 (excl. 12-14) → próby, else → prób */}
                    {(() => {
                      const n = attempts.length;
                      const lastDigit = n % 10;
                      const lastTwo = n % 100;
                      const word =
                        n === 1
                          ? "próba"
                          : lastDigit >= 2 &&
                              lastDigit <= 4 &&
                              !(lastTwo >= 12 && lastTwo <= 14)
                            ? "próby"
                            : "prób";
                      return `Historia · ${n} ${word}`;
                    })()}
                  </span>
                  <span className="text-xs text-ink-subtle transition-transform group-open:rotate-90">
                    ▶
                  </span>
                </summary>
                <div className="space-y-2 border-t border-border px-4 py-3">
                  {attempts.map((attempt) => {
                    const normalizedResult = normalizeGradeResult(
                      attempt.result,
                    );
                    const pct = scorePercent(normalizedResult);
                    const isActive = attempt.id === currentAttemptId;

                    return (
                      <Link
                        key={attempt.id}
                        href={buildAttemptHref(attempt.id)}
                        scroll={false}
                        aria-current={isActive ? "true" : undefined}
                        onClick={() => {
                          setResult(null);
                        }}
                        className={
                          "flex items-center justify-between rounded-sm px-3 py-2.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent " +
                          (isActive
                            ? "bg-surface ring-1 ring-inset ring-border-strong"
                            : "bg-chip hover:bg-chip/70")
                        }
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
                      </Link>
                    );
                  })}
                </div>
              </details>
            ) : null}
          </div>
        ) : null}
      </div>
      <RegistrationPromptModal
        open={showRegPrompt}
        onClose={() => setShowRegPrompt(false)}
      />
    </main>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// Phase views
// ═════════════════════════════════════════════════════════════════════════════

function ArkuszTaskStemImage({
  task,
  topSpaced = true,
}: {
  task: Task;
  /** When false, no top margin (parent handles spacing, e.g. in result card). */
  topSpaced?: boolean;
}) {
  const src = getSolveArkuszImagePublicUrl(task);
  const [showImage, setShowImage] = useState(true);
  if (!showImage) {
    const excerpt = stripTaskPrefix(task.title);
    if (!excerpt.trim()) return null;
    return (
      <p
        className={
          (topSpaced ? "mt-2 " : "") +
          "text-sm leading-snug text-ink-muted line-clamp-4 text-pretty"
        }
      >
        {excerpt}
      </p>
    );
  }
  return (
    <div className={(topSpaced ? "mt-2 " : "") + "w-full overflow-hidden"}>
      {/* next/image + fill needs a fixed box; here height must follow PNG dimensions. */}
      {/* eslint-disable-next-line @next/next/no-img-element -- intrinsic height from file at w-full */}
      <img
        src={src}
        alt={`Treść zadania ${task.number} z arkusza`}
        className="block h-auto w-full max-w-full object-contain object-top align-top"
        onError={() => setShowImage(false)}
        loading="lazy"
        decoding="async"
      />
    </div>
  );
}

/** Collapsible task stem — same shell as „Szczegóły oceny” (`details` + `summary`). */
function TaskStemAccordion({
  task,
  defaultOpen,
}: {
  task: Task;
  /** Instant (non-AI) tasks: show stem expanded by default; photo/AI path starts collapsed. */
  defaultOpen: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <details
      className="group rounded-sm border border-border bg-surface"
      open={open}
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between px-4 py-2.5 text-sm font-medium text-ink-muted hover:text-ink">
        <span>Treść zadania</span>
        <span
          aria-hidden="true"
          className="text-xs text-ink-subtle transition-transform group-open:rotate-90"
        >
          ▶
        </span>
      </summary>
      <div className="space-y-4 border-t border-border px-4 py-3">
        <ArkuszTaskStemImage task={task} topSpaced={false} />
      </div>
    </details>
  );
}

/** Prev/next links in corpus order (`getTaskListItems` / `allTasks`). */
function SequentialTaskNav({
  prevTask,
  nextTask,
  buildSolveHref,
}: {
  prevTask: TaskListItem | null;
  nextTask: TaskListItem | null;
  buildSolveHref: (taskId: string) => string;
}) {
  if (!prevTask && !nextTask) return null;

  return (
    <nav
      aria-label="Sąsiednie zadania w bazie"
      className="grid grid-cols-2 gap-2"
    >
      <div className="min-w-0">
        {prevTask ? (
          <Link
            href={buildSolveHref(prevTask.id)}
            className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-sm border border-border bg-chip px-2 py-2.5 text-xs font-medium text-ink transition hover:bg-ground-2 sm:text-sm"
            style={{
              transition: "background-color var(--motion-fast) ease-out",
            }}
          >
            <BackIcon width={16} height={16} aria-hidden="true" />
            <span className="text-center leading-snug">Poprzednie zadanie</span>
          </Link>
        ) : (
          <span className="block min-h-11" aria-hidden="true" />
        )}
      </div>
      <div className="min-w-0">
        {nextTask ? (
          <Link
            href={buildSolveHref(nextTask.id)}
            className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-sm border border-border bg-chip px-2 py-2.5 text-xs font-medium text-ink transition hover:bg-ground-2 sm:text-sm"
            style={{
              transition: "background-color var(--motion-fast) ease-out",
            }}
          >
            <span className="text-center leading-snug">Następne zadanie</span>
            <ArrowRightIcon width={16} height={16} aria-hidden="true" />
          </Link>
        ) : (
          <span className="block min-h-11" aria-hidden="true" />
        )}
      </div>
    </nav>
  );
}

function SolveIntro({
  task,
  isInstantGrade,
  isInstantTf,
  isInstantThreeDigit,
  answerVersions,
  selectedAnswer,
  selectedVersion,
  tfChoices,
  threeDigits,
  threeDigitRefs,
  onTfSelect,
  onThreeDigitInput,
  onThreeDigitKeyDown,
  onThreeDigitPaste,
  studentText,
  onStudentTextChange,
  onAnswerSelect,
  onInstantSubmit,
  onOpenPicker,
  onSelfGrade,
  error,
  gradingError,
  canRetrySamePhoto,
  onRetrySamePhoto,
  onChooseNewPhoto,
  sequentialPrev,
  sequentialNext,
  buildSolveHref,
}: {
  task: Task;
  isInstantGrade: boolean;
  isInstantTf: boolean;
  isInstantThreeDigit: boolean;
  answerVersions: string[];
  selectedAnswer: AnswerLetter | null;
  selectedVersion: number;
  tfChoices: ("P" | "F" | null)[];
  threeDigits: [string, string, string];
  threeDigitRefs: MutableRefObject<(HTMLInputElement | null)[]>;
  onTfSelect: (row: number, choice: "P" | "F") => void;
  onThreeDigitInput: (index: number, value: string) => void;
  onThreeDigitKeyDown: (
    index: number,
    e: KeyboardEvent<HTMLInputElement>,
  ) => void;
  onThreeDigitPaste: (text: string) => void;
  studentText: string;
  onStudentTextChange: (value: string) => void;
  onAnswerSelect: (letter: AnswerLetter) => void;
  onInstantSubmit: () => void;
  onOpenPicker: () => void;
  onSelfGrade: () => void;
  error: string | null;
  gradingError: GradingError | null;
  canRetrySamePhoto: boolean;
  onRetrySamePhoto: () => void;
  onChooseNewPhoto: () => void;
  sequentialPrev: TaskListItem | null;
  sequentialNext: TaskListItem | null;
  buildSolveHref: (taskId: string) => string;
}) {
  return (
    <div className="space-y-3">
      {/* H1 for a11y only — visible layout starts with the task card.
          Pre-redesign this was a "Rozwiąż zadanie na kartce" / "Wybierz
          odpowiedź" hero + USP paragraph; audit pains #16, #17 flagged
          both as redundant noise for returning users. */}
      <h1 className="sr-only">
        {formatTaskIdentity(task)}
        {isInstantGrade ? " — wybór odpowiedzi" : " — rozwiązywanie"}
      </h1>

      {/* Task card */}
      {/* <section className="bg-surface border border-border rounded-md p-4"> */}
      {/* <div className="flex flex-wrap items-center gap-1.5">
          <Chip variant="neutral" size="sm">
            {task.source_year} {task.source_level}
          </Chip>
        </div> */}
      {/* <h2 className="mt-3 font-serif text-xl font-semibold leading-tight text-ink sm:text-2xl">
          Zadanie {task.number}. (0–{task.max_points})
        </h2> */}
      <ArkuszTaskStemImage task={task} />
      {/* <a
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-sm bg-chip px-4 py-2.5 text-sm text-ink-muted hover:bg-ground-2"
          style={{ transition: "background-color var(--motion-fast) ease-out" }}
          href={`${task.pdf_urls.arkusz}#page=${task.arkusz_pdf_page}`}
          rel="noopener noreferrer"
          target="_blank"
        >
          Otwórz treść zadania — str. {task.arkusz_pdf_page}
          <span className="text-ink-subtle text-xs">↗</span>
        </a> */}
      {/* </section> */}

      {/* Primary interaction zone — ABCD / P–F picker OR camera CTAs */}
      {isInstantGrade ? (
        <>
          <section className="bg-surface border border-border rounded-md p-4">
            {!isInstantTf ? (
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <h3 className="text-sm font-semibold text-ink">
                  {isInstantThreeDigit
                    ? "Wpisz trzy cyfry w kratki"
                    : "Wybierz odpowiedź"}
                </h3>
              </div>
            ) : null}
            {isInstantTf ? (
              <div className="space-y-3">
                {(() => {
                  const eff = answerVersions[selectedVersion] ?? "";
                  const n = eff.length;
                  return Array.from({ length: n }, (_, row) => {
                    const picked = tfChoices[row] ?? null;
                    return (
                      <div
                        key={row}
                        className="grid grid-cols-2 gap-2.5"
                        role="group"
                        aria-label={`Wiersz ${row + 1}: P albo F`}
                      >
                        {(["P", "F"] as const).map((opt) => {
                          const isPicked = picked === opt;
                          const otherChosen = picked !== null && picked !== opt;
                          let cls =
                            "min-h-[60px] rounded-sm text-xl font-semibold tabular-nums transition-[color,background-color,border-color,box-shadow,opacity] duration-150 ";
                          if (isPicked) {
                            cls +=
                              "z-[1] border-2 border-ink/45 bg-ground-2 text-ink font-bold " +
                              "ring-1 ring-ink/15 ring-inset";
                          } else if (otherChosen) {
                            cls +=
                              "border border-border bg-ground-2 text-ink-subtle opacity-55";
                          } else {
                            cls +=
                              "border border-border bg-chip text-ink hover:border-border-strong hover:bg-ground-2";
                          }
                          return (
                            <button
                              className={cls}
                              key={opt}
                              onClick={() => onTfSelect(row, opt)}
                              type="button"
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                    );
                  });
                })()}
              </div>
            ) : isInstantThreeDigit ? (
              <div
                className="mt-3 flex justify-center"
                onPaste={(e) => {
                  const text = e.clipboardData.getData("text");
                  if (text.replace(/\D/g, "").length >= 3) {
                    e.preventDefault();
                    onThreeDigitPaste(text);
                  }
                }}
              >
                <div
                  className="grid grid-cols-3 gap-2 sm:gap-3"
                  role="group"
                  aria-label="Wpisz trzy cyfry odpowiedzi od lewej do prawej"
                >
                  {([0, 1, 2] as const).map((i) => (
                    <input
                      aria-label={`Cyfra ${i + 1} z trzech`}
                      autoComplete="one-time-code"
                      className="h-14 w-14 shrink-0 rounded-sm border border-border bg-chip text-center font-serif text-2xl font-semibold tabular-nums text-ink focus:outline-2 focus:-outline-offset-2 focus:outline-accent sm:h-16 sm:w-16"
                      inputMode="numeric"
                      key={i}
                      maxLength={1}
                      onChange={(e) => onThreeDigitInput(i, e.target.value)}
                      onKeyDown={(e) => onThreeDigitKeyDown(i, e)}
                      ref={(el) => {
                        threeDigitRefs.current[i] = el;
                      }}
                      type="text"
                      value={threeDigits[i]}
                    />
                  ))}
                </div>
              </div>
            ) : (
              <div className="mt-3 grid grid-cols-4 gap-2">
                {INSTANT_GRADE_LETTERS.map((letter) => {
                  const isSelected = selectedAnswer === letter;
                  const isAnswered = selectedAnswer !== null;

                  let cls =
                    "min-h-[56px] rounded-sm text-lg font-semibold tabular-nums transition-colors ";
                  if (!isAnswered) {
                    cls +=
                      "border border-border bg-chip text-ink hover:bg-ground-2";
                  } else if (isSelected) {
                    cls +=
                      "border-2 border-ink/45 bg-ground-2 text-ink font-bold ring-1 ring-ink/15 ring-inset";
                  } else {
                    cls +=
                      "border border-border bg-chip text-ink-subtle opacity-40";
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
            )}
          </section>
          {(() => {
            const isInstantReady = isInstantTf
              ? tfChoices.length > 0 && tfChoices.every((c) => c !== null)
              : isInstantThreeDigit
                ? threeDigits.every((d) => d.length === 1)
                : selectedAnswer !== null;
            return isInstantReady ? (
              <Button
                variant="primary"
                size="lg"
                fullWidth
                onClick={onInstantSubmit}
                className="!bg-[#16a34a] ![box-shadow:0_4px_0_0_#15803d] hover:![filter:brightness(0.95)] lg:![border-color:#15803d]"
              >
                Wyślij Rozwiązanie
              </Button>
            ) : null;
          })()}
          <div className="mt-3">
            <SequentialTaskNav
              buildSolveHref={buildSolveHref}
              nextTask={sequentialNext}
              prevTask={sequentialPrev}
            />
          </div>
        </>
      ) : (
        <>
          {/* A-030 — grading-pipeline error card. Renders only when a POST
              /api/grade round-trip failed (network error OR non-2xx response).
              Copy is mapped from status code to friendly Polish in
              GRADING_ERROR_COPY; retry button re-submits the same FormData
              via onRetrySamePhoto (disabled if the File was lost). */}
          {gradingError ? (
            <GradingErrorCard
              error={gradingError}
              canRetrySamePhoto={canRetrySamePhoto}
              taskId={task.id}
              onRetrySamePhoto={onRetrySamePhoto}
              onChooseNewPhoto={onChooseNewPhoto}
            />
          ) : null}

          {/* Pre-solve reminder — one line placed right before the upload
              CTA, not after. Temporal-correct per Norman §6 Mapping (see
              audit #19, #20): these hints are useful *before* the student
              goes to paper. Copy softened 2026-04-23 from the list-of-facts
              variant to a warmer multi-clause sentence. */}
          <p className="px-1 text-[13px] leading-relaxed text-ink-muted">
            Pisz czytelnie, zadbaj o dobre światło, jedno zadanie na zdjęciu.
          </p>

          {/* Primary CTA — single button per audit #21: on desktop the
              old "Zrób zdjęcie" + "Załącz z galerii" pair did the same
              thing (both opened the file picker); on mobile the OS action
              sheet offers "Take Photo" / "Photo Library" natively, so one
              button suffices across platforms. Label shortened
              2026-04-23 to "Prześlij rozwiązanie" — less wordy, still
              clear about what the click does.
              Recolored to #16a34a (forest green) 2026-04-26 per Q1 visual
              decision — harmonises with SelfGradeForm selected-chip color. */}
          <Button
            variant="primary"
            size="lg"
            fullWidth
            leadingIcon={<CameraIcon width={18} height={18} />}
            onClick={onOpenPicker}
            className="!bg-[#16a34a] ![box-shadow:0_4px_0_0_#15803d] hover:![filter:brightness(0.95)] lg:![border-color:#15803d]"
          >
            Prześlij rozwiązanie
          </Button>

          {/* "albo" divider — separates the AI path above from the manual
              self-grade path below. Only shown when self-grade is available
              (max_points >= 1) so the divider is never orphaned. */}
          {task.max_points >= 1 ? (
            <div className="my-3 flex items-center gap-3 text-xs text-ink-subtle">
              <hr className="flex-1 border-border" />
              <span>albo</span>
              <hr className="flex-1 border-border" />
            </div>
          ) : null}

          {/* Secondary CTA — self-grade path, gated on !isInstantGrade (instant-grade
              ABCD/TF tasks don't need rubric-based self-assessment; they have exact
              letter/key matching). 1+ pkt open tasks qualify (lowered from >= 2 per
              [HUMAN] 2026-04-28 — pp 1-pkt open tasks were stuck without grading path). */}
          {task.max_points >= 1 ? (
            <button
              type="button"
              onClick={onSelfGrade}
              className="inline-flex w-full min-h-[44px] items-center justify-center gap-1.5 rounded-sm border border-border bg-transparent px-4 py-2.5 text-sm font-medium text-ink hover:bg-chip transition"
            >
              <span aria-hidden="true">✏️</span>
              <span>Oceń samodzielnie</span>
            </button>
          ) : null}

          <SequentialTaskNav
            buildSolveHref={buildSolveHref}
            nextTask={sequentialNext}
            prevTask={sequentialPrev}
          />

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

// A-030 — branded grading-error card. Replaces the pre-A-030 raw message
// banner. Icon + headline + mapped body + retry/new-photo buttons + small
// "Zgłoś błąd" mailto (followup — plain mailto for now; a proper feedback
// channel is tracked under docs/user-feedback-strategy.md).
//
// Lane 1 (2026-04-25): per-kind CTAs. The default kinds (unavailable /
// too_large / network) keep their original retry + new-photo buttons.
// The 4 quota kinds replace those with the right action (login for anon,
// Stripe for free, countdown / midnight reset for premium).
function GradingErrorCard({
  error,
  canRetrySamePhoto,
  taskId,
  onRetrySamePhoto,
  onChooseNewPhoto,
}: {
  error: GradingError;
  canRetrySamePhoto: boolean;
  taskId: string;
  onRetrySamePhoto: () => void;
  onChooseNewPhoto: () => void;
}) {
  const copy = GRADING_ERROR_COPY[error.kind];
  const statusTag = error.status ? ` [${error.status}]` : "";
  const mailSubject = encodeURIComponent(
    `Zgłoszenie błędu ocenienia — ${taskId}${statusTag}`,
  );
  const mailBody = encodeURIComponent(
    [
      "Opis tego, co się stało (opcjonalnie):",
      "",
      "",
      "— diagnostyka —",
      `Zadanie: ${taskId}`,
      `Typ błędu: ${error.kind}`,
      `Status: ${error.status ?? "brak (network)"}`,
      error.detail ? `Szczegóły: ${error.detail}` : "",
    ]
      .filter(Boolean)
      .join("\n"),
  );

  // Headline + body — server's Polish message wins when present (matches the
  // /api/grade route's authoritative copy + numbers); local fallback covers
  // the network/transport errors that have no server message.
  const headline = copy.headline;
  const body = error.serverMessage ?? copy.body;

  return (
    <section
      role="alert"
      aria-live="polite"
      className="rounded-md border border-bad/30 bg-bad-soft p-4"
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-bad/15 text-bad"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-serif text-base leading-tight text-ink">
            {headline}
          </h3>
          <p className="mt-1 text-sm leading-relaxed text-ink-muted">{body}</p>
        </div>
      </div>

      <GradingErrorActions
        error={error}
        canRetrySamePhoto={canRetrySamePhoto}
        onRetrySamePhoto={onRetrySamePhoto}
        onChooseNewPhoto={onChooseNewPhoto}
      />

      <div className="mt-2 text-right">
        <a
          href={`mailto:kontakt@algoacademy.pl?subject=${mailSubject}&body=${mailBody}`}
          className="inline-flex min-h-[32px] items-center text-xs text-ink-subtle underline-offset-2 hover:text-ink-muted hover:underline"
        >
          Zgłoś błąd
        </a>
      </div>
    </section>
  );
}

function paymentErrorMessage(payload: unknown, fallback: string): string {
  if (!isRecord(payload)) return fallback;
  const top = asString(payload.message);
  if (top) return top;
  if (isRecord(payload.error)) {
    const nested = asString(payload.error.message);
    if (nested) return nested;
  }
  return fallback;
}

function GradingErrorActions({
  error,
  canRetrySamePhoto,
  onRetrySamePhoto,
  onChooseNewPhoto,
}: {
  error: GradingError;
  canRetrySamePhoto: boolean;
  onRetrySamePhoto: () => void;
  onChooseNewPhoto: () => void;
}) {
  // Anon path — primary CTA = SSO login on algoacademy.pl. Hide retry/new
  // photo (login is the only useful next step). Rendered as an <a> styled
  // like the primary Button (Button primitive doesn't expose asChild) so a
  // full-page navigation happens on click rather than a fetch.
  if (error.kind === "quota_exceeded_anon") {
    const loginHref =
      error.loginUrl && error.loginUrl.length > 0
        ? error.loginUrl
        : buildLoginUrl(
            typeof window !== "undefined"
              ? `${window.location.origin}${window.location.pathname}${window.location.search}${window.location.hash}`
              : undefined,
          );
    return (
      <div className="mt-4 flex flex-col gap-2">
        <a
          href={loginHref}
          className={
            "btn-chunky btn-primary inline-flex h-10 w-full items-center " +
            "justify-center gap-2 rounded-sm px-4 text-sm font-bold " +
            "whitespace-nowrap focus-visible:outline-2 " +
            "focus-visible:outline-offset-2 focus-visible:outline-accent"
          }
        >
          Zaloguj się
        </a>
      </div>
    );
  }

  // Free path — primary CTA = Stripe checkout via /api/payment, mirroring
  // BetterModelSupportCard.goToCheckout exactly (same body, same return_url
  // shape, same error handling).
  if (error.kind === "quota_exceeded_free") {
    return <FreeQuotaCheckoutAction />;
  }

  // Premium per-minute — countdown until retry is meaningful.
  if (error.kind === "rate_limit_premium_minute") {
    return (
      <PremiumMinuteRetryAction
        retryAfterSeconds={
          typeof error.retryAfterSeconds === "number"
            ? error.retryAfterSeconds
            : 60
        }
        canRetrySamePhoto={canRetrySamePhoto}
        onRetrySamePhoto={onRetrySamePhoto}
      />
    );
  }

  // Premium per-day — no countdown (would be hours). Static reset hint only.
  if (error.kind === "rate_limit_premium_day") {
    return (
      <div className="mt-4 flex flex-col gap-2">
        <p className="text-xs leading-relaxed text-ink-subtle">
          Reset o północy (czas polski). Do tego czasu możesz dalej rozwiązywać
          i self-grade&apos;ować.
        </p>
      </div>
    );
  }

  // Default — original retry / new-photo pair (unavailable / too_large /
  // network).
  return (
    <div className="mt-4 flex flex-col gap-2">
      {canRetrySamePhoto ? (
        <Button
          variant="primary"
          size="md"
          fullWidth
          onClick={onRetrySamePhoto}
        >
          Spróbuj ponownie z tym samym zdjęciem
        </Button>
      ) : null}
      <Button
        variant="secondary"
        size="md"
        fullWidth
        onClick={onChooseNewPhoto}
      >
        Zrób nowe zdjęcie
      </Button>
    </div>
  );
}

function FreeQuotaCheckoutAction() {
  const [busy, setBusy] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);

  const goToCheckout = useCallback(async () => {
    setPaymentError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/payment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          product: "default",
          return_url: `${window.location.pathname}${window.location.search}${window.location.hash}`,
        }),
      });
      const data: unknown = await res.json().catch(() => null);
      if (!res.ok) {
        setPaymentError(
          paymentErrorMessage(
            data,
            "Nie udało się otworzyć płatności. Spróbuj za chwilę.",
          ),
        );
        setBusy(false);
        return;
      }
      const url =
        isRecord(data) && typeof data.url === "string" ? data.url : null;
      if (!url) {
        setPaymentError("Brak adresu płatności. Spróbuj ponownie.");
        setBusy(false);
        return;
      }
      window.location.href = url;
    } catch {
      setPaymentError(
        "Problem z połączeniem. Sprawdź internet i spróbuj ponownie.",
      );
      setBusy(false);
    }
  }, []);

  return (
    <div className="mt-4 flex flex-col gap-2">
      <Button
        variant="primary"
        size="md"
        fullWidth
        disabled={busy}
        leadingIcon={<SparkIcon width={18} height={18} />}
        onClick={() => void goToCheckout()}
      >
        {busy ? "Przekierowanie…" : "Kup premium"}
      </Button>
      <p className="text-center text-[11px] text-ink-subtle">
        Bezpieczna płatność Stripe
      </p>
      {paymentError ? (
        <p className="text-center text-xs text-bad" role="alert">
          {paymentError}
        </p>
      ) : null}
    </div>
  );
}

function PremiumMinuteRetryAction({
  retryAfterSeconds,
  canRetrySamePhoto,
  onRetrySamePhoto,
}: {
  retryAfterSeconds: number;
  canRetrySamePhoto: boolean;
  onRetrySamePhoto: () => void;
}) {
  const [secondsLeft, setSecondsLeft] = useState<number>(() =>
    Math.max(0, Math.floor(retryAfterSeconds)),
  );

  useEffect(() => {
    setSecondsLeft(Math.max(0, Math.floor(retryAfterSeconds)));
  }, [retryAfterSeconds]);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const intervalId = setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(intervalId);
  }, [secondsLeft]);

  const ready = secondsLeft <= 0;

  return (
    <div className="mt-4 flex flex-col gap-2">
      {ready ? (
        canRetrySamePhoto ? (
          <Button
            variant="primary"
            size="md"
            fullWidth
            onClick={onRetrySamePhoto}
          >
            Spróbuj ponownie z tym samym zdjęciem
          </Button>
        ) : (
          <p className="text-xs text-ink-subtle">Możesz spróbować ponownie.</p>
        )
      ) : (
        <Button variant="primary" size="md" fullWidth disabled>
          {`Spróbuj za ${secondsLeft} s`}
        </Button>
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

/**
 * SolveGrading — loading screen while /api/grade is in flight.
 *
 * Pre-audit this rendered a fake 5-stage checklist that cycled every
 * 1400ms irrespective of the actual (single-step) API call. The stages
 * visibly completed in ~7s but the real response arrived 10-15s later,
 * leaving the user with the memory "apka się zawiesiła na końcu" — a
 * Peak-End negative that disproportionately shaped perception of the
 * whole product (audit #23).
 *
 * New behavior is "półuczciwie" per founder instruction:
 * - Single smooth progress bar, fills asymptotically toward ~92% over
 *   the expected duration (honest-ish — reflects real wait, never hits
 *   100% until parent transitions to `result` with the API response).
 * - Color shifts red → amber → green as time progresses (timer
 *   convention: red = still a while, green = almost there).
 * - Rotating reassurance text every 3s ("Odczytuję..." → "Porównuję
 *   z rubryką..." → "Oceniam po kryterium..." → "Zbieram uwagi...").
 * - Upfront expected-time hint ("Ocenianie zajmie ok. 30–40 sek") so
 *   the user knows what to plan for (Doherty Threshold: when >400ms
 *   wait is unavoidable, make the expected duration visible).
 * - Optional "Zobacz następne zadanie" primary link (adaptive next task) under
 *   the progress bar for users who do not want to wait on this screen.
 * - `SequentialTaskNav` (poprzednie/następne w kolejności bazy) under the bar,
 *   same as on intro/result, so long waits can bail to an adjacent task.
 *
 * Respects `prefers-reduced-motion` — transitions on the bar are
 * throttled automatically via the browser's setting.
 */
const GRADING_REASSURANCES = [
  "Odczytuję Twoje pismo",
  "Porównuję z rubryką CKE",
  "Oceniam punkt po punkcie",
  "Zbieram uwagi i wskazówki",
] as const;

const EXPECTED_DURATION_MS = 12_000;
const REASSURANCE_ROTATION_MS = 4_500;
// Speed-upgrade CTA appears once the elapsed grading time crosses this
// threshold — long enough that fast paths never see it (gpt-5.4 anon/premium
// typically resolves under 6s), short enough that the slow free path
// (gpt-5-mini, 12-30s for photo grading) hits it well before the result
// lands. See ADR 0010 + task 2026-04-25-three-tier-grading-quota.md.
const SPEED_UPGRADE_THRESHOLD_MS = 8_000;

function SolveGrading({
  task,
  photoPreviewUrl,
  nextTaskId,
  buildSolveHref,
  sequentialPrev,
  sequentialNext,
}: {
  task: Task;
  photoPreviewUrl: string | null;
  /** Adaptive next task from `selectNextTask` — same handoff as on the result screen. */
  nextTaskId?: string;
  buildSolveHref: (taskId: string) => string;
  sequentialPrev: TaskListItem | null;
  sequentialNext: TaskListItem | null;
}) {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const start = Date.now();
    const tick = () => setElapsed(Date.now() - start);
    const intervalId = setInterval(tick, 150);
    return () => clearInterval(intervalId);
  }, []);

  // Derive the current reassurance directly from elapsed time and clamp at
  // the last entry — after we've walked through all 4 phrases the user
  // sees "Zbieram uwagi i wskazówki" steadily, never the first phrase
  // again. Prevents the "same text appears 3 times" complaint on long
  // responses (2026-04-23 founder feedback on #23).
  const textIndex = Math.min(
    Math.floor(elapsed / REASSURANCE_ROTATION_MS),
    GRADING_REASSURANCES.length - 1,
  );

  // Asymptotic fill — reaches ~92% by the expected duration and slows
  // to a crawl past that, so the bar never looks "stuck at 100%".
  const normalized = 1 - Math.exp(-elapsed / (EXPECTED_DURATION_MS * 0.45));
  const progress = Math.min(0.92, normalized * 0.95);
  const percent = progress * 100;

  // Color by time-remaining proxy — red early (lots of time ahead),
  // amber mid-way, green near the end. Step transitions are smoothed
  // by the CSS transition on `background`.
  const color =
    progress < 0.33
      ? "var(--color-bad)"
      : progress < 0.66
        ? "var(--color-warn)"
        : "var(--color-ok)";

  return (
    <section className="bg-surface border border-border rounded-md p-5">
      <div className="mb-4">
        <div className="text-[11px] uppercase tracking-[0.08em] text-ink-subtle">
          Ocenianie · Zadanie {task.number} · {task.source_year}{" "}
          {levelLabel(task.source_level)}
        </div>
        <h2 className="mt-1 font-serif text-xl leading-tight text-ink">
          {GRADING_REASSURANCES[textIndex]}
          <span className="dots" aria-hidden="true">
            ...
          </span>
        </h2>
        <div className="mt-1 text-xs text-ink-subtle">
          Ocenianie zajmie ok. 30–40 sek.
        </div>
      </div>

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

      {/* Smooth asymptotic progress bar — color shifts red → amber → green
          as time progresses, per audit #23 enhancement (timer convention). */}
      <div className="mt-4">
        <div className="h-[6px] w-full overflow-hidden rounded-pill bg-chip">
          <div
            className="h-full transition-[width,background-color] duration-200 ease-out"
            style={{
              width: `${percent}%`,
              background: color,
            }}
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(percent)}
            aria-label="Postęp oceniania"
          />
        </div>
      </div>

      {sequentialPrev || sequentialNext ? (
        <div className="mt-5">
          <SequentialTaskNav
            buildSolveHref={buildSolveHref}
            nextTask={sequentialNext}
            prevTask={sequentialPrev}
          />
        </div>
      ) : null}

      {/* Skip wait — same CTA as result view; navigates away while /api/grade may
          still complete in the background (no abort; user explicitly bails). */}
      {nextTaskId ? (
        <div className="mt-5">
          <Link
            href={buildSolveHref(nextTaskId)}
            className="inline-flex w-full min-h-11 items-center justify-center gap-2 rounded-sm bg-accent px-5 py-3.5 text-sm font-medium text-white hover:brightness-105"
            style={{ transition: "filter var(--motion-fast) ease-out" }}
          >
            Zobacz następne zadanie
            <ArrowRightIcon width={16} height={16} aria-hidden="true" />
          </Link>
        </div>
      ) : null}

      {/* Speed-upgrade CTA — appears after SPEED_UPGRADE_THRESHOLD_MS, hidden
          for premium users (handled inside the card). Inline + non-modal so
          the loader's perceived progress isn't broken. */}
      <SpeedUpgradeCard visible={elapsed >= SPEED_UPGRADE_THRESHOLD_MS} />

      <style>{`
        .dots::after {
          content: '';
          animation: dots 1.2s steps(4) infinite;
          display: inline-block;
          width: 1ch;
        }
        @keyframes dots { 0% { content: '' } 25% { content: '.' } 50% { content: '..' } 75% { content: '...' } }
        @media (prefers-reduced-motion: reduce) {
          .dots::after { animation: none; content: '...' }
        }
      `}</style>
    </section>
  );
}

/**
 * Hook — subscribes to `prefers-reduced-motion` via `useSyncExternalStore`,
 * so the value is always current without cascading effect-driven setState
 * (react-hooks/set-state-in-effect rule).
 */
function useReducedMotion(): boolean {
  return useSyncExternalStore(
    (cb) => {
      if (typeof window === "undefined") return () => undefined;
      const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () =>
      typeof window !== "undefined"
        ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
        : false,
    () => false,
  );
}

/**
 * Hook — animates an integer from 0 up to `target` over `durationMs` using
 * an ease-out cubic curve. When `enabled === false` (reduced motion, SSR),
 * returns `target` directly without touching state — so nothing triggers
 * the react-hooks/set-state-in-effect rule.
 *
 * Used on the grade-result score per audit #23 enhancement — converts the
 * instant flash of "4/6" into a small moment of anticipation that makes
 * the peak moment feel earned.
 */
function useCountUp(
  target: number,
  durationMs: number,
  enabled: boolean,
): number {
  // Progress is a normalized 0→1 curve driven entirely by requestAnimationFrame
  // (async, not synchronous-in-effect). The final display value is derived at
  // render time as `target * progress`, so when the animation is disabled we
  // short-circuit without any state reads.
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!enabled || target <= 0) return;
    const start = performance.now();
    let frameId = 0;
    const tick = (now: number) => {
      const p = Math.min((now - start) / durationMs, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      setProgress(eased);
      if (p < 1) {
        frameId = requestAnimationFrame(tick);
      }
    };
    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [target, durationMs, enabled]);

  return enabled ? Math.round(target * progress) : target;
}

function SolveResultView({
  task,
  result,
  showArkuszStem = false,
  nextTaskId,
  nextTaskItem,
  nextTaskIsWeakSpot,
  isInstantGrade,
  hasPhotoContext = false,
  onRetry,
  sequentialPrev,
  sequentialNext,
  buildSolveHref,
  feedbackSlot,
}: {
  task: Task;
  result: NormalizedGradeResult;
  /** When true, arkusz stem image sits in this card under points, above key mistake. */
  showArkuszStem?: boolean;
  nextTaskId: string | undefined;
  nextTaskItem: TaskListItem | null;
  nextTaskIsWeakSpot: boolean;
  isInstantGrade: boolean;
  /**
   * True only when a photo File is available in memory (just-graded session).
   * False for historic/hydrated attempts — hides photo-specific CTA labels.
   */
  hasPhotoContext?: boolean;
  onRetry: () => void;
  sequentialPrev: TaskListItem | null;
  sequentialNext: TaskListItem | null;
  buildSolveHref: (taskId: string) => string;
  /**
   * Rendered under the criteria accordion (and under "Szczegóły oceny" when
   * present) — dispute CTA etc. Typed as ReactNode so parent owns lifecycle.
   */
  feedbackSlot?: ReactNode;
}) {
  const tone = deriveResultTone(result);
  const pct = scorePercent(result);
  const [taskDetailsOpen, setTaskDetailsOpen] = useState(false);
  const showInstantBadUI = isInstantGrade && tone === "bad";
  const showInstantOkUI = isInstantGrade && tone === "ok";

  // Score-reveal animation per audit #23 enhancement — counter ramps from 0
  // to the awarded points over 800ms on mount (respects reduced-motion).
  // Tone + hero background stay keyed to the FINAL percent so colors don't
  // flicker while the number ticks up.
  const reducedMotion = useReducedMotion();
  const targetPoints =
    typeof result.pointsAwarded === "number" ? result.pointsAwarded : 0;
  // Only animate on fresh just-graded results — for hydrated/historic attempts
  // the count-up flashes 0 → final, which feels like a glitch.
  const animatedPoints = useCountUp(
    targetPoints,
    800,
    !reducedMotion && hasPhotoContext,
  );
  const animatedPct =
    typeof result.maxPoints === "number" && result.maxPoints > 0
      ? Math.round((animatedPoints / result.maxPoints) * 100)
      : null;

  // MISMATCH-004: hero bg keyed to score percent. Used only for hero; storage
  // and displayed % are unchanged (Invariant I).
  const heroBg: Record<ResultTone, string> = {
    ok: "bg-ok-soft",
    warn: "bg-warn-soft",
    bad: "bg-bad-soft",
    neutral: "bg-chip",
  };

  const textColor: Record<ResultTone, string> = {
    ok: "text-green-600",
    warn: "text-amber-600",
    bad: "text-red-600",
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
      {/* Color-coded hero — short scale-in so the score feels like it "lands"
          rather than flashing in. 300ms ease-out, CSS-only, reduced-motion-safe
          (users with `prefers-reduced-motion: reduce` get the final state). */}
      <div
        className={`px-5 pt-5 pb-6 ${heroBg[tone]}`}
        style={{ animation: "score-in 300ms ease-out both" }}
      >
        <div className={`text-xs text-black`}>
          Zadanie {task.number} · {task.source_year} {levelLabel(task.source_level)}
        </div>
        <h2 className={`mt-1 font-serif text-[22px] leading-tight tracking-[-0.01em] text-pretty sm:text-[26px] ${textColor[tone]}`}>
          {headline[tone]}
        </h2>

        {typeof result.pointsAwarded === "number" &&
        typeof result.maxPoints === "number" ? (
          <div className="mt-3 flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1">
            <span className={`font-serif tabular-nums text-4xl leading-none sm:text-5xl ${textColor[tone]}`}>
              {animatedPoints}
            </span>
            <span className="font-serif tabular-nums text-lg sm:text-xl">
              / {result.maxPoints} pkt
            </span>
            {pct !== null ? (
              <span
                className={`ml-auto text-sm font-medium tabular-nums ${pctColor[tone]}`}
              >
                {animatedPct ?? pct}%
              </span>
            ) : null}
          </div>
        ) : null}

      </div>

      {/* Body — 2026-04-23 round-2 redesign. The earlier layout stacked
          Kluczowy błąd + Podsumowanie + Uzasadnienie + Kryteria + Błędy +
          Co-było-dobre as five parallel sections, which the founder
          flagged as "5 razy powtarzana" verbosity (the LLM tends to
          restate the same insight across these fields). New rule:
          criteria accordion is the primary artifact (pass/fail + points
          + expandable rationale per item); keyMistake sits above as a
          single lightweight line; everything else collapses behind
          "Szczegóły oceny". */}
      <div className="space-y-3 px-5 py-4">
        {showArkuszStem ? (
          <TaskStemAccordion task={task} defaultOpen={isInstantGrade} />
        ) : null}

        {result.keyMistake ? (
          <p className="border-l-2 border-bad pl-3 text-sm leading-relaxed text-ink">
            <span className="font-semibold text-bad">Kluczowy błąd: </span>
            <MathText text={result.keyMistake} />
          </p>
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

        {/* Szczegóły oceny — collapses Podsumowanie + Uzasadnienie + Błędy +
            Co-było-dobre into one expander. Each of those echoes what's
            already in the criteria accordion but sometimes adds nuance,
            so we keep them available without forcing the student to read
            a wall of redundant text. Placed before feedback / support so
            the expandable grade narrative sits above the Stripe CTA. */}
        {/* For ok+instant: student already knows the correct answer, hide the accordion. */}
        {!showInstantOkUI &&
        (result.summary ||
        result.scoreRationale ||
        result.mistakesFound.length > 0 ||
        result.strengths.length > 0) ? (
          <details className="group rounded-sm border border-border bg-surface">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between px-4 py-2.5 text-sm font-medium text-ink-muted hover:text-ink">
              <span>
                {isInstantGrade ? "Prawidłowa odpowiedź" : "Szczegóły oceny"}
              </span>
              <span
                aria-hidden="true"
                className="text-xs text-ink-subtle transition-transform group-open:rotate-90"
              >
                ▶
              </span>
            </summary>
            <div className="space-y-4 border-t border-border px-4 py-3">
              {result.summary ? (
                <div>
                  <div className="text-[11px] uppercase tracking-[0.08em] text-ink-subtle">
                    Podsumowanie
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink">
                    <MathText text={result.summary} />
                  </p>
                </div>
              ) : null}

              {result.scoreRationale ? (
                <div>
                  <div className="text-[11px] uppercase tracking-[0.08em] text-ink-subtle">
                    Uzasadnienie
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
                    <MathText text={result.scoreRationale} />
                  </p>
                </div>
              ) : null}

              {result.mistakesFound.length > 0 ? (
                <div>
                  <div className="text-[11px] uppercase tracking-[0.08em] text-bad">
                    Błędy
                  </div>
                  <ul className="mt-1.5 space-y-1 text-sm text-ink-muted">
                    {result.mistakesFound.map((item) => (
                      <li key={item}>• <MathText text={item} /></li>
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
                      <li key={item}>• <MathText text={item} /></li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          </details>
        ) : null}

        {/*
         * After **photo AI grading** (`!isInstantGrade`): dispute CTA (feedbackSlot) and
         * voluntary Stripe support (`BetterModelSupportCard`) follow grade details.
         * Instant “typing only” path skips the support card.
         */}
        {feedbackSlot || !isInstantGrade ? (
          <div className="space-y-3">
            {feedbackSlot}
            {!isInstantGrade ? <BetterModelSupportCard /> : null}
          </div>
        ) : null}

        {/* Diagnostic fields (AI transcription, matched rubric clause,
            model confidence) — team-facing, hidden from students by
            default per audit #26: they are designed for prompt-quality
            monitoring, not for student value. Toggled via the
            NEXT_PUBLIC_SHOW_DIAG_FIELDS env var so dev/debug builds can
            still see them. When the thumbs-down feedback loop (PR-I)
            lands, the transcription will also be revealed contextually
            for students who signal "źle odczytał pismo". */}
        {process.env.NEXT_PUBLIC_SHOW_DIAG_FIELDS === "true" ? (
          <>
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
          </>
        ) : null}

        {/* A-017 — "Podobny temat" similar-task card. Uses the Elo-adaptive
            selection from lib/task-selection.ts (selectNextTask). The chip
            flips to "Słabe miejsce" when the suggestion is a retry-for-lower-
            mastery sub_tag (weak-spot path) vs "Podobny temat" for the
            level-matched exploration path. Hidden gracefully when there's
            no next task (all-done edge case). */}
        {/* For instant-grade: hide SimilarTaskCard — bad tone uses "Spróbuj ponownie",
            ok tone uses a dedicated "Następne zadanie" primary CTA below. */}
        {nextTaskId && nextTaskItem && !isInstantGrade ? (
          <SimilarTaskCard
            nextTask={nextTaskItem}
            nextTaskId={nextTaskId}
            isWeakSpot={nextTaskIsWeakSpot}
            buildSolveHref={buildSolveHref}
          />
        ) : null}

        {/* Actions — all CTAs min-h-11 for 44px tap targets.
            For instant-grade: no sequential nav, primary CTA varies by tone. */}
        <div className="flex flex-col gap-2 pt-2">
          {!isInstantGrade ? (
            <SequentialTaskNav
              buildSolveHref={buildSolveHref}
              nextTask={sequentialNext}
              prevTask={sequentialPrev}
            />
          ) : null}

          {showInstantOkUI ? (
            <Link
              href={nextTaskId ? buildSolveHref(nextTaskId) : "/trening"}
              className="inline-flex w-full min-h-11 items-center justify-center gap-1.5 rounded-sm bg-accent px-5 text-sm font-semibold text-white hover:brightness-105"
            >
              Następne zadanie
              <ArrowRightIcon width={16} height={16} />
            </Link>
          ) : showInstantBadUI ? (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex w-full min-h-11 items-center justify-center rounded-sm bg-accent px-5 text-sm font-semibold text-white hover:brightness-105"
            >
              Spróbuj ponownie
            </button>
          ) : (
            <button
              className="inline-flex w-full min-h-11 items-center justify-center rounded-sm border border-border bg-surface py-3 text-sm text-ink-muted hover:bg-chip"
              style={{
                transition: "background-color var(--motion-fast) ease-out",
              }}
              onClick={onRetry}
              type="button"
            >
              {hasPhotoContext ? "Rozwiąż jeszcze raz — nowe zdjęcie" : "Spróbuj ponownie"}
            </button>
          )}

          {isInstantGrade ? (
            <button
              type="button"
              onClick={() => setTaskDetailsOpen(true)}
              className="inline-flex w-full min-h-11 items-center justify-center rounded-sm border border-border bg-surface text-sm text-ink hover:bg-chip"
              style={{ transition: "background-color var(--motion-fast) ease-out" }}
            >
              Szczegóły zadania
            </button>
          ) : (
            <Link
              href={`/task/${task.id}`}
              className="inline-flex w-full min-h-11 items-center justify-center rounded-sm py-2 text-sm text-ink-subtle hover:text-ink-muted"
              style={{ transition: "color var(--motion-fast) ease-out" }}
            >
              Szczegóły zadania
            </Link>
          )}
        </div>

        <TaskDetailsModal
          task={task}
          open={taskDetailsOpen}
          onClose={() => setTaskDetailsOpen(false)}
        />
      </div>
      <style>{`
        @keyframes score-in {
          from { opacity: 0; transform: scale(0.94) }
          to { opacity: 1; transform: scale(1) }
        }
        @media (prefers-reduced-motion: reduce) {
          [style*="score-in"] { animation: none !important }
        }
      `}</style>
    </div>
  );
}

// A-017 — similar-task suggestion card on the result screen.
// Matches the handoff "Podobny temat" / "Słabe miejsce" chip + serif title
// excerpt + "Zadanie X · YEAR LEVEL" + difficulty chip + "Zaczynamy →" CTA.
// Source of the suggestion: `selectNextTask` from lib/task-selection.ts.
function SimilarTaskCard({
  nextTask,
  nextTaskId,
  isWeakSpot,
  buildSolveHref,
}: {
  nextTask: TaskListItem;
  nextTaskId: string;
  isWeakSpot: boolean;
  buildSolveHref: (taskId: string) => string;
}) {
  return (
    <div>
      <div className="text-[11px] uppercase tracking-[0.08em] text-ink-subtle">
        Następne zadanie — wybrane dla Ciebie
      </div>
      <Link
        href={buildSolveHref(nextTaskId)}
        className="mt-2 block rounded-md border border-border bg-surface p-4 hover:bg-chip"
        style={{ transition: "background-color var(--motion-fast) ease-out" }}
      >
        <div className="flex flex-wrap items-center gap-1.5">
          {isWeakSpot ? (
            <Chip
              variant="accent"
              size="sm"
              leadingIcon={<SparkIcon width={10} height={10} />}
            >
              Słabe miejsce
            </Chip>
          ) : (
            <Chip variant="accent" size="sm">
              Podobny temat
            </Chip>
          )}
          <Chip variant="neutral" size="sm">
            {nextTask.max_points} pkt
          </Chip>
          <Chip variant="neutral" size="sm">
            {difficultyLabel(nextTask)}
          </Chip>
        </div>
        <h3 className="mt-2 font-serif text-base leading-snug text-ink text-pretty line-clamp-2">
          {nextTask.title}
        </h3>
        <div className="mt-2 flex items-center justify-end text-xs text-ink-subtle">
          <span className="inline-flex items-center gap-1 font-medium text-accent-ink">
            Zaczynamy
            <ArrowRightIcon width={12} height={12} />
          </span>
        </div>
      </Link>
    </div>
  );
}

/**
 * CriterionRow — one criterion from the CKE rubric.
 *
 * Per audit #24 (verbosity): converted to a `<details>` accordion when the
 * criterion carries an LLM `explanation`. Collapsed view shows icon +
 * criterion title + points (everything a student needs at a glance);
 * expanded view reveals the LLM rationale (which often echoes the title
 * and was the main source of "5 razy powtarzana" verbosity). When no
 * explanation exists, falls back to a plain row so nothing suggests more
 * content is hiding.
 */
function CriterionRow({
  criterion,
  index,
}: {
  criterion: GradeCriterion;
  index: number;
}) {
  const hasPoints = typeof criterion.points === "number";
  const passed = hasPoints && (criterion.points ?? 0) > 0;
  const hasExplanation = Boolean(criterion.explanation);
  const icon: ReactNode = passed ? (
    <CheckIcon width={12} height={12} />
  ) : hasPoints ? (
    <CloseIcon width={12} height={12} />
  ) : null;

  const animationStyle = {
    animation: `slideIn .3s ease-out ${index * 0.12}s both`,
  };

  const statusIcon = hasPoints ? (
    <span
      aria-hidden="true"
      className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-white"
      style={{
        background: passed ? "var(--color-ok)" : "var(--color-bad)",
      }}
    >
      {icon}
    </span>
  ) : null;

  const titleNode = (
    <div className="min-w-0 flex-1 text-sm text-ink">
      {criterion.criterion ?? "Kryterium"}
    </div>
  );

  const pointsNode = hasPoints ? (
    <span
      className={`shrink-0 text-sm font-semibold tabular-nums ${
        passed ? "text-ok" : "text-bad"
      }`}
    >
      {criterion.points} pkt
    </span>
  ) : null;

  const animationCss = (
    <style>{`
      @keyframes slideIn {
        from { opacity: 0; transform: translateY(4px) }
        to { opacity: 1; transform: translateY(0) }
      }
      @media (prefers-reduced-motion: reduce) {
        [style*="slideIn"] { animation: none !important }
      }
    `}</style>
  );

  if (!hasExplanation) {
    return (
      <div
        className="flex items-start gap-3 rounded-sm bg-chip px-3 py-2.5"
        style={animationStyle}
      >
        {statusIcon}
        {titleNode}
        {pointsNode}
        {animationCss}
      </div>
    );
  }

  return (
    <details className="group rounded-sm bg-chip" style={animationStyle}>
      <summary className="flex min-h-11 cursor-pointer list-none items-start gap-3 px-3 py-2.5 hover:bg-ground-2">
        {statusIcon}
        {titleNode}
        {pointsNode}
        <span
          aria-hidden="true"
          className="ml-1 mt-1 shrink-0 text-[10px] text-ink-subtle transition-transform group-open:rotate-90"
        >
          ▶
        </span>
      </summary>
      <p className="border-t border-border px-3 py-2.5 text-xs leading-relaxed text-ink-subtle">
        <MathText text={criterion.explanation ?? ""} />
      </p>
      {animationCss}
    </details>
  );
}
