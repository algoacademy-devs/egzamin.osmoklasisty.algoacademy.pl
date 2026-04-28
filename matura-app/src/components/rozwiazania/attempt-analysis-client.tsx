"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  loadAttempts,
  subscribeToAttempts,
  getServerSnapshot,
  type StoredAttempt,
} from "@/lib/attempts";
import { normalizeGradeResult } from "@/lib/grade-result-normalize";
import { extractScore } from "@/lib/score";
import { levelLabel, formatTaskIdentity } from "@/lib/task-presentation";
import { AttemptSourceBadge } from "@/components/ui/attempt-source-badge";
import type { Task } from "@/lib/types";

// ── Helpers ──────────────────────────────────────────────────────────────────

function formatDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat("pl-PL", {
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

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

function ClosedAnswerSection({
  selectedAnswer,
  correctAnswer,
  taskType,
}: {
  selectedAnswer: string | undefined;
  correctAnswer: string;
  taskType: string;
}) {
  const isAbcd = taskType === "closed_abcd";
  const isTf = taskType === "closed_tf";

  function formatTfSequence(seq: string): string {
    return seq
      .toUpperCase()
      .split("")
      .map((c) => (c === "P" ? "Prawda" : "Fałsz"))
      .join(" / ");
  }

  return (
    <div className="rounded-sm border border-border bg-surface px-4 py-4 space-y-3">
      <h2 className="font-serif text-lg text-ink">Twoja odpowiedź</h2>

      <dl className="space-y-2 text-sm">
        {selectedAnswer ? (
          <div className="flex items-baseline gap-3">
            <dt className="w-40 shrink-0 text-ink-muted">Wybrana odpowiedź</dt>
            <dd className="font-medium tabular-nums text-ink">
              {isTf ? formatTfSequence(selectedAnswer) : selectedAnswer.toUpperCase()}
            </dd>
          </div>
        ) : null}

        <div className="flex items-baseline gap-3">
          <dt className="w-40 shrink-0 text-ink-muted">
            {isAbcd ? "Prawidłowa odpowiedź" : isTf ? "Prawidłowa kolejność" : "Prawidłowa odpowiedź"}
          </dt>
          <dd className="font-medium tabular-nums text-ok">
            {isTf ? formatTfSequence(correctAnswer) : correctAnswer.toUpperCase()}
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
          <p className="whitespace-pre-wrap text-sm text-ink">{extractedSolution}</p>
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
          <p className="text-sm text-ink">{summary}</p>
        </div>
      ) : null}

      {keyMistake ? (
        <div className="space-y-1">
          <p className="text-xs font-medium text-ink-muted">Kluczowy błąd</p>
          <p className="text-sm text-ink">{keyMistake}</p>
        </div>
      ) : null}

      {criteria.length > 0 ? (
        <div className="space-y-2">
          <p className="text-xs font-medium text-ink-muted">Kryteria oceny</p>
          <ul className="space-y-1.5">
            {criteria.map((c, i) => (
              <li key={i} className="rounded-sm border border-border bg-chip/40 px-3 py-2 text-sm">
                <div className="flex items-start justify-between gap-3">
                  <span className="text-ink">{c.criterion ?? "—"}</span>
                  {typeof c.points === "number" ? (
                    <span className="shrink-0 tabular-nums font-medium text-ink">
                      {c.points} pkt
                    </span>
                  ) : null}
                </div>
                {c.explanation ? (
                  <p className="mt-1 text-xs text-ink-muted">{c.explanation}</p>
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
                {m}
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
                {s}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {scoreRationale ? (
        <div className="space-y-1">
          <p className="text-xs font-medium text-ink-muted">Uzasadnienie punktacji</p>
          <p className="text-sm text-ink">{scoreRationale}</p>
        </div>
      ) : null}
    </div>
  );
}

function SelfGradeSection({
  pointsAwarded,
  maxPoints,
  note,
}: {
  pointsAwarded: number | undefined;
  maxPoints: number | undefined;
  note: string | undefined;
}) {
  return (
    <div className="rounded-sm border border-border bg-surface px-4 py-4 space-y-3">
      <h2 className="font-serif text-lg text-ink">Samoocena</h2>
      {typeof pointsAwarded === "number" && typeof maxPoints === "number" ? (
        <p className="text-sm text-ink">
          Przyznane punkty:{" "}
          <span className="font-medium tabular-nums">
            {pointsAwarded}/{maxPoints} pkt
          </span>
        </p>
      ) : null}
      {note ? (
        <div className="space-y-1">
          <p className="text-xs font-medium text-ink-muted">Notatka</p>
          <p className="whitespace-pre-wrap text-sm text-ink">{note}</p>
        </div>
      ) : null}
    </div>
  );
}

function RubricSection({ rubric }: { rubric: string }) {
  const [expanded, setExpanded] = useState(false);
  const lines = rubric.split("\n");
  const preview = lines.slice(0, 8).join("\n");
  const hasMore = lines.length > 8;

  return (
    <div className="rounded-sm border border-border bg-surface px-4 py-4 space-y-3">
      <h2 className="font-serif text-lg text-ink">Klucz oceniania</h2>
      <pre className="whitespace-pre-wrap text-xs text-ink-muted font-sans leading-relaxed">
        {expanded ? rubric : preview}
        {!expanded && hasMore ? "…" : null}
      </pre>
      {hasMore ? (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="text-xs font-medium text-accent hover:underline"
        >
          {expanded ? "Zwiń" : "Pokaż pełny klucz"}
        </button>
      ) : null}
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

  const zasadyHref =
    task.zasady_pdf_page && task.zasady_pdf_page > 0
      ? `${task.pdf_urls.zasady}#page=${task.zasady_pdf_page}`
      : task.pdf_urls.zasady;

  return (
    <div className="rounded-sm border border-border bg-surface px-4 py-4 space-y-2">
      <h2 className="font-serif text-lg text-ink">Źródła CKE</h2>
      <div className="flex flex-col gap-2 sm:flex-row">
        <a
          href={zasadyHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-sm border border-border bg-chip px-3 py-2 text-sm font-medium text-ink transition-colors hover:border-border-strong hover:text-ink-muted"
        >
          Schemat oceniania CKE →
        </a>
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
  task: Task;
  attemptId: string;
}) {
  const allAttempts = useSyncExternalStore(
    subscribeToAttempts,
    loadAttempts,
    getServerSnapshot,
  );

  const attempt = useMemo<StoredAttempt | undefined>(
    () => allAttempts.find((a) => a.id === attemptId),
    [allAttempts, attemptId],
  );

  // undefined = fetch not yet complete; null = fetched, no photo; string = URL
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null | undefined>(undefined);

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
          <Link href="/rozwiazania" className="text-xs font-medium text-ink-muted hover:text-ink">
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
  const pct = score && score.max > 0 ? (score.awarded / score.max) * 100 : undefined;
  const isClosed = task.task_type === "closed_abcd" || task.task_type === "closed_tf";
  const isInstant = attempt.source === "instant";
  const isAi = attempt.source === "ai";
  const isSelf = attempt.source === "self";

  // For instant 3-digit: task_type is "open" but source is "instant"
  const isInstantOpen = isInstant && !isClosed;

  const correctAnswer = task.answer_key ?? "";

  const selfNote: string | undefined =
    typeof (attempt.result as Record<string, unknown>)?.note === "string"
      ? ((attempt.result as Record<string, unknown>).note as string)
      : undefined;

  return (
    <main className="min-h-screen bg-ground px-4 py-5 sm:px-6 sm:py-8">
      <div className="mx-auto max-w-2xl space-y-4">
        {/* Nav */}
        <nav className="space-y-1">
          <Link href="/rozwiazania" className="text-xs font-medium text-ink-muted hover:text-ink">
            ← Rozwiązania
          </Link>
        </nav>

        {/* Header card */}
        <div className={`rounded-sm border px-4 py-4 ${toneBg(pct)}`}>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-0.5">
              <p className="text-xs text-ink-muted">
                {levelLabel(task.source_level)} {task.source_year}
              </p>
              <h1 className="font-serif text-xl text-ink leading-snug">
                {formatTaskIdentity(task)}
              </h1>
              <p className="text-xs text-ink-muted line-clamp-2">{task.title}</p>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-col sm:items-end">
              {score ? (
                <span className={`font-serif text-2xl tabular-nums ${toneText(pct)}`}>
                  {score.awarded}/{score.max} pkt
                </span>
              ) : null}
              <div className="flex items-center gap-2">
                <AttemptSourceBadge source={attempt.source} />
                <time className="text-xs tabular-nums text-ink-muted" dateTime={attempt.createdAt}>
                  {formatDate(attempt.createdAt)}
                </time>
              </div>
            </div>
          </div>
        </div>

        {/* Answer section */}
        {(isClosed || isInstantOpen) && (
          <ClosedAnswerSection
            selectedAnswer={result.selectedAnswer}
            correctAnswer={correctAnswer}
            taskType={task.task_type}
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

        {/* Self-grade summary */}
        {isSelf && (
          <SelfGradeSection
            pointsAwarded={result.pointsAwarded}
            maxPoints={result.maxPoints}
            note={selfNote}
          />
        )}

        {/* Rubric */}
        {task.grading_rubric ? <RubricSection rubric={task.grading_rubric} /> : null}

        {/* CKE links */}
        <CkeLinkSection task={task} />

        {/* Task detail link */}
        <div className="pt-1">
          <Link
            href={`/task/${task.id}`}
            className="text-xs font-medium text-ink-muted hover:text-ink"
          >
            Szczegóły zadania →
          </Link>
        </div>
      </div>
    </main>
  );
}
