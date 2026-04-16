import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { TaskDetailActions } from "@/components/task-detail/task-detail-actions";
import { TaskAttempts } from "@/components/task-detail/task-attempts";
import { getAllTaskIds, getTaskById } from "@/lib/tasks";
import {
  difficultyColor,
  difficultyLabel,
  difficultyTo100,
  formatMegaTag,
  formatSolveRate,
  formatSubTag,
  formatTaskType,
} from "@/lib/task-presentation";

export const dynamicParams = false;

export function generateStaticParams() {
  return getAllTaskIds().map((id) => ({ id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const task = getTaskById(id);

  if (!task) {
    return {
      title: "Zadanie nie istnieje",
    };
  }

  return {
    title: `Zadanie ${task.number} • Matura ${task.source_level} ${task.source_year}`,
    description: task.title,
  };
}

export default async function TaskDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const task = getTaskById(id);

  if (!task) {
    notFound();
  }

  const arkuszHref = `${task.pdf_urls.arkusz}#page=${task.arkusz_pdf_page}`;
  const difficultyScore = difficultyTo100(task.difficulty_rating);
  const difficultyTone = difficultyColor(task.difficulty_rating);
  const difficultyName = difficultyLabel(task.difficulty_rating);
  const taskLooksTruncated = task.title.trim().endsWith("...");

  return (
    <main className="min-h-screen bg-ground px-4 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-5xl space-y-6">
        <section className="rounded-sm border border-border bg-surface">
          <div className="border-b border-border px-6 py-7 sm:px-8">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-sm text-ink-muted">
                <span className="rounded-pill border border-border bg-chip px-3 py-1 font-medium text-ink-muted">
                  Zadanie {task.number}
                </span>
                <span className="rounded-pill border border-border bg-chip px-3 py-1 font-medium text-ink-muted tabular-nums">
                  {task.source_year} • {task.source_level}
                </span>
                <span className="rounded-pill border border-border bg-chip px-3 py-1 font-medium text-ink-muted">
                  {formatTaskType(task.task_type)}
                </span>
                <span className="rounded-pill border border-border bg-chip px-3 py-1 font-medium text-ink-muted tabular-nums">
                  {task.max_points} pkt
                </span>
              </div>

              <div className="space-y-3">
                <h1 className="max-w-4xl font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
                  {task.title}
                </h1>
              </div>

              <Suspense fallback={<div className="h-11 w-full rounded-pill bg-chip sm:max-w-md" />}>
                <TaskDetailActions taskId={task.id} />
              </Suspense>
            </div>
          </div>

          <div className="grid gap-4 px-6 py-6 sm:grid-cols-2 sm:px-8 xl:grid-cols-4">
            <div className="rounded-sm border border-border bg-ground px-5 py-5">
              <div className="text-xs font-semibold uppercase tracking-wide text-ink-subtle">
                Dział
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <span className="rounded-pill border border-border bg-chip px-2.5 py-1 text-xs font-medium text-ink-muted">
                  {formatMegaTag(task.mega_tag)}
                </span>
                <span className="rounded-pill border border-border bg-chip px-2.5 py-1 text-xs font-medium text-ink-muted">
                  {formatSubTag(task.sub_tag)}
                </span>
              </div>
            </div>

            <div className="rounded-sm border border-border bg-ground px-5 py-5">
              <div className="text-xs font-semibold uppercase tracking-wide text-ink-subtle">
                Trudność
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="font-serif text-3xl font-semibold tabular-nums text-ink">
                  {difficultyScore}
                </span>
                <span className="text-sm text-ink-subtle">/ 100</span>
              </div>
              <div className="mt-2">
                <span className="rounded-pill px-2 py-0.5 text-xs font-semibold text-white" style={{ backgroundColor: difficultyTone }}>{difficultyName}</span>
              </div>
            </div>

            <div className="rounded-sm border border-border bg-ground px-5 py-5">
              <div className="text-xs font-semibold uppercase tracking-wide text-ink-subtle">
                Rozwiązało
              </div>
              <div className="mt-2 text-lg font-semibold text-ink tabular-nums">
                {task.cke_percent}%
              </div>
              <div className="mt-1 text-sm text-ink-muted">
                {formatSolveRate(task.cke_percent)}
              </div>
            </div>

            <div className="rounded-sm border border-border bg-ground px-5 py-5">
              <div className="text-xs font-semibold uppercase tracking-wide text-ink-subtle">
                Materiały CKE
              </div>
              <div className="mt-3 flex flex-col gap-2 text-sm">
                <a
                  className="font-medium text-ink underline underline-offset-4 hover:text-accent"
                  href={arkuszHref}
                  rel="noreferrer"
                  target="_blank"
                >
                  Otwórz arkusz
                </a>
                <a
                  className="font-medium text-ink underline underline-offset-4 hover:text-accent"
                  href={task.pdf_urls.zasady}
                  rel="noreferrer"
                  target="_blank"
                >
                  Zasady oceniania
                </a>
              </div>
            </div>
          </div>
        </section>

        <section className="grid gap-6 lg:grid-cols-[1.3fr_0.7fr]">
          <article className="rounded-sm border border-border bg-surface p-6 sm:p-8">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-pill border border-border bg-chip px-3 py-1 text-xs font-medium text-ink-muted">
                Treść zadania
              </span>
              <span className="rounded-pill border border-border bg-chip px-3 py-1 text-xs font-medium text-ink-muted tabular-nums">
                Arkusz str. {task.arkusz_pdf_page}
              </span>
            </div>

            <div className="mt-5 rounded-sm border border-border bg-ground p-5 sm:p-6">
              <p className="whitespace-pre-wrap font-serif text-xl leading-9 text-ink sm:text-2xl sm:leading-10">
                {task.title}
              </p>
            </div>

            <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              <a
                className="inline-flex items-center justify-center rounded-pill bg-accent px-4 py-2 text-sm font-semibold text-surface transition hover:opacity-90"
                href={arkuszHref}
                rel="noreferrer"
                target="_blank"
              >
                Otwórz pełną treść w arkuszu
              </a>
              <a
                className="inline-flex items-center justify-center rounded-pill border border-border px-4 py-2 text-sm font-medium text-ink-muted transition hover:border-border-strong hover:text-ink"
                href={task.pdf_urls.zasady}
                rel="noreferrer"
                target="_blank"
              >
                Zobacz zasady oceniania
              </a>
            </div>

            {taskLooksTruncated ? (
              <p className="mt-4 rounded-sm border border-border bg-ground px-4 py-3 text-sm leading-6 text-ink-muted">
                W danych aplikacji zapisany jest skrót treści. Kliknij przycisk powyżej,
                żeby otworzyć pełny skan zadania dokładnie na odpowiedniej stronie arkusza.
              </p>
            ) : null}
          </article>

          <aside className="rounded-sm border border-border bg-surface p-6 sm:p-8">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-subtle">
              Wymaganie CKE
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <span className="rounded-pill border border-border bg-chip px-3 py-1 text-xs font-semibold text-ink">
                {task.cke_requirement_code}
              </span>
              <span className="rounded-pill border border-border bg-chip px-3 py-1 text-xs font-medium text-ink-muted">
                Obszar {task.cke_area}
              </span>
              {task.cke_requirement_codes
                .filter((code) => code !== task.cke_requirement_code)
                .map((code) => (
                  <span
                    key={code}
                    className="rounded-pill border border-border bg-chip px-3 py-1 text-xs font-medium text-ink-muted"
                  >
                    {code}
                  </span>
                ))}
            </div>

            <p className="mt-5 text-base leading-8 text-ink">
              {task.cke_requirement}
            </p>

            <div className="mt-6 rounded-sm border border-border bg-ground p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-subtle">
                Powiązanie
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <span className="rounded-pill border border-border bg-chip px-2.5 py-1 text-xs font-medium text-ink-muted">
                  {formatMegaTag(task.mega_tag)}
                </span>
                <span className="rounded-pill border border-border bg-chip px-2.5 py-1 text-xs font-medium text-ink-muted">
                  {formatSubTag(task.sub_tag)}
                </span>
              </div>
            </div>
          </aside>
        </section>

        <section className="space-y-4">
          <details className="group rounded-sm border border-border bg-surface px-6 py-5">
            <summary className="cursor-pointer list-none text-lg font-semibold text-ink">
              Odpowiedź i krótkie rozwiązanie
              <span className="ml-3 text-sm font-medium text-ink-subtle transition group-open:text-ink-muted">
                Kliknij, aby rozwinąć
              </span>
            </summary>
            <div className="mt-4 space-y-4 text-sm leading-7 text-ink-muted">
              <div>
                <div className="font-medium text-ink">Klucz odpowiedzi</div>
                <pre className="mt-2 overflow-x-auto rounded-sm border border-border bg-ground p-4 whitespace-pre-wrap font-sans text-sm">
                  {task.answer_key || "Brak osobnego klucza odpowiedzi."}
                </pre>
              </div>
              <div>
                <div className="font-medium text-ink">Krótki opis rozwiązania</div>
                <pre className="mt-2 overflow-x-auto rounded-sm border border-border bg-ground p-4 whitespace-pre-wrap font-sans text-sm">
                  {task.solution_short || "Brak skróconego opisu rozwiązania."}
                </pre>
              </div>
            </div>
          </details>

          <details className="group rounded-sm border border-border bg-surface px-6 py-5">
            <summary className="cursor-pointer list-none text-lg font-semibold text-ink">
              Pełna rubryka oceniania
              <span className="ml-3 text-sm font-medium text-ink-subtle transition group-open:text-ink-muted">
                Kliknij, aby rozwinąć
              </span>
            </summary>
            <p className="mt-2 text-sm leading-6 text-ink-subtle">
              To pełny tekst CKE używany do oceny. Rozwiń go po własnej próbie,
              żeby porównać metodę i punktację.
            </p>
            <pre className="mt-4 overflow-x-auto rounded-sm border border-border bg-ground p-4 text-sm leading-7 whitespace-pre-wrap text-ink-muted">
              {task.grading_rubric}
            </pre>
          </details>

          <Suspense fallback={null}>
            <TaskAttempts taskId={task.id} />
          </Suspense>
        </section>
      </div>
    </main>
  );
}
