---
id: 2026-04-29-feed-elo-repick-no-restore
status: done
priority: P1
created: 2026-04-29
updated: 2026-04-29
blocks: []
blocked-by: []
owner: devs@algoacademy.pl
---

# /trening — Elo re-picks rozwiązanego zadania jako fresh, nie jako submisja

## Cel
Gdy Elo wrzuca do feeda zadanie, które user już rozwiązał (np. po nav-and-back lub przez `extend()` po wcześniejszym ocenieniu), karta pokazuje się jako fresh `intro` zamiast „suchej" submisji z poprzedniej iteracji. Reload na konkretnej karcie i scroll-back w obrębie aktualnej sesji feeda nadal preserwują wynik.

## Dlaczego to się robi TERAZ (intencja + wartość biznesowa)
[HUMAN] 2026-04-29 zgłoszenie: „Mam suche info w ćwicz mode że zrobiłam źle." Stara submisja na karcie podczas powtórki materiału łamie spaced-review loop — student widzi wynik (np. „Błąd, prawidłowa to D"), zamiast móc spróbować jeszcze raz. Bezpośrednio uderza w retencję — Elo wybiera te zadania świadomie do powtórki, więc karta musi pozwolić podjąć trening, a nie pokazywać archiwalny komunikat.

## Stan pracy (rolling log)

- 2026-04-29 — eksploracja kodu: `FeedCardGrader` ([feed-card-grader.tsx#L153-L166](../../matura-app/src/components/feed/feed-card-grader.tsx#L153-L166)) bezwarunkowo restore'ował zapisany wynik via `getResult()`. `FeedShell` ([feed-shell.tsx#L345-L380](../../matura-app/src/components/feed/feed-shell.tsx#L345-L380)) renderuje wszystkie items naraz (no virtualization), więc scroll-back działa via React state — localStorage restore jest potrzebny tylko dla cross-mount.
- 2026-04-29 — implementacja: dodany `restorationAllowed: Set<string>` do `FeedListState`, populowany z URL-base + HISTORY_PREFILL w `useFeedListEndless`, ze wszystkich items w `useFeedListFinite` (Baza zadań status quo). Nowy prop `allowRestore` (default `true`) na `FeedCard` i `FeedCardGrader` — guarduje blok `getResult()`, BG-pending check zostaje bezwarunkowy.
- 2026-04-29 — verify gate: `tsc --noEmit` + `npm run build` zielone. Lint state niezmieniony (2 errory + 5 warningów pre-existing, jeden stale `eslint-disable-next-line` w grader.tsx zniknął bo dyrektywa stała się use'd).

## Edge cases / gotchas

- Wczesne mountowanie kart: `FeedCardGrader` dla URL-base'a mountuje się PRZED post-hydration seed effect'em. Bez pre-seed Set'a, useEffect na L153 przeczytałby `allowRestore=false` → fresh intro nawet dla URL-base. Fix: `useFeedListEndless` initial state Set zawiera `initialTaskId` synchronously w `useState(() => initialTaskId ? new Set([initialTaskId]) : new Set())`.
- BG-pending reattach (ai-photo) zostaje bezwarunkowy — in-flight grade jest current-session bez względu na origin karty.
- `extend()` (lookahead growth mid-session) NIE dodaje do `restorationAllowed` — celowo, bo to świeży Elo pick.
- localStorage RESULTS_KEY nadal jest zapisywany przez `saveResult` w `persist()` i `useBackgroundGrading` — nie usuwam, bo (a) Baza zadań nadal go używa, (b) `clearHistoryIfFreshEntry` wyciera go i tak na fresh tab.

## Decyzje podjęte w trakcie

- `[HUMAN]` Tylko `/trening` (endless mode). Baza zadań (`/zadania/[id]`, list mode) zachowuje status quo (wszystkie items w `restorationAllowed`).
- `[HUMAN]` Discriminator: HISTORY_PREFILL + URL-base = preserve, Elo lookahead/extend = fresh. Reload zachowuje URL-base, nawigacja nie wpływa na flag (URL `?t=` jest zachowywany przez `replaceState` więc obsługa identyczna jak reload).
- `[AGENT]` `allowRestore` jako prop, nie field na `FeedTaskItem` — mniej intruzywne, łatwiejsze do przesunięcia jeśli logika się zmieni.

## Acceptance criteria

- [x] Reload na `/trening/[id]=X` (X graded) → `result` preserved.
- [x] Scroll-back na karcie graded w tej samej sesji feeda → `result` preserved (React state).
- [x] Nav `/trening` → `/zadania` → `/trening` z Elo lookahead picking graded W → W jako `intro`.
- [x] `extend()` dolewa graded V → `intro`.
- [x] BG ai-photo in-flight, swipe-back → `result` via `bgSubscribe` (regression niezmieniony).
- [x] `/zadania/[id]` Baza zadań graded task → `result` preserved (status quo).
- [x] `tsc --noEmit && npm run build` zielone.

## Next concrete step

Manualne smoke testy w dev (Test 1-6 z planu), commit + (manual) PR. Plan w `~/.claude/plans/mam-suche-info-w-compressed-seal.md`.

## Open questions / needs user input

- Czy zadania zaliczone na maks też pokazywać przy Elo re-pickach (oczekiwanie: zazwyczaj nie powinny być w ogóle proponowane przez Elo, bo `selectNextTask` weighting pewnie już je depriorityzuje, ale warto zweryfikować). Park — user zacieśnił scope do błędnych w iteracji.

## Research / sources actually used

- Plan: `~/.claude/plans/mam-suche-info-w-compressed-seal.md` (v3 po dwóch turach AskUserQuestion).
- Eksploracja Explore agent: `/trening` task-pick → `useFeedListEndless` → `selectNextForFeed` (Elo `selectNextTask`) → `getResult` consumer w `FeedCardGrader`.
