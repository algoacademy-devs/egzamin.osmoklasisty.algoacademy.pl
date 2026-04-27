---
id: 2026-04-27-public-onboarding-trening-redo
status: active
priority: P0
created: 2026-04-27
updated: 2026-04-27
blocks: [launch]
blocked-by: []
owner: Claude (Opus 4.7) per founder ask
---

# Public landing CTA + onboarding + simplified trening + neutral copy

## Cel

Anon visitor lands on `/`, sees one above-the-fold CTA "Zobacz jak to działa",
clicks through into a 4-step onboarding overlay (baza, progres, trening, konto),
and ends up in a simplified Trening view that shows ONE task at a time with
"Prześlij rozwiązanie" / "Pomiń". Submit/answer attempts as anon open a
RegistrationPromptModal — never call `/api/grade`. All UI strings are
2nd-person singular, gender-neutral. Task identity rendered uniformly as
`PP 2024 Zadanie 5 (4 pkt)`.

## Dlaczego to się robi TERAZ (intencja + wartość biznesowa)

Market window May 2026; current `/` is a countdown page that gives anon zero
reason to come back and zero way to evaluate the product. Founder ask
2026-04-27: open product to anon for evaluation, gate submission behind
registration to drive sign-ups (the "darmowe odsyłanie rozwiązań" hook is the
reason to register). Single-task trening = remove decision-paralysis —
student opens the app, sees one task, ships or skips. Gendered forms (`-łeś`)
exclude half the audience and read AI-slopy.

## Stan pracy (rolling log — append, never rewrite history)

- 2026-04-27 — task file created. Branch `feat/public-onboarding-trening-redo`
  cut from `origin/main` `83d0a24`. Plan written; user confirmed: default view
  post-onboarding = trening; title format = `PP 2024 Zadanie 5 (4 pkt)`;
  trening UX = single task + submit/skip; onboarding step 3 demo = static
  mock; landing has zero login affordance; all submission attempts as anon
  trigger RegistrationPromptModal (anon = 0 grades, stricter than ADR 0010).
- 2026-04-27 — added `buildRegisterUrl()` to
  `matura-app/src/lib/auth/auth-urls.ts` (mirrors `buildLoginUrl`, points to
  `/auth/register` on algoacademy.pl SSO). Created
  `matura-app/src/components/auth/registration-prompt-modal.tsx`: ESC-close,
  body-scroll-lock, two CTAs (Załóż konto / Zaloguj się), close-and-browse.
  Both CTAs preserve current href via `redirectTo` so user lands back on the
  task they were trying to submit.
- 2026-04-27 — threaded `isAuthed` through `SolveTaskShell`. Added
  `requireAuthOrPrompt()` callback at top, gated `handleAnswerSelect` (ABCD),
  `handleTfSelect` (P/F), `handleThreeDigitInput` + `handleThreeDigitPaste`
  (3-digit input), and `handleOpenPicker` (photo upload entry). Modal renders
  inside `<main>`. `/solve/[id]/page.tsx` passes `isAuthed={Boolean(user)}`.
  Default prop value `true` so existing call sites still behave (none yet,
  but defensive).
- 2026-04-27 — opened middleware for anon. Added `PUBLIC_PATH_PREFIXES =
  ["/zadania", "/solve/", "/task/"]` + `isPublicPath()` helper in
  `matura-app/src/middleware.ts`. Anon now browses freely;
  RegistrationPromptModal handles submission gating client-side.
- 2026-04-27 — built onboarding. New
  `matura-app/src/lib/onboarding-state.ts` (load/mark/clear), new
  `matura-app/src/components/onboarding/onboarding-overlay.tsx` (4 steps,
  static mock visuals — Baza/Progres/Trening/Konto). Wired into
  `/zadania/page.tsx` inside `Suspense`. Trigger via `?onboarding=1`,
  scrubbed on close, localStorage flag prevents re-open.
- 2026-04-27 — built `TreningSingleTask`
  (`matura-app/src/components/task-browser/trening-single-task.tsx`):
  one card with `formatTaskIdentity` title + Pomiń + "Prześlij rozwiązanie".
  Reuses `selectNextTask` Elo logic. Skips are session-local
  (in-memory `Set<string>`). Level segmented kept at the bottom (defaults
  "all", filters pool before Elo). Extracted target-level localStorage to
  `matura-app/src/lib/target-level.ts` for shared use. Replaced TreningView
  body in `/zadania/page.tsx`. Old `RecommendedTaskCard` +
  `WorstTopicsWidget` no longer rendered on this surface — files kept on
  disk pending deletion in a follow-up.
- 2026-04-27 — added `formatTaskIdentity()` helper to
  `matura-app/src/lib/task-presentation.ts` returning `PP 2024 Zadanie 5
  (4 pkt)`. Used in trening card; remaining call-site sweep pending.
