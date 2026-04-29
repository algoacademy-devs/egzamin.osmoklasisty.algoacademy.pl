"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  saveAttempt,
  type SelfGradeResult,
  type StoredAttempt,
} from "@/lib/attempts";
import {
  getInstantThreeDigitAcceptedAnswers,
  instantThreeDigitSummary,
} from "@/lib/instant-three-digit-answer";
import {
  formatTfKeyForSummary,
  parseInstantTfAnswerVersions,
} from "@/lib/instant-tf-answer";
import type { NormalizedGradeResult } from "@/lib/grade-result-normalize";
import type { Task } from "@/lib/types";
import type { FeedTaskItem } from "@/lib/feed/feed-task";
import {
  getResult,
  saveResult,
  type FeedResultSource,
} from "@/lib/feed/feed-storage";
import {
  bgClear,
  bgGetState,
  bgRetry,
  bgSubmit,
  bgSubscribe,
  bgCancel,
  type BgGradeQuotaReason,
  type BgGradeState,
} from "@/lib/feed/use-background-grading";
import { FeedInputAbcd } from "./feed-card-input-abcd";
import { FeedInputTf } from "./feed-card-input-tf";
import { FeedInputThreeDigit } from "./feed-card-input-three-digit";
import { FeedCardInputSelfGrade } from "./feed-card-input-self-grade";
import { FeedCardInputPhoto } from "./feed-card-input-photo";
import { FeedCardGradingBg } from "./feed-card-grading-bg";
import { FeedCardResult } from "./feed-card-result";
import { FeedCardResultDetails } from "./feed-card-result-details";

export type FeedGradePhase =
  | "intro"
  | "capture"
  | "grading-bg"
  | "self-grade"
  | "result"
  | "result-details";

export interface FeedCardGraderProps {
  task: FeedTaskItem;
  /**
   * Logged-in user id from the SSO cookie, or null for anon. Anon
   * triggering the AI photo flow opens RegistrationPromptModal
   * instead of the file picker (Q5 [HUMAN] 2026-04-28). Self-grade
   * works for anon — it's purely client-side, no API quota.
   */
  userId: string | null;
  /**
   * Whether this card may rehydrate a stored grade result from
   * localStorage on mount. Endless feed (`/trening`) passes `false`
   * for Elo-picked entries so re-picks don't surface stale "Błąd…"
   * suche info — only URL-base + HISTORY_PREFILL items keep the
   * stored result ([HUMAN] 2026-04-29). Defaults to `true` so
   * /zadania (finite list) behaviour is unchanged.
   */
  allowRestore?: boolean;
  onSolved?: (opts: { isMax: boolean }) => void;
  onAdvance?: () => void;
  /**
   * Bubble the grader's phase up so the shell can hide things that
   * compete for screen space during active grading (right-rail
   * Save/Skip/Share buttons during self-grade especially). Emitted
   * on every phase transition.
   */
  onPhaseChange?: (phase: FeedGradePhase) => void;
}

