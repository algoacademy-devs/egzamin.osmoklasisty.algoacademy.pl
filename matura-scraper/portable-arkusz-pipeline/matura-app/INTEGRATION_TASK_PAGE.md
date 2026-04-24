# Integrate the stem image on `/task/[id]`

## Requirements

- `Task` (or your row type) exposes: `source_level` (`"PP" | "PR"`), `source_year` (`number`), `number` (string, task id on sheet), `arkusz_pdf_page` (number), `id`, etc.

## 1) Import

```tsx
import { TaskArkuszStemImage } from "@/lib/task-arkusz-image";
```

## 2) JSX (full-width “Treść zadania” card, then your text + links)

Place **after** the first hero/section, where you want the sheet capture — example matches the current layout: a full-width block, then a two-column grid for copy + CKE aside.

```tsx
        <section className="space-y-6">
          <div className="rounded-sm border border-border bg-surface p-6 sm:p-8">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-pill border border-border bg-chip px-3 py-1 text-xs font-medium text-ink-muted">
                Treść zadania
              </span>
              <span className="rounded-pill border border-border bg-chip px-3 py-1 text-xs font-medium text-ink-muted tabular-nums">
                Arkusz str. {task.arkusz_pdf_page}
              </span>
            </div>

            <TaskArkuszStemImage
              className="mt-4 w-full"
              level={task.source_level}
              year={task.source_year}
              number={task.number}
              arkuszPdfPage={task.arkusz_pdf_page}
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-[1.3fr_0.7fr]">
            <article className="rounded-sm border border-border bg-surface p-6 sm:p-8">
              {/* task title, PDF links, … */}
            </article>
            <aside className="rounded-sm border border-border bg-surface p-6 sm:p-8">
              {/* CKE / tags … */}
            </aside>
          </div>
        </section>
```

Structure: `<section>` has **two** children: (1) the card `div` with `TaskArkuszStemImage`, (2) the `div.grid` with `<article>` + `<aside>`. The grid is closed with `</div>` before `</section>` (see the final two closing tags in the block above). No extra or missing `</div>`.

## 3) Theming

`TaskArkuszStemImage` uses your Tailwind tokens: `border-border`, `bg-ground`, etc. Adjust the wrapper `className` for spacing only, or change classes inside `task-arkusz-stem-image.tsx` for structure.