- 2026-04-27 — title format sweep applied: `/task/[id]` metadata + chip
  reordering (level before year), `/solve/[id]` sr-only h1 + grading status
  + result card hero, `recommended-task-card` chip + serif title,
  `task-browser` mobile meta-row + desktop "Zadanie N (M pkt)" cell,
  `attempt-toast` background toast label. Skipped: `task-tile` (no level/
  year context in props by design), `home/next-task-button` (legacy/dead),
  `task-browser` chip column LAYOUT (sortability — only text within cells
  changed). Type check clean after `rm -rf .next` (stale type stubs from
  another branch).
- 2026-04-27 — landing page redo (user approved diff in chat). Dropped
  `Zaloguj się` link top-right, dropped "Startujemy już wkrótce" framing,
  added primary CTA "Zobacz jak to działa" linking to
  `/zadania?view=trening&onboarding=1`, sub-line "Bez konta, bez
  instalacji. Trwa 30 sekund." Hero centred on `min-h-[calc(100vh-5rem)]`
  so CTA visible on 375×667. Countdowns kept below the fold without
  "Startujemy" prefix.
- 2026-04-27 — verification: `npx tsc --noEmit` clean (after
  `rm -rf .next`), `npm run lint` clean, `npm run build` succeeds (1098
  static pages generated).
- 2026-04-27 — gendered-string sweep:
  `api/grade/route.ts:436` "Wykorzystałeś" → "Darmowa ocena wykorzystana".
  `solve-task-shell.tsx:334` headline same fix.
  `solve-task-shell.tsx:1874` `użyłeś` → `używasz`.
  `solve-task-shell.tsx:1890` `zapisałeś na kartce` → `co masz na kartce`.
  `solve-task-shell.tsx:764` `Twoja:` → `Twoja odpowiedź:`. Re-grep clean
  (remaining `łeś`/`łaś` matches are passive participles agreeing with
  nouns, not user gender). `gotowy/gotowa` references all agree with their
  subject noun (Wynik = m, Ocena = f), not the user — left.
- 2026-04-27 — **post-commit merge'owanie origin/main (PR #19 round-2 polish)**:
  branch był 1 ahead / 3 behind po PR #19 merge na main. `git merge origin/main`
  → 4 unmerged pliki: `docs/changelog-daily.md`, `recommended-task-card.tsx`,
  `task-browser.tsx`, `solve-task-shell.tsx`. `task-presentation.ts` auto-merged
  (oba helpery `formatTaskIdentity` + `levelLabel` koegzystują).
  Decyzje user 2026-04-27:
  (a) changelog → folded oba intencje w 1 wpis per "jeden wpis per dzień" rule.
  (b) recommended-task-card → keep both imports + chip switch'uje na main version
      `{year} {levelLabel(level)}` ("2024 Rozszerzenie"); tytuł serif zostaje
      `formatTaskIdentity(task)` ("PP 2024 Zadanie 5 (4 pkt)").
  (c) task-browser mobile meta-row → bierze main (fix branch'owego mini-buga
      braku separatora między level a year).
  (d) solve-task-shell import → keep both helpers.
  (e) solve-task-shell grading header (linia 2390) + result hero (linia 2626)
      → **provisional HEAD `formatTaskIdentity(task)`**, founder obejrzy live
      i decyduje compact vs verbose post-merge.
  Genuine `[HUMAN]` × `[HUMAN]` clash captured: title format
  ("PP 2024 Zadanie 5 (4 pkt)") z tego brancha kontra round-2 universal
  Podstawa/Rozszerzenie display rule. Resolution scope w solve-task-shell tylko
  — nie ruszam helpera globalnie. Plik `mozemy-na-onboardingu-zostawic-clever-lighthouse.md`
  trzyma execution plan.
- 2026-04-27 — wszystkie 6 conflict regionów resolved fizycznie na dysku
  (rec-card import + chip, task-browser meta-row, solve-shell import +
  grading header + result hero). Następny krok: `git diff --check` żeby
  potwierdzić zero leftover markers, gates (tsc/lint/build), commit merge,
  potem live review solve-shell przez foundera przed ff do main.
- 2026-04-27 — merge commit `1d3eabb` shipped (gates green, pre-commit
  hooks pass). Pre-commit eslint zaflagował unused `levelLabel` import
  w solve-task-shell pod prowizoryczną HEAD compact path (npm run lint
  z cli przepuszczał warning, pre-commit ma `--max-warnings=0`) — droppped
  import inline.