function newAttemptId(taskId: string): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${taskId}-${Date.now()}`;
}

// Storage `source` distinguishes attempts in history (instant=closed-form
// auto-grade, self=user judged from rubric, ai=photo→LLM). FeedResultSource
// uses "self-grade" / "ai-photo"; StoredAttempt.source uses "self" / "ai".
// Map between them at the boundary.
const ATTEMPT_SOURCE: Record<FeedResultSource, "instant" | "self" | "ai"> = {
  instant: "instant",
  "self-grade": "self",
  "ai-photo": "ai",
};

function buildAttempt(
  task: FeedTaskItem,
  result: NormalizedGradeResult,
  source: FeedResultSource,
  selfRaw: SelfGradeResult | null,
): StoredAttempt {
  return {
    id: newAttemptId(task.id),
    taskId: task.id,
    taskNumber: task.number,
    taskTitle: task.title,
    sourceYear: task.source_year,
    sourceLevel: task.source_level,
    fileName: "",
    fileSize: 0,
    createdAt: new Date().toISOString(),
    source: ATTEMPT_SOURCE[source],
    // For "self" the canonical attempt result is the SelfGradeResult shape
    // (matches solve/self-grade history). For other sources we store the
    // full normalized result.
    result: selfRaw ?? result,
  };
}

function persist(
  task: FeedTaskItem,
  result: NormalizedGradeResult,
  source: FeedResultSource,
  selfRaw: SelfGradeResult | null = null,
): void {
  saveAttempt(buildAttempt(task, result, source, selfRaw));
  saveResult({
    taskId: task.id,
    result,
    source,
    savedAt: Date.now(),
  });
}

function isMaxResult(result: NormalizedGradeResult): boolean {
  const max = result.maxPoints ?? 0;
  if (max <= 0) return false;
  return (result.pointsAwarded ?? 0) >= max;
}

export function FeedCardGrader({
  task,
  userId,
  allowRestore = true,
  onSolved,
  onAdvance,
  onPhaseChange,
}: FeedCardGraderProps) {
  // Always start with "intro" on both server and client so SSR HTML matches
  // the initial client render (no hydration mismatch). A useEffect below
  // restores any stored result from localStorage after hydration.
  const [phase, setPhase] = useState<FeedGradePhase>("intro");
  const [result, setResult] = useState<NormalizedGradeResult | null>(null);
  // Tracks the provenance of the currently displayed result so the result
  // UI can offer "Oceń samodzielnie" only on AI-graded cards (rubric-based
  // override) and not on instant / already-self-graded results where it
  // would be redundant.
  const [resultSource, setResultSource] = useState<FeedResultSource | null>(
    null,
  );

  // Post-hydration restore: read localStorage after mount so SSR and the
  // initial client render agree on "intro", then immediately correct if
  // there's a stored result or a pending BG grade for this task.
  // Guarded by `allowRestore` — endless mode passes `false` for
  // Elo-picked entries so stale results don't reappear; URL-base +
  // HISTORY_PREFILL items still rehydrate (scroll-back territory).
  // BG-pending check is unconditional: an in-flight ai-photo grade
  // belongs to the current session regardless of how the card got here.
  // there's a stored result or a pending BG grade for this task. The
  // setState-in-effect lint rule false-positives here — this IS the
  // legitimate "subscribe to external state on mount" pattern.
  /* eslint-disable react-hooks/set-state-in-effect, react-hooks/exhaustive-deps */
  useEffect(() => {
    if (allowRestore) {
      const stored = getResult(task.id);
      if (stored) {
        setResult(stored.result);
        setResultSource(stored.source);
        setPhase("result");
        return;
      }
    }
    const bg = bgGetState(task.id);
    if (bg?.status === "pending") {
      setPhase("grading-bg");
    }
  }, [task.id]);
  /* eslint-enable react-hooks/set-state-in-effect, react-hooks/exhaustive-deps */
  // Q12 [HUMAN] one-shot confetti. Toggled true alongside setResult on
  // THIS mount's grading action. Defaults false, so swipe-back (which fully
  // remounts the grader — feed-shell keys the card on task id) lands on a
  // stored result with no confetti. State, not ref, because lint forbids
  // ref reads during render and the result component needs the value at
  // render time.
  const [freshResult, setFreshResult] = useState<boolean>(false);
  const [bgError, setBgError] = useState<{
    message: string;
    quotaExceeded: boolean;
    quotaReason: BgGradeQuotaReason | null;
    needsAuth: boolean;
    loginUrl?: string;
  } | null>(null);

  // Bubble phase up so the shell can hide things that compete for screen
  // space during interactive grading (right-rail icons in particular).
  useEffect(() => {
    onPhaseChange?.(phase);
  }, [phase, onPhaseChange]);
  // Pre-picked file from the intro AI button. Click intro → opens the
  // OS camera/picker directly, on file pick we drop into capture phase
  // with the file already loaded (preview + send, no extra tap to pick).
  const [pickedPhoto, setPickedPhoto] = useState<File | null>(null);
  const introFileInputRef = useRef<HTMLInputElement>(null);
  // Anon path: no upfront modal ([HUMAN] 2026-04-29: "ten modal nie
  // powinien byc jak ktos jest na ekranie"). Anon clicks fall through
  // to /api/grade which returns 401; the BG hook surfaces it as an
  // error and the result-error branch renders a Zaloguj się CTA.
  // userId is still passed in so the error UI can detect the no-auth
  // case before retry.
  void userId;

  function handleIntroFilePick(
    event: React.ChangeEvent<HTMLInputElement>,
  ): void {
    const f = event.target.files?.[0] ?? null;
    // Reset so re-picking the same file fires another change event.
    if (introFileInputRef.current) introFileInputRef.current.value = "";
    if (!f) return;
    setPickedPhoto(f);
    setPhase("capture");
  }

  // Re-attach to module-singleton BG store when this card mounts (swipe-back
  // to a task we previously submitted, or HMR). Subscribes to state events
  // so the card transitions intro→grading-bg→result/error in lockstep with
  // the in-flight fetch, even if it started in a different mount.
  useEffect(() => {
    const handleEvent = (state: BgGradeState) => {
      if (state.status === "pending") {
        setPhase("grading-bg");
        setBgError(null);
      } else if (state.status === "done" && state.result) {
        setFreshResult(true);
        setResult(state.result);
        setResultSource("ai-photo");
        setPhase("result");
        setBgError(null);
        onSolved?.({ isMax: isMaxResult(state.result) });
      } else if (state.status === "error") {
        if (state.error === "cancelled") {
          setPhase("intro");
          setBgError(null);
          return;
        }
        setPhase("result");
        setBgError({
          message: state.error ?? "Błąd przy ocenianiu.",
          quotaExceeded: Boolean(state.quotaExceeded),
          quotaReason: state.quotaReason ?? null,
          needsAuth: Boolean(state.needsAuth),
          loginUrl: state.loginUrl,
        });
      }
    };

    const unsubscribe = bgSubscribe((event) => {
      if (event.taskId !== task.id) return;
      handleEvent(event.state);
    });

    // On mount, sync to whatever the store already has for this task
    // (covers swipe-back where the fetch finished while we were elsewhere).
    const current = bgGetState(task.id);
    if (current) handleEvent(current);

    return unsubscribe;
  }, [task.id, onSolved]);

  const maybeTfVersions = useMemo((): string[] | null => {
    if (task.task_type !== "closed_tf" || task.max_points !== 1) return null;
    return parseInstantTfAnswerVersions(task.answer_key);
  }, [task.task_type, task.max_points, task.answer_key]);

  const isInstantTf = maybeTfVersions !== null;

  const isInstantAbcd =
    task.task_type === "closed_abcd" && task.max_points === 1;

  const threeDigitAccepted = useMemo(() => {
    return getInstantThreeDigitAcceptedAnswers({
      id: task.id,
      answer_key: task.answer_key,
    } as Task);
  }, [task.id, task.answer_key]);

  const isInstantThreeDigit = threeDigitAccepted !== null;

  const handleAbcd = useCallback(
    (letter: string) => {
      // Multi-version PP arkusze ship a single answer_key string like
      // "D / C" — one letter per exam wersja. The feed has no version
      // picker (would add a tap on every multi-version card), so we
      // canonicalize to the first version's letter — same convention as
      // /solve (selectedVersion pinned to 0 for ABCD) and /rozwiazania
      // (`firstVersion()` in attempt-analysis-client.tsx). Without this
      // the comparison was "A" === "D / C" → always wrong, and the
      // result card displayed the raw "D / C" string instead of a
      // single letter ([HUMAN] 2026-04-28).
      const effectiveKey =
        task.answer_key.split(" / ")[0]?.trim().toUpperCase() ??
        task.answer_key.trim().toUpperCase();
      const correct = letter === effectiveKey;
      const normalized: NormalizedGradeResult = {
        pointsAwarded: correct ? 1 : 0,
        maxPoints: 1,
        needHumanReview: false,
        summary: correct
          ? `Prawidłowa odpowiedź: ${effectiveKey}.`
          : `Błąd — prawidłowa odpowiedź to ${effectiveKey}.`,
        selectedAnswer: letter,
        correctAnswer: effectiveKey,
        mistakesFound: [],
        strengths: [],
        criteria: [],
        raw: {
          points_awarded: correct ? 1 : 0,
          max_points: 1,
          selected_answer: letter,
          correct_answer: effectiveKey,
          instant_kind: "closed_abcd",
        },
      };
      persist(task, normalized, "instant", null);
      setFreshResult(true);
      setResult(normalized);
      setResultSource("instant");
      setPhase("result");
      onSolved?.({ isMax: isMaxResult(normalized) });
    },
    [onSolved, task],
  );

  const handleTf = useCallback(
    (chosen: string, effectiveKey: string) => {
      const correct = chosen === effectiveKey;
      const normalized: NormalizedGradeResult = {
        pointsAwarded: correct ? 1 : 0,
        maxPoints: 1,
        needHumanReview: false,
        summary: correct
          ? `Prawidłowa odpowiedź: ${formatTfKeyForSummary(effectiveKey)}.`
          : `Błąd — poprawna kolejność: ${formatTfKeyForSummary(effectiveKey)}. Twoja odpowiedź: ${formatTfKeyForSummary(chosen)}.`,
        selectedAnswer: chosen,
        correctAnswer: effectiveKey,
        mistakesFound: [],
        strengths: [],
        criteria: [],
        raw: {
          points_awarded: correct ? 1 : 0,
          max_points: 1,
          selected_answer: chosen,
          selected_tf: chosen,
          correct_answer: effectiveKey,
          correct_tf: effectiveKey,
          instant_kind: "closed_tf",
        },
      };
      persist(task, normalized, "instant", null);
      setFreshResult(true);
      setResult(normalized);
      setResultSource("instant");
      setPhase("result");
      onSolved?.({ isMax: isMaxResult(normalized) });
    },
    [onSolved, task],
  );

  // Self-grade — user picks 0..max from chips after reading the rubric.
  // Mirrors solve-task-shell.handleSelfGradeSubmit (forbidden to modify so
  // we duplicate intentionally — Q3 [HUMAN] inline self-grade in card).
  const handleSelfGrade = useCallback(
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
      persist(task, normalized, "self-grade", selfResult);
      setFreshResult(true);
      setResult(normalized);
      setResultSource("self-grade");
      setPhase("result");
      onSolved?.({ isMax: isMaxResult(normalized) });
    },
    [onSolved, task],
  );

  const handleThreeDigit = useCallback(
    (digits: string) => {
      if (!threeDigitAccepted) return;
      const correct = threeDigitAccepted.includes(digits);
      const correctAnswer = threeDigitAccepted[0] ?? task.answer_key;
      const normalized: NormalizedGradeResult = {
        pointsAwarded: correct ? 2 : 0,
        maxPoints: 2,
        needHumanReview: false,
        summary: instantThreeDigitSummary(correct, threeDigitAccepted),
        selectedAnswer: digits,
        correctAnswer,
        mistakesFound: [],
        strengths: [],
        criteria: [],
        raw: {
          points_awarded: correct ? 2 : 0,
          max_points: 2,
          selected_answer: digits,
          // Legacy alias — keep for already-shipped LS/DB rows + older normalizers.
          selected_three_digit: digits,
          correct_answer: correctAnswer,
          instant_kind: "three_digit",
        },
      };
      persist(task, normalized, "instant", null);
      setFreshResult(true);
      setResult(normalized);
      setResultSource("instant");
      setPhase("result");
      onSolved?.({ isMax: isMaxResult(normalized) });
    },
    [onSolved, task, threeDigitAccepted],
  );

  if (phase === "result") {
    // result and resultSource are set together in every code path that flips
    // phase → "result" (handleAbcd / handleTf / handleThreeDigit /
    // handleSelfGrade / BG-grading subscribe / hydration restore), so the
    // pair-narrowing here just keeps TS honest about FeedCardResult's
    // required `source` prop.
    if (result && resultSource) {
      return (
        <FeedCardResult
          result={result}
          source={resultSource}
          onContinue={onAdvance}
          isFresh={freshResult}
          hideNavButtons={
            resultSource === "instant" || resultSource === "self-grade"
          }
          onShowDetails={
            resultSource === "ai-photo"
              ? () => setPhase("result-details")
              : undefined
          }
          onSelfGrade={
            resultSource === "ai-photo"
              ? () => {
                  bgClear(task.id);
                  setBgError(null);
                  setPhase("self-grade");
                }
              : undefined
          }
          onRetry={
            resultSource !== "instant"
              ? () => {
                  bgClear(task.id);
                  setResult(null);
                  setResultSource(null);
                  setFreshResult(false);
                  setPhase("intro");
                }
              : undefined
          }
        />
      );
    }
    if (bgError) {
      // Route by quotaReason (ADR 0011) for distinct copy + CTAs per cap.
      // needsAuth (401) takes precedence — session expired is not a quota
      // story even if status overlaps.
      const primaryAccentCls =
        "inline-flex items-center justify-center rounded-pill bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink-on-solid hover:bg-accent-dark";
      const secondarySurfaceCls =
        "inline-flex items-center justify-center gap-2 rounded-pill border border-border bg-surface px-4 py-2.5 text-sm font-semibold text-ink-muted hover:text-ink";

      if (bgError.needsAuth) {
        return (
          <div className="flex flex-col gap-3 px-5 pb-5 sm:px-8">
            <div className="rounded-sm border border-border bg-chip px-3 py-2 text-sm text-ink">
              Zaloguj się, żeby dostać ocenę.
            </div>
            <a
              href={bgError.loginUrl ?? "/auth/login"}
              className={primaryAccentCls}
            >
              Zaloguj się
            </a>
          </div>
        );
      }

      if (bgError.quotaReason === "anon") {
        return (
          <div className="flex flex-col gap-3 px-5 pb-5 sm:px-8">
            <div className="rounded-sm border border-border bg-chip px-3 py-2 text-sm text-ink">
              {bgError.message}
            </div>
            <a
              href={bgError.loginUrl ?? "/auth/login"}
              className={primaryAccentCls}
            >
              Zaloguj się
            </a>
            <button
              type="button"
              onClick={() => {
                bgClear(task.id);
                setBgError(null);
                setPhase("self-grade");
              }}
              className={secondarySurfaceCls}
            >
              <span aria-hidden="true">✏️</span> Oceń samodzielnie
            </button>
          </div>
        );
      }

      if (bgError.quotaReason === "per_minute") {
        return (
          <div className="flex flex-col gap-3 px-5 pb-5 sm:px-8">
            <div className="rounded-sm border border-border bg-chip px-3 py-2 text-sm text-ink">
              {bgError.message}
            </div>
            <button
              type="button"
              onClick={() => {
                setBgError(null);
                bgRetry(task.id);
              }}
              className={primaryAccentCls}
            >
              Spróbuj ponownie
            </button>
            <button
              type="button"
              onClick={() => {
                bgClear(task.id);
                setBgError(null);
                setPhase("self-grade");
              }}
              className={secondarySurfaceCls}
            >
              <span aria-hidden="true">✏️</span> Oceń samodzielnie
            </button>
          </div>
        );
      }

      if (bgError.quotaReason === "per_task_count") {
        return (
          <div className="flex flex-col gap-3 px-5 pb-5 sm:px-8">
            <div className="rounded-sm border border-border bg-chip px-3 py-2 text-sm text-ink">
              {bgError.message}
            </div>
            <button
              type="button"
              onClick={() => {
                bgClear(task.id);
                setBgError(null);
                setPhase("self-grade");
              }}
              className={primaryAccentCls}
            >
              <span aria-hidden="true">✏️</span> Oceń samodzielnie
            </button>
            {onAdvance && (
              <button
                type="button"
                onClick={() => {
                  bgClear(task.id);
                  setBgError(null);
                  onAdvance();
                }}
                className={secondarySurfaceCls}
              >
                Następne zadanie
              </button>
            )}
          </div>
        );
      }

      if (bgError.quotaReason === "per_task_max") {
        return (
          <div className="flex flex-col gap-3 px-5 pb-5 sm:px-8">
            <div className="rounded-sm border border-border bg-chip px-3 py-2 text-sm text-ink">
              {bgError.message}
            </div>
            {onAdvance && (
              <button
                type="button"
                onClick={() => {
                  bgClear(task.id);
                  setBgError(null);
                  onAdvance();
                }}
                className={primaryAccentCls}
              >
                Następne zadanie
              </button>
            )}
          </div>
        );
      }

      // Generic non-quota error (network, 5xx, parse) — retry button.
      return (
        <div className="flex flex-col gap-3 px-5 pb-5 sm:px-8">
          <div className="rounded-sm border border-border bg-chip px-3 py-2 text-sm text-ink">
            Ocena nie doszła: {bgError.message}
          </div>
          <button
            type="button"
            onClick={() => {
              setBgError(null);
              bgRetry(task.id);
            }}
            className={primaryAccentCls}
          >
            Spróbuj ponownie
          </button>
        </div>
      );
    }
  }

  if (phase === "result-details" && result) {
    // Entry path: a button rendered inside FeedCardResult, which only
    // renders when result + resultSource are both set. The narrow here
    // is just for TS — if state somehow desyncs we render nothing and
    // rely on the user to swipe.
    return (
      <FeedCardResultDetails
        result={result}
        onClose={() => setPhase("result")}
      />
    );
  }

  if (phase === "grading-bg") {
    return (
      <FeedCardGradingBg
        onCancel={() => {
          bgCancel(task.id);
          // bgCancel triggers the AbortError path which emits an event
          // that flips us back to intro; the click handler is fire-and-
          // forget here.
        }}
      />
    );
  }

  if (phase === "capture") {
    return (
      <FeedCardInputPhoto
        taskId={task.id}
        initialFile={pickedPhoto}
        onSubmit={(formData) => {
          bgSubmit(task.id, formData);
          // The subscribe effect will flip us to grading-bg when the
          // store emits its first pending event, but flip preemptively
          // to avoid a one-render flash of intro.
          setPhase("grading-bg");
          setPickedPhoto(null);
        }}
        onCancel={() => {
          setPickedPhoto(null);
          setPhase("intro");
        }}
      />
    );
  }

  if (phase === "self-grade") {
    return (
      <FeedCardInputSelfGrade
        taskId={task.id}
        onSubmit={handleSelfGrade}
        onCancel={() => setPhase("intro")}
      />
    );
  }

  if (isInstantTf && maybeTfVersions) {
    return <FeedInputTf answerVersions={maybeTfVersions} onSubmit={handleTf} />;
  }

  if (isInstantAbcd) {
    return <FeedInputAbcd onSelect={handleAbcd} />;
  }

  if (isInstantThreeDigit) {
    return <FeedInputThreeDigit onSubmit={handleThreeDigit} />;
  }

  // Open task intro — Q3 [HUMAN] 2026-04-28: two buttons inline. Both flow
  // stays in the feed (no link-out) per explicit [HUMAN] 2026-04-29 ("to
  // mialo byc od razu submission zdjecia ... a nie przenoszenie na widok
  // training"). Anon gating (Q5) lives in Commit 5 follow-up; for now,
  // unauth users hit the same flow and the API route returns 401 which
  // the BG store surfaces as a regular error.
  return (
    <div className="flex flex-col items-stretch gap-2.5 px-5 pb-5 sm:px-8">
      <p className="text-xs text-ink-muted">
        Rozwiąż na kartce i oceń.
      </p>
      <input
        ref={introFileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleIntroFilePick}
        className="hidden"
      />
      <button
        type="button"
        onClick={() => introFileInputRef.current?.click()}
        className="inline-flex items-center justify-center gap-2 rounded-pill bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink-on-solid hover:bg-accent-dark"
      >
        <span aria-hidden="true">📷</span> Sprawdź z AI
      </button>
      <button
        type="button"
        onClick={() => setPhase("self-grade")}
        className="inline-flex items-center justify-center gap-2 rounded-pill border border-border bg-surface px-4 py-2.5 text-sm font-semibold text-ink-muted hover:text-ink"
      >
        <span aria-hidden="true">✏️</span> Oceń samodzielnie
      </button>
    </div>
  );
}

export default FeedCardGrader;
