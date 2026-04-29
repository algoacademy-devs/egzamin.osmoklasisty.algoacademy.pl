"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { type StoredAttempt } from "@/lib/attempts";
import { normalizeGradeResult } from "@/lib/grade-result-normalize";
import { extractScore } from "@/lib/score";
import { levelLabel } from "@/lib/task-presentation";
import { AttemptSourceBadge } from "@/components/ui/attempt-source-badge";
import { CkeZasadyLink } from "@/components/ui/cke-zasady-link";
import { ArkuszTaskStemImage } from "@/components/task-image/arkusz-task-stem-image";
import { TaskDetailsModal } from "@/components/solve/task-details-modal";
import { MathText } from "@/components/math-text";
import { getInstantThreeDigitAcceptedAnswers } from "@/lib/instant-three-digit-answer";
import type { DifficultyClass, Task } from "@/lib/types";

// ── Helpers ──────────────────────────────────────────────────────────────────

function toneBg(pct: number | undefined): string {
  if (pct === undefined) return "bg-surface border-border";
  if (pct >= 80) return "bg-ok-soft/20 border-ok";
  if (pct >= 40) return "bg-warn-soft/20 border-warn";
  return "bg-bad-soft/20 border-bad";
}

function toneText(pct: number | undefined): string {
  if (pct === undefined) return "text-ink";
  if (pct >= 80) return "text-ok";
  if (pct >= 40) return "text-warn";
  return "text-bad";
}

// ── Sections ─────────────────────────────────────────────────────────────────

function formatThreeDigit(s: string): string {
  if (s.length !== 3) return s;
  return `(${s[0]}, ${s[1]}, ${s[2]})`;
}

function ClosedAnswerSection({
  selectedAnswer,
  correctAnswer,
  taskType,
  threeDigitAnswers,
}: {
  selectedAnswer: string | undefined;
  correctAnswer: string;
  taskType: string;
  threeDigitAnswers?: readonly string[];
}) {
  const isTf = taskType === "closed_tf";
  const isMultiThreeDigit = threeDigitAnswers && threeDigitAnswers.length > 1;

  // CKE answer keys for multi-version PP arkusze are stored as a single string
  // separated by "/" — e.g. "D / A" or "PFP / FPP" — one entry per exam version.
  // We don't track which version the student got, so display only the first.
  function firstVersion(s: string): string {
    const head = s.split("/")[0];
    return head ? head.trim() : "";
  }

  function formatTfSequence(seq: string): string {
    return firstVersion(seq)
      .toUpperCase()
      .split("")
      .map((c) => (c === "P" ? "Prawda" : "Fałsz"))
      .join(" / ");
  }

  const displaySelected = firstVersion(selectedAnswer ?? "").toUpperCase();
  const displayCorrect = firstVersion(correctAnswer).toUpperCase();
  const isCorrect = isMultiThreeDigit
    ? (selectedAnswer ? threeDigitAnswers.includes(selectedAnswer) : false)
    : displaySelected.length > 0 && displaySelected === displayCorrect;
  const userTone = selectedAnswer
    ? isCorrect
      ? "text-ok"
      : "text-bad"
    : "text-ink";

  const correctDisplay = isMultiThreeDigit
    ? threeDigitAnswers.map(formatThreeDigit).join(" albo ")
    : isTf
      ? formatTfSequence(correctAnswer)
      : displayCorrect;

  return (
    <div className="rounded-sm border border-border bg-surface px-4 py-4 space-y-2">
      <dl className="space-y-2">
        {selectedAnswer ? (
          <div className="flex items-baseline gap-3">
            <dt className="w-56 shrink-0 font-serif text-lg text-ink">
              Twoja odpowiedź:
            </dt>
            <dd className={`text-sm font-medium tabular-nums ${userTone}`}>
              {isTf ? formatTfSequence(selectedAnswer) : displaySelected}
            </dd>
          </div>
        ) : null}

        <div className="flex items-baseline gap-3">
          <dt className="w-56 shrink-0 font-serif text-lg text-ink">
            {"Prawidłowa odpowiedź:"}
          </dt>
          <dd className="text-sm font-medium tabular-nums text-ok">
            {correctDisplay}
          </dd>
        </div>
      </dl>
    </div>
  );
}

function PhotoSection({
  photoDataUrl,
  extractedSolution,
  isLoadingPhoto,
}: {
  photoDataUrl: string | null;
  extractedSolution: string | undefined;
  isLoadingPhoto: boolean;
}) {
  return (
    <div className="rounded-sm border border-border bg-surface px-4 py-4 space-y-3">
      <h2 className="font-serif text-lg text-ink">Przesłane rozwiązanie</h2>

      {isLoadingPhoto ? (
        <div className="h-12 animate-pulse rounded-sm bg-chip" />
      ) : photoDataUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={photoDataUrl}
          alt="Zdjęcie przesłanego rozwiązania"
          className="max-w-full rounded-sm border border-border"
        />
      ) : extractedSolution ? (
        <div className="space-y-1">
          <p className="text-xs text-ink-muted">Odczytane przez AI</p>
          <p className="whitespace-pre-wrap text-sm text-ink">
            {extractedSolution}
          </p>
        </div>
      ) : (
        <p className="text-sm text-ink-muted">Brak zdjęcia dla tej próby.</p>
      )}
    </div>
  );
}