- 2026-04-27 — **founder live review** przez `/dev-compare` mockup
  (4 zadania × 2 warianty × 2 surface'y, prawdziwe Tailwind tokens,
  `bg-surface` + `font-serif` + `text-ink-subtle`). Decyzja: **B verbose**
  dla 2 widocznych miejsc w solve-task-shell — grading status header
  (linia 2390) i result hero overlabel (linia 2616). Form: `Ocenianie ·
  Zadanie {N} · {year} {levelLabel(level)}` dla statusu, `Zadanie {N} ·
  {year} {levelLabel(level)}` dla hero. Rationale: spójność z round-2
  universal "Podstawa/Rozszerzenie wszędzie" rule, brak duplikatu (N pkt)
  w eyebrow'e (i tak są w 5xl liczbie pod spodem).
- 2026-04-27 — sr-only `<h1>` na linii 1650 zostaje z `formatTaskIdentity`
  (compact). Sr-only = niewidoczne wzrokowo, tylko screen readery; B
  decision dotyczyła widocznych miejsc, kompaktowy ID lepszy dla SR
  announce. Import w solve-task-shell trzyma OBA helpery (formatTaskIdentity
  + levelLabel) — orthogonal use sites.
- 2026-04-27 — **`[HUMAN]` reversal: anon ungate dla closed-form instant
  grade.** Founder zwrócił uwagę że branch'owy `requireAuthOrPrompt()` na
  ABCD/P-F/3-digit blokuje demo z pierwszego kliku — closed forms nie
  ruszają backendu (zero AI, zero OPENAI, save do localStorage przez
  istniejący path w `attempts.ts:137-162`, anon dostaje 401 z
  `/api/attempts` i silent drop). Drop 4 z 5 guards w solve-task-shell
  (linie 689, 825, 904, 939) + cleanup ich dep arrays (756, 842, 915,
  946) — `useCallback` `react-hooks/exhaustive-deps` by zaflagował
  stale dep, pre-commit `--max-warnings=0` ujebłby commit. **Photo upload
  gate ZOSTAJE** na linii 1131 (`handleOpenPicker`) — per founder
  2026-04-27 wieczorem: "na razie AI grade wymaga konta, ADR-0010
  anon=1 IP-hash quota path zostaje server-side jako defense-in-depth ale
  UI go nie używa, MVP launch'ujemy z prostszym gate'm". `requireAuthOrPrompt`
  callback + `isAuthed` prop + `RegistrationPromptModal` zostają nietknięte
  — używane wyłącznie przez photo path.

## Edge cases / gotchas — anon closed-form ungate

