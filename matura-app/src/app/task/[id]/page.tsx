import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import Chip from "@/components/ui/chip";
import Collapsible from "@/components/ui/collapsible";
import {
  BackIcon,
  BookIcon,
  ChartIcon,
  ChevronRightIcon,
  PdfIcon,
} from "@/components/ui/icons";
import { TaskDetailActions } from "@/components/task-detail/task-detail-actions";
import {
  TaskAttempts,
  TaskAttemptsCount,
} from "@/components/task-detail/task-attempts";
import { getAllTaskIds, getTaskById } from "@/lib/tasks";
import {
  difficultyLabel,
  difficultyTo100,
  formatMegaTag,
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
  const difficultyName = difficultyLabel(task.difficulty_rating);
  const hasSolveRate = typeof task.cke_percent === "number" && task.cke_percent > 0;
  const taskLooksTruncated = task.title.trim().endsWith("...");

  const uniqueRequirementCodes = Array.from(
    new Set(
      (task.cke_requirement_codes && task.cke_requirement_codes.length > 0
        ? task.cke_requirement_codes
        : [task.cke_requirement_code]
      ).filter((c): c is string => typeof c === "string" && c.length > 0),
    ),
  );

  const ckeMaterials: Array<{
    href: string;
    label: string;
    meta: string;
    icon: React.ReactNode;
  }> = [
    {
      href: arkuszHref,
      label: "Arkusz egzaminacyjny",
      meta: `str. ${task.arkusz_pdf_page}`,
      icon: <PdfIcon width={18} height={18} />,
    },
    {
      href: task.pdf_urls.zasady,
      label: "Zasady oceniania",
      meta: "rubryka",
      icon: <BookIcon width={18} height={18} />,
    },
  ];
  if (task.pdf_urls.sprawozdanie) {
    ckeMaterials.push({
      href: task.pdf_urls.sprawozdanie,
      label: "Sprawozdanie CKE",
      meta: "statystyki",
      icon: <ChartIcon width={18} height={18} />,
    });
  }

  return (
    <main className="min-h-screen bg-ground">
      <div className="mx-auto max-w-3xl px-4 pb-16 pt-4 sm:px-6 sm:pt-6">
        {/* Back link */}
        <div className="pb-2">
          <Link
            href="/zadania"
            className="inline-flex items-center gap-1 text-sm text-ink-muted transition-colors hover:text-ink"
          >
            <BackIcon aria-hidden="true" width={14} height={14} />
            Lista zadań
          </Link>
        </div>

        {/* Chip header row */}
        <div className="flex flex-wrap items-center gap-1.5 pb-3">
          <Chip variant="solid" mono size="sm">
            Zadanie {task.number}
          </Chip>
          <Chip variant="neutral" size="sm">
            <span className="tabular-nums">{task.source_year}</span>
            <span aria-hidden="true">·</span>
            <span>{task.source_level}</span>
          </Chip>
          <Chip variant="neutral" size="sm">
            {formatTaskType(task.task_type)}
          </Chip>
          <Chip variant="neutral" size="sm">
            <span className="tabular-nums">{task.max_points}</span> pkt
          </Chip>
        </div>

        {/* Task text in serif */}
        <div className="pb-4">
          <h1 className="font-serif text-2xl leading-tight text-ink text-pretty sm:text-3xl">
            {task.title}
          </h1>
          {taskLooksTruncated ? (
            <p className="mt-3 text-xs text-ink-subtle">
              W danych aplikacji zapisany jest skrót treści. Otwórz arkusz, aby
              zobaczyć pełny skan na odpowiedniej stronie.
            </p>
          ) : null}
        </div>

        {/* Primary CTA — Rozwiąż i sprawdź z AI */}
        <div className="pb-5">
          <Suspense
            fallback={<div className="h-12 w-full rounded-sm bg-chip" />}
          >
            <TaskDetailActions taskId={task.id} />
          </Suspense>
        </div>

        {/* Meta 2x2 grid */}
        <div className="grid grid-cols-2 gap-2 pb-4">
          <MetaCard label="Dział">
            <div className="mt-2 text-sm font-medium text-ink">
              {formatMegaTag(task.mega_tag)}
            </div>
            <div className="mt-0.5 text-xs text-ink-muted">
              {formatSubTag(task.sub_tag)}
            </div>
          </MetaCard>

          <MetaCard label="Trudność">
            <div className="mt-2 flex items-baseline gap-1">
              <span className="font-serif text-2xl leading-none tabular-nums text-ink">
                {difficultyScore}
              </span>
              <span className="text-xs text-ink-subtle">/ 100</span>
            </div>
            <div className="mt-1 text-xs font-medium text-ink-muted">
              {difficultyName}
            </div>
          </MetaCard>

          <MetaCard label="Rozwiązało">
            {hasSolveRate ? (
              <>
                <div className="mt-2 font-serif text-2xl leading-none tabular-nums text-ink">
                  {Math.round(task.cke_percent)}%
                </div>
                <div className="mt-1 text-xs text-ink-subtle">uczniów CKE</div>
              </>
            ) : (
              <>
                <div className="mt-2 font-serif text-2xl leading-none text-ink-subtle">
                  —
                </div>
                <div className="mt-1 text-xs text-ink-subtle">brak danych</div>
              </>
            )}
          </MetaCard>

          <MetaCard label="Twoje próby">
            <Suspense
              fallback={
                <div className="mt-2 h-7 w-10 rounded-sm bg-chip" />
              }
            >
              <TaskAttemptsCount taskId={task.id} />
            </Suspense>
          </MetaCard>
        </div>

        {/* Oficjalne materiały CKE card */}
        <section className="pb-4">
          <h2 className="pb-2 text-xs font-semibold uppercase tracking-wide text-ink-subtle">
            Oficjalne materiały CKE
          </h2>
          <div className="overflow-hidden rounded-md border border-border bg-surface">
            {ckeMaterials.map((row, i) => (
              <a
                key={row.href}
                href={row.href}
                target="_blank"
                rel="noreferrer"
                className={
                  "flex w-full items-center gap-3 px-4 py-3 text-left " +
                  "transition-colors duration-150 ease-out hover:bg-chip " +
                  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent" +
                  (i < ckeMaterials.length - 1
                    ? " border-b border-border"
                    : "")
                }
              >
                <span className="shrink-0 text-ink-muted">{row.icon}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm text-ink">{row.label}</span>
                  <span className="block text-xs text-ink-subtle">
                    {row.meta}
                  </span>
                </span>
                <ChevronRightIcon
                  className="shrink-0 text-ink-subtle"
                  width={14}
                  height={14}
                />
              </a>
            ))}
          </div>
        </section>

        {/* Wymagania z podstawy programowej */}
        <section className="pb-4">
          <h2 className="pb-2 text-xs font-semibold uppercase tracking-wide text-ink-subtle">
            Wymagania z podstawy programowej
          </h2>
          <div className="rounded-md border border-border bg-surface p-4">
            <div className="flex flex-wrap items-center gap-2 pb-2">
              {uniqueRequirementCodes.map((code) => (
                <span
                  key={code}
                  className="inline-flex items-center rounded-sm bg-ink px-2 py-0.5 font-mono text-xs font-medium text-surface"
                >
                  {code}
                </span>
              ))}
              {task.cke_area ? (
                <span className="text-xs text-ink-subtle">
                  Obszar {task.cke_area}
                </span>
              ) : null}
            </div>
            <p className="text-sm leading-relaxed text-ink-muted">
              {task.cke_requirement}
            </p>
          </div>
        </section>

        {/* Collapsibles */}
        <section className="space-y-2 pb-4">
          <Collapsible
            variant="card"
            title={
              <span className="text-sm font-medium text-ink">Odpowiedź</span>
            }
          >
            <div className="space-y-3 pt-1 text-sm leading-relaxed text-ink-muted">
              <div>
                <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink-subtle">
                  Klucz odpowiedzi
                </div>
                <p className="whitespace-pre-wrap text-ink">
                  {task.answer_key || "Brak osobnego klucza odpowiedzi."}
                </p>
              </div>
              {task.solution_short ? (
                <div>
                  <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink-subtle">
                    Krótki opis rozwiązania
                  </div>
                  <p className="whitespace-pre-wrap">{task.solution_short}</p>
                </div>
              ) : null}
            </div>
          </Collapsible>

          <Collapsible
            variant="card"
            title={
              <span className="text-sm font-medium text-ink">
                Rubryka oceniania
              </span>
            }
          >
            <div className="pt-1 text-sm leading-relaxed text-ink-muted">
              <p className="mb-2 text-xs text-ink-subtle">
                Pełny tekst CKE użyty do oceny. Rozwiń po własnej próbie, żeby
                porównać metodę i punktację.
              </p>
              <div className="whitespace-pre-wrap">{task.grading_rubric}</div>
            </div>
          </Collapsible>
        </section>

        {/* Attempts list */}
        <section>
          <Suspense fallback={null}>
            <TaskAttempts taskId={task.id} />
          </Suspense>
        </section>
      </div>
    </main>
  );
}

/** Single tile in the 2x2 meta grid — surface card, uppercase label, custom body. */
function MetaCard({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-md border border-border bg-surface p-4">
      <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-subtle">
        {label}
      </div>
      {children}
    </div>
  );
}