function AiCommentsSection({
  summary,
  keyMistake,
  mistakesFound,
  strengths,
  criteria,
  scoreRationale,
}: {
  summary: string | undefined;
  keyMistake: string | undefined;
  mistakesFound: string[];
  strengths: string[];
  criteria: { criterion?: string; points?: number; explanation?: string }[];
  scoreRationale: string | undefined;
}) {
  return (
    <div className="rounded-sm border border-border bg-surface px-4 py-4 space-y-4">
      <h2 className="font-serif text-lg text-ink">Komentarz AI</h2>

      {summary ? (
        <div className="space-y-1">
          <p className="text-xs font-medium text-ink-muted">Podsumowanie</p>
          <p className="text-sm text-ink">
            <MathText text={summary} />
          </p>
        </div>
      ) : null}

      {keyMistake ? (
        <div className="space-y-1">
          <p className="text-xs font-medium text-ink-muted">Kluczowy błąd</p>
          <p className="text-sm text-ink">
            <MathText text={keyMistake} />
          </p>
        </div>
      ) : null}

      {criteria.length > 0 ? (
        <div className="space-y-2">
          <p className="text-xs font-medium text-ink-muted">Kryteria oceny</p>
          <ul className="space-y-1.5">
            {criteria.map((c, i) => (
              <li
                key={i}
                className="rounded-sm border border-border bg-chip/40 px-3 py-2 text-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="text-ink">
                    {c.criterion ? <MathText text={c.criterion} /> : "—"}
                  </span>
                  {typeof c.points === "number" ? (
                    <span className="shrink-0 tabular-nums font-medium text-ink">
                      {c.points} pkt
                    </span>
                  ) : null}
                </div>
                {c.explanation ? (
                  <p className="mt-1 text-xs text-ink-muted">
                    <MathText text={c.explanation} />
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {mistakesFound.length > 0 ? (
        <div className="space-y-1">
          <p className="text-xs font-medium text-ink-muted">Błędy</p>
          <ul className="list-disc list-inside space-y-0.5">
            {mistakesFound.map((m, i) => (
              <li key={i} className="text-sm text-ink">
                <MathText text={m} />
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {strengths.length > 0 ? (
        <div className="space-y-1">
          <p className="text-xs font-medium text-ink-muted">Co było dobrze</p>
          <ul className="list-disc list-inside space-y-0.5">
            {strengths.map((s, i) => (
              <li key={i} className="text-sm text-ink">
                <MathText text={s} />
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {scoreRationale ? (
        <div className="space-y-1">
          <p className="text-xs font-medium text-ink-muted">
            Uzasadnienie punktacji
          </p>
          <p className="text-sm text-ink">
            <MathText text={scoreRationale} />
          </p>
        </div>
      ) : null}
    </div>
  );
}

function SelfNoteSection({ note }: { note: string | undefined }) {
  if (!note) return null;
  return (
    <div className="rounded-sm border border-border bg-surface px-4 py-4 space-y-2">
      <h2 className="font-serif text-lg text-ink">Notatka</h2>
      <p className="whitespace-pre-wrap text-sm text-ink">{note}</p>
    </div>
  );
}

function CkeLinkSection({
  task,
}: {
  task: Pick<Task, "pdf_urls" | "arkusz_pdf_page" | "zasady_pdf_page">;
}) {
  const arkuszHref =
    task.arkusz_pdf_page > 0
      ? `${task.pdf_urls.arkusz}#page=${task.arkusz_pdf_page}`
      : task.pdf_urls.arkusz;

  return (
    <div className="rounded-sm border border-border bg-surface px-4 py-4 space-y-2">
      <h2 className="font-serif text-lg text-ink">Źródła CKE</h2>
      <div className="flex flex-col gap-2 sm:flex-row">
        <CkeZasadyLink task={task} />
        <a
          href={arkuszHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-sm border border-border bg-chip px-3 py-2 text-sm font-medium text-ink transition-colors hover:border-border-strong hover:text-ink-muted"
        >
          Arkusz zadań CKE →
        </a>
      </div>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export function AttemptAnalysisClient({
  task,
  attemptId,
}: {
  task: Task & { difficulty_class: DifficultyClass };
  attemptId: string;
}) {
  const [attempt, setAttempt] = useState<StoredAttempt | null | undefined>(
    undefined,
  );

  // undefined = fetch not yet complete; null = fetched, no photo; string = URL
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null | undefined>(
    undefined,
  );

  const [taskDetailsOpen, setTaskDetailsOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/attempts", { cache: "no-store", credentials: "include" })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((rows: StoredAttempt[]) => {
        if (cancelled) return;
        const found = rows.find((a) => a.id === attemptId) ?? null;
        setAttempt(found);
      })
      .catch(() => {
        if (!cancelled) setAttempt(null);
      });
    return () => {
      cancelled = true;
    };
  }, [attemptId]);

  useEffect(() => {
    if (!attempt || attempt.source !== "ai") return;
    let cancelled = false;
    fetch(`/api/attempts/${attemptId}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((data: { photoDataUrl: string | null }) => {
        if (!cancelled) setPhotoDataUrl(data.photoDataUrl);
      })
      .catch(() => {
        if (!cancelled) setPhotoDataUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [attempt, attemptId]);

  const isLoadingPhoto = attempt?.source === "ai" && photoDataUrl === undefined;

  if (!attempt) {
    return (
      <main className="min-h-screen bg-ground px-4 py-5 sm:px-6 sm:py-8">
        <div className="mx-auto max-w-2xl space-y-4">
          <Link
            href="/rozwiazania"
            className="text-xs font-medium text-ink-muted hover:text-ink"
          >
            ← Rozwiązania
          </Link>
          <p className="text-sm text-ink-muted">
            Nie znaleziono tej próby. Mogła zostać usunięta z historii.
          </p>
        </div>
      </main>
    );
  }

  const result = normalizeGradeResult(attempt.result);
  const score = extractScore(attempt);
  const pct =
    score && score.max > 0 ? (score.awarded / score.max) * 100 : undefined;
  const isClosed =
    task.task_type === "closed_abcd" || task.task_type === "closed_tf";
  const isInstant = attempt.source === "instant";
  const isAi = attempt.source === "ai";
  const isSelf = attempt.source === "self";

  // For instant 3-digit: task_type is "open" but source is "instant"
  const isInstantOpen = isInstant && !isClosed;
  const shouldShowAnswerSection =
    Boolean(attempt.userAnswer) || isClosed || isInstantOpen;

  // Prefer the version-specific correct answer stored on the attempt; fall
  // back to task.answer_key (the full multi-version string) only for legacy
  // attempts saved before correct_answer was persisted per-version.
  const threeDigitAnswers = getInstantThreeDigitAcceptedAnswers(task) ?? undefined;
  const correctAnswer =
    result.correctAnswer ||
    task.answer_key ||
    threeDigitAnswers?.[0] ||
    "";

  const selfNote: string | undefined =
    typeof (attempt.result as Record<string, unknown>)?.note === "string"
      ? ((attempt.result as Record<string, unknown>).note as string)
      : undefined;

  return (
    <main className="min-h-screen bg-ground px-4 py-5 sm:px-6 sm:py-8">
      <div className="mx-auto max-w-2xl space-y-4">
        {/* Nav */}
        <nav className="space-y-1">
          <Link
            href="/rozwiazania"
            className="text-xs font-medium text-ink-muted hover:text-ink"
          >
            ← Rozwiązania
          </Link>
        </nav>

        {/* Header card */}
        <div className={`rounded-sm border px-4 py-4 ${toneBg(pct)}`}>
          <div className="space-y-1">
            <div className="flex items-baseline justify-between gap-3">
              <h1 className="font-serif text-xl text-ink leading-snug">
                {levelLabel(task.source_level)} {task.source_year}
              </h1>
              {score ? (
                <span
                  className={`shrink-0 font-serif text-xl tabular-nums leading-snug ${toneText(pct)}`}
                >
                  {score.awarded}/{score.max} pkt
                </span>
              ) : null}
            </div>
            <AttemptSourceBadge source={attempt.source} />
          </div>
        </div>

        {/* Task stem image — sits outside the header card to use full row width
            (no inner padding eating horizontal space). */}
        <ArkuszTaskStemImage task={task} topSpaced={false} />

        {/* Answer section */}
        {shouldShowAnswerSection && (
          <ClosedAnswerSection
            selectedAnswer={attempt.userAnswer ?? result.selectedAnswer}
            correctAnswer={correctAnswer}
            taskType={task.task_type}
            threeDigitAnswers={threeDigitAnswers}
          />
        )}

        {/* Photo / extracted solution (AI-graded open tasks) */}
        {isAi && (
          <PhotoSection
            photoDataUrl={photoDataUrl ?? null}
            extractedSolution={result.extractedSolution}
            isLoadingPhoto={isLoadingPhoto}
          />
        )}

        {/* AI feedback (AI-graded tasks) */}
        {isAi && (
          <AiCommentsSection
            summary={result.summary}
            keyMistake={result.keyMistake}
            mistakesFound={result.mistakesFound}
            strengths={result.strengths}
            criteria={result.criteria}
            scoreRationale={result.scoreRationale}
          />
        )}

        {/* Self-grade note (renders only when the student wrote one) */}
        {isSelf && <SelfNoteSection note={selfNote} />}

        {/* CKE links */}
        <CkeLinkSection task={task} />

        {/* Task detail trigger — same modal + button styling as on /solve/[id] */}
        <button
          type="button"
          onClick={() => setTaskDetailsOpen(true)}
          className="inline-flex w-full min-h-11 items-center justify-center rounded-sm border border-border bg-surface text-sm text-ink hover:bg-chip"
        >
          Szczegóły zadania
        </button>
      </div>

      <TaskDetailsModal
        task={task}
        open={taskDetailsOpen}
        onClose={() => setTaskDetailsOpen(false)}
      />
    </main>
  );
}