- **`saveAttempt()` w `attempts.ts` JUŻ obsługuje anon:** zapisuje do
  localStorage zawsze + fire-and-forget POST `/api/attempts`; anon
  dostaje 401 i silent drop. Komentarz w kodzie jest explicit ("LS stays
  the only source of truth for them"). Zero zmian w attempts.ts potrzebne.
- **Server-side `/api/grade` anon-tier path** (per ADR 0010 anon=1
  IP-hash quota) zostaje aktywny jako defense-in-depth, ale UI nigdy do
  niego nie wywołuje (modal blokuje przed photo upload). Jeśli kiedyś
  zdejmiemy gate na photo, anon=1 quota path automatycznie zacznie
  działać, bez code change'a.
- **`requireAuthOrPrompt` zostaje** zdefiniowany w solve-task-shell —
  używany wyłącznie przez `handleOpenPicker` na linii 1131. Nie usuwamy
  callbacka/proba/komponentu RegistrationPromptModal bo działa dla
  photo path.
- **2026-04-27 — image-fetch middleware oversight (live smoke caught):**
  branch dodał `/zadania`, `/solve/`, `/task/` do `PUBLIC_PATH_PREFIXES`
  ale ZAPOMNIAŁ dodać `/api/solve/arkusz-image` do `PUBLIC_API_PREFIXES`.
  Skutek: anon na `/solve/[id]` widział TYLKO tekst zadania, obrazek
  arkusza leciał 307→SSO→fail. Founder zgłosił podczas live smoke testu.
  Fix: jedna linia w `middleware.ts:48` — dodany endpoint do public
  list z komentarzem provenance. Symetryczna logika: jeśli strona jest
  public, jej krytyczne API dependencies też muszą być.

## Next concrete step (zaktualizowane)

Anon closed-form ungate shipped → gates (tsc/lint/build) → commit (5.
commit na branchu) → ff-merge feat → main → push. Po push smoke-test
prod-like: anon na `/zadania?onboarding=1` → onboarding → trening →
klik ABCD → instant grade widoczny → klik photo upload → modal
otwarty (expected). Self-grade UI = osobny task po launchu.

- 2026-04-27 — drugi merge `origin/main` w branch po race condition:
  podczas live smoke testu założenia ff'a do main, MajaKw push'nęła
  `b97cf79` (`fix: add blik and revolut_pay to /payment/route.ts`).
  Czysty auto-merge — payment/route.ts nie był tknięty na branchu,
  zero konfliktów. Drugi merge commit w historii brancha; akceptowalne
  (linear history nie jest projektowym wymogiem, czytelność commit
  messages > squash optimization).

## Edge cases / gotchas odkryte podczas pracy

- **Anon = 0 grades supersedes ADR 0010 anon=1.** Server-side anon-tier path
  in `/api/grade` stays as defense-in-depth — UI never reaches it for anon.
  If a future ADR re-enables anon grading, the modal gate goes away naturally.
- **Default-trening-view detection** is client-side (localStorage flag) — server
  components can't read it. Approach: `/zadania` server component renders a
  small client wrapper that reads `localStorage["matura:onboarded"]` and
  re-routes to `?view=trening` if no `view=` param was set.
- **`solve-task-shell.tsx` is ~2900 lines and uses `usePathname` /
  `useRouter` / `useSearchParams`.** Don't try to embed it in trening — pass
  user via `Link` to `/solve/[id]` instead. Embedding would force prop-drill.
- **Title chip-row vs unified title.** Some surfaces (task-browser mobile/desktop,
  `/task/[id]` chip row) use separate chips for layout reasons. Unify the
  text in headings and metadata; leave the chip layouts alone unless they're
  also being redesigned. `formatTaskIdentity()` helper covers both shapes.

## Decyzje podjęte w trakcie (inline)

- `[HUMAN]` Anon = zero grades. Submission triggers RegistrationPromptModal,
  not the ADR 0010 anon-tier path. (2026-04-27 founder clarification.)
- `[HUMAN]` Default view post-onboarding = trening, not browser. (2026-04-27.)
- `[HUMAN]` Title format = `PP 2024 Zadanie 5 (4 pkt)`. (2026-04-27.)
- `[HUMAN]` Trening = one task + submit/skip. Próbne matury / Inteligentny /
  Optymalny tabs explicitly NOT a feature. (2026-04-27.)
- `[HUMAN]` Onboarding step 3 demo = static mock result, no real API call.
- `[HUMAN]` Landing = zero login affordance. Login only via the modal.

## Acceptance criteria

- [ ] `/` shows "Zobacz jak to działa" CTA above-the-fold on 375px viewport,
      no "Zaloguj się" link, no "Startujemy już wkrótce" sentence.
- [ ] CTA links to `/zadania?onboarding=1` and the overlay opens.
- [ ] Anon can navigate `/zadania`, `/task/[id]`, `/solve/[id]` without redirect.
- [ ] Onboarding has 4 steps (Baza, Progres, Trening, Konto), step 3 shows
      a static mock result, step 4 has Załóż konto + "Zaczynam przeglądać".
- [ ] Onboarding completion writes `localStorage["matura:onboarded"]="1"`,
      removes `?onboarding=1`, lands on Trening.
- [ ] Trening renders ONE task with `formatTaskIdentity` title, stem image,
      "Prześlij rozwiązanie", "Pomiń", level segmented.
- [ ] Pomiń rotates within session; refresh restores full pool.
- [ ] Anon click on Prześlij / ABCD / P-F / 3-digit / photo upload opens
      RegistrationPromptModal — no `/api/grade` call.
- [ ] All title call sites render `PP 2024 Zadanie 5 (4 pkt)` consistently.
- [ ] Zero `łeś`/`łaś` in `src/` (excluding `src/data/**`).
- [ ] `npx tsc --noEmit && npm run lint && npm run build` all pass.
- [ ] User approves landing copy/diff before commit (public-page gate).
- [ ] `docs/changelog-daily.md` appended.

## Next concrete step (if I walked away right now)

Trening + onboarding + middleware shipped. Next: title format sweep for
remaining call sites (see Step 5 in plan — 9 files: `task/[id]/page.tsx`,
`home/next-task-button.tsx`, `solve-task-shell.tsx` 3 spots,
`progress/task-tile.tsx`, `task-browser.tsx` 4 spots,
`recommended-task-card.tsx` — the latter is unused on /zadania trening but
still imported elsewhere; leave its in-card chip layout but unify text via
`formatTaskIdentity`). Then gendered-string sweep, then landing redo
(public-page approval gate — paste diff in chat before commit).

## Open questions / needs user input

- (none — all decisions captured above)

## Research / sources actually used

- Plan file at `~/.claude/plans/my-l-e-domy-lnie-po-wise-fiddle.md`
- Phase-1 explore reports (gendered-forms sweep, trening surface map)
- ADR 0006 (auth model), ADR 0010 (three-tier quota — partial supersede note above)
- Existing landing-page task `docs/tasks/active/2026-04-22-landing-page.md`
  (this work consumes its scope; archive when launch ships)
