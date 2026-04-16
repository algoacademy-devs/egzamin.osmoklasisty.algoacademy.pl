import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { TaskDetailActions } from "@/components/task-detail/task-detail-actions";
import { TaskAttempts } from "@/components/task-detail/task-attempts";
import { getAllTaskIds, getTaskById } from "@/lib/tasks";
import {
  formatMegaTag,
  formatSolveRate,
  formatSubTag,
  formatTaskType,
  getDifficultyTier,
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
  const difficultyTier = getDifficultyTier(task.difficulty_rating);
  const taskLooksTruncated = task.title.trim().endsWith("...");

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top_left,#fef3c7,transparent_26%),radial-gradient(circle_at_top_right,#dbeafe,transparent_28%),linear-gradient(180deg,#fffdf8_0%,#ffffff_55%,#fafaf9_100%)] px-4 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-5xl space-y-6">
        <section className="overflow-hidden rounded-[2rem] border border-zinc-200/70 bg-white shadow-[0_30px_80px_-54px_rgba(15,23,42,0.45)]">
          <div className="border-b border-zinc-200/70 bg-[linear-gradient(145deg,#fffbeb,white_40%,#eff6ff)] px-6 py-7 sm:px-8">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-sm text-zinc-600">
                <span className="rounded-full bg-zinc-100 px-3 py-1 font-medium text-zinc-700">
                  Zadanie {task.number}
                </span>
                <span className="rounded-full bg-amber-100 px-3 py-1 font-medium text-amber-900">
                  {task.source_year} • {task.source_level}
                </span>
                <span className="rounded-full bg-sky-100 px-3 py-1 font-medium text-sky-900">
                  {formatTaskType(task.task_type)}
                </span>
                <span className="rounded-full bg-emerald-100 px-3 py-1 font-medium text-emerald-900">
                  {task.max_points} pkt
                </span>
              </div>

              <div className="space-y-3">
                <h1 className="max-w-4xl text-3xl font-semibold tracking-tight text-zinc-950 sm:text-4xl">
                  {task.title}
                </h1>
                <p className="max-w-3xl text-sm leading-6 text-zinc-600 sm:text-base">
                  Oficjalne zadanie CKE z wymaganiem powiązanym z działem{" "}
                  {formatMegaTag(task.mega_tag).toLowerCase()}.
                </p>
              </div>

              <div className="rounded-[1.5rem] border border-amber-200 bg-amber-50 px-5 py-4 text-sm leading-6 text-amber-950">
                <p className="font-semibold">Jak pracować z tym zadaniem</p>
                <p className="mt-1">
                  Najpierw rozwiąż je samodzielnie. Potem porównaj z arkuszem,
                  sprawdź krótki klucz i dopiero na końcu rozwiń pełną rubrykę
                  oceniania.
                </p>
              </div>

              <Suspense fallback={<div className="h-11 w-full rounded-full bg-zinc-100 sm:max-w-md" />}>
                <TaskDetailActions taskId={task.id} />
              </Suspense>
            </div>
          </div>

          <div className="grid gap-4 px-6 py-6 sm:grid-cols-2 sm:px-8 xl:grid-cols-4">
            <div className="rounded-[1.5rem] bg-zinc-50 px-5 py-5">
              <div className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500">
                Dział
              </div>
              <div className="mt-2 text-lg font-semibold text-zinc-950">
                {formatMegaTag(task.mega_tag)}
              </div>
              <div className="mt-1 text-sm text-zinc-600">
                {formatSubTag(task.sub_tag)}
              </div>
            </div>

            <div
              className={`rounded-[1.5rem] border px-5 py-5 ${difficultyTier.glowClassName}`}
            >
              <div className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500">
                Trudność
              </div>
              <div
                className={`mt-2 text-lg font-semibold ${difficultyTier.accentClassName}`}
              >
                {task.difficulty_rating}
              </div>
              <div className="mt-1 text-sm text-zinc-600">
                {difficultyTier.label} · skala inspirowana Codeforces
              </div>
            </div>

            <div className="rounded-[1.5rem] bg-zinc-50 px-5 py-5">
              <div className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500">
                Skuteczność
              </div>
              <div className="mt-2 text-lg font-semibold text-zinc-950">
                {task.cke_percent}%
              </div>
              <div className="mt-1 text-sm text-zinc-600">
                {formatSolveRate(task.cke_percent)}
              </div>
            </div>

            <div className="rounded-[1.5rem] bg-zinc-50 px-5 py-5">
              <div className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500">
                Materiały CKE
              </div>
              <div className="mt-3 flex flex-col gap-2 text-sm">
                <a
                  className="font-medium text-zinc-950 underline decoration-amber-300 underline-offset-4"
                  href={arkuszHref}
                  rel="noreferrer"
                  target="_blank"
                >
                  Otwórz arkusz
                </a>
                <a
                  className="font-medium text-zinc-950 underline decoration-amber-300 underline-offset-4"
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
          <article className="rounded-[2rem] border border-zinc-200/70 bg-white p-6 shadow-[0_30px_80px_-54px_rgba(15,23,42,0.45)] sm:p-8">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-zinc-950 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-white">
                Treść zadania
              </span>
              <span className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-medium text-zinc-600">
                Arkusz str. {task.arkusz_pdf_page}
              </span>
            </div>

            <div className="mt-5 rounded-[1.75rem] border border-zinc-200 bg-[linear-gradient(180deg,#fffdf9_0%,#ffffff_100%)] p-5 sm:p-6">
              <p className="whitespace-pre-wrap text-xl font-medium leading-9 text-zinc-950 sm:text-2xl sm:leading-10">
                {task.title}
              </p>
            </div>

            <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              <a
                className="inline-flex items-center justify-center rounded-full bg-zinc-950 px-4 py-2 text-sm font-semibold text-white transition hover:bg-zinc-800"
                href={arkuszHref}
                rel="noreferrer"
                target="_blank"
              >
                Otwórz pełną treść w arkuszu
              </a>
              <a
                className="inline-flex items-center justify-center rounded-full border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 transition hover:border-zinc-400 hover:bg-zinc-50"
                href={task.pdf_urls.zasady}
                rel="noreferrer"
                target="_blank"
              >
                Zobacz zasady oceniania
              </a>
            </div>

            {taskLooksTruncated ? (
              <p className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-950">
                W danych aplikacji zapisany jest skrót treści. Kliknij przycisk powyżej,
                żeby otworzyć pełny skan zadania dokładnie na odpowiedniej stronie arkusza.
              </p>
            ) : null}
          </article>

          <aside className="rounded-[2rem] border border-zinc-200/70 bg-white p-6 shadow-[0_30px_80px_-54px_rgba(15,23,42,0.45)] sm:p-8">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-zinc-500">
              Wymaganie CKE
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-900">
                {task.cke_requirement_code}
              </span>
              <span className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-medium text-zinc-700">
                Obszar {task.cke_area}
              </span>
              {task.cke_requirement_codes
                .filter((code) => code !== task.cke_requirement_code)
                .map((code) => (
                  <span
                    key={code}
                    className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-medium text-zinc-700"
                  >
                    {code}
                  </span>
                ))}
            </div>

            <p className="mt-5 text-base leading-8 text-zinc-800">
              {task.cke_requirement}
            </p>

            <div className="mt-6 rounded-[1.5rem] border border-zinc-200 bg-zinc-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-500">
                Powiązanie
              </p>
              <p className="mt-2 text-sm leading-7 text-zinc-700">
                {formatMegaTag(task.mega_tag)} / {formatSubTag(task.sub_tag)}
              </p>
            </div>
          </aside>
        </section>

        <section className="space-y-4">
          <details className="group rounded-[1.75rem] border border-zinc-200/70 bg-white px-6 py-5 shadow-[0_30px_80px_-56px_rgba(15,23,42,0.4)]">
            <summary className="cursor-pointer list-none text-lg font-semibold text-zinc-950">
              Odpowiedź i krótkie rozwiązanie
              <span className="ml-3 text-sm font-medium text-zinc-500 transition group-open:text-zinc-700">
                Kliknij, aby rozwinąć
              </span>
            </summary>
            <div className="mt-4 space-y-4 text-sm leading-7 text-zinc-700">
              <div>
                <div className="font-medium text-zinc-950">Klucz odpowiedzi</div>
                <pre className="mt-2 overflow-x-auto rounded-2xl bg-zinc-50 p-4 whitespace-pre-wrap font-sans text-sm">
                  {task.answer_key || "Brak osobnego klucza odpowiedzi."}
                </pre>
              </div>
              <div>
                <div className="font-medium text-zinc-950">Krótki opis rozwiązania</div>
                <pre className="mt-2 overflow-x-auto rounded-2xl bg-zinc-50 p-4 whitespace-pre-wrap font-sans text-sm">
                  {task.solution_short || "Brak skróconego opisu rozwiązania."}
                </pre>
              </div>
            </div>
          </details>

          <details className="group rounded-[1.75rem] border border-zinc-200/70 bg-white px-6 py-5 shadow-[0_30px_80px_-56px_rgba(15,23,42,0.4)]">
            <summary className="cursor-pointer list-none text-lg font-semibold text-zinc-950">
              Pełna rubryka oceniania
              <span className="ml-3 text-sm font-medium text-zinc-500 transition group-open:text-zinc-700">
                Kliknij, aby rozwinąć
              </span>
            </summary>
            <p className="mt-2 text-sm leading-6 text-zinc-500">
              To pełny tekst CKE używany do oceny. Rozwiń go po własnej próbie,
              żeby porównać metodę i punktację.
            </p>
            <pre className="mt-4 overflow-x-auto rounded-[1.5rem] bg-zinc-50 p-4 text-sm leading-7 whitespace-pre-wrap text-zinc-700">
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
