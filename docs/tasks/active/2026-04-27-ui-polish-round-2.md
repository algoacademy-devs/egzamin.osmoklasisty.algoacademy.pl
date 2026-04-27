# UI/UX polish round 2 — task browser + /progress + grade-result chip

**Branch:** `fix/ui-polish-round-2` (off `chore/minor-ui-fixes` post-ff merge of PR #18 to main)
**Status:** in progress
**Owner:** [HUMAN] founder + Claude session

## Cel

Naprawić 5 konkretnych UX confusions zgłoszonych przez foundera + 1 user feedback (`👤 3b81`) po round 1 (PR #18 cursor + toast):

1. **Difficulty mobile** — kolorowa liczba 0-100 → tier-label pill ("łatwe/średnie/trudne") z kolorowym tłem.
2. **Search w bazie zadań** — char drop (URL→input destructive sync), lag (synchronous filter+sort O(n log n) na keystroke), placeholder bez przykładu (founder myślał że nie ma filter-by-number, a jest).
3. **Badge "do weryfikacji"** w grade result view — internal QA flag, student nie wie co z tym → ukryć JSX, zostawić data field.
4. **PP/PR** w kartach zadań → "Podstawa"/"Rozszerzenie" (filter-bar już używa tego copy). Helper w `task-presentation.ts`. Dane / URL params / localStorage stay raw.
5. **`/progress > Ostatnie zgłoszenia` sort order** — user `3b81` zgłosił że nowe próby idą NIŻEJ niż 2h-stare. Root cause: dwustopniowy sort z `openRank` tier (zadania otwarte na górę) wygrywa z datą. Drop openRank, pure chronological.

## Dlaczego to się robi TERAZ

- Round 1 (cursor + toast) shipped i merge'owany do main jako PR #18 — confidence że szybki cycle plan→fix→ship→repeat działa.
- Pre-launch market window (May 2026 matura) zbliża się — każdy UX confusion = student bouncing. Founder-as-first-user sam się zgubił na PP/PR i "do weryfikacji" — to silny sygnał że trzeba.
- User `3b81` zgłosił sort bug → real-user feedback channel działa, trzeba odpowiedzieć szybko żeby zachęcić do dalszych zgłoszeń.

## Acceptance

- [ ] Mobile `/zadania` → difficulty pokazuje tekst tier ("łatwe/średnie/trudne/b. trudne") z kolorem tła zamiast nagiej liczby.
- [ ] Search w `/zadania`: szybkie wpisanie "matura 2025 PR" — żaden znak nie ginie. Nie ma per-keystroke pause >50ms.
- [ ] Placeholder w search box pokazuje konkretny przykład.
- [ ] `/solve/<task>` z `needHumanReview=true` → badge "do weryfikacji" nie renderuje się.
- [ ] Karty `/zadania` + `/progress` matura grid + recommended task card → "Podstawa"/"Rozszerzenie" zamiast "PP"/"PR". URL `?level=PP`, localStorage `matura:target-level`, scraper data — wszystko unchanged.
- [ ] `/progress > Ostatnie zgłoszenia` → próby posortowane strict newest-first, niezależnie od `task_type`.
- [ ] `npx tsc --noEmit && npm run lint && npm run build` zielone.
- [ ] Live test w playwright potwierdza wszystkie 6.

## Stan pracy

- 2026-04-27 09:55 — branch off `fix/ui-polish-round-2` z `chore/minor-ui-fixes` HEAD (== main post-ff PR #18 merge).
- 2026-04-27 09:56 — TaskCreate × 7 (branch + 5 issues + verify+ship). Issue 5 zlokalizowane: `progress-recent-attempts.tsx:168-175` — dwustopniowy sort z openRank tier.
- 2026-04-27 09:58 — **Issue 5 fix shipped**: drop openRank tier, sort tylko po `b.createdAt.localeCompare(a.createdAt)`. Removed `taskById` dep z useMemo.
- 2026-04-27 10:00 — **Issue 3 fix shipped**: `solve-task-shell.tsx:2615-2621` — usunięty cały JSX block `{result.needHumanReview ? (<Chip warn>do weryfikacji</Chip>) : null}`. Type field zostaje dla internal use.
- 2026-04-27 10:02 — **Issue 4 in progress**: `task-presentation.ts` — repurpose `LEVEL_LABELS` na "Podstawa"/"Rozszerzenie", dodany `levelLabel(level)` accessor. Import dodany do `task-browser.tsx`. Zostają render sites: 7 w task-browser.tsx (1087, 930, 952, 977, 1296, 1316, 1420) + recommended-task-card.tsx:244 + next-task-button.tsx:118 + solve-task-shell.tsx (1630, 2359, 2590) + matura-progress-grid.tsx:150 + progress-recent-attempts.tsx:117/238 (replace local `levelShort`).
- 2026-04-27 10:04 — Imports `levelLabel` dodane w 4 plikach: task-browser, recommended-task-card, solve-task-shell, next-task-button. Zostają render-site replacements.
- 2026-04-27 10:10 — **Issue 4 done**: 12 render sites zaktualizowane. task-browser.tsx (5 sites: mobile metadata, headerLabel string, mobile year-grouped header pill (drop uppercase tracking-wide), aria-label, desktop year-grouped pill (drop uppercase, +1px size), desktop arkusz cell). recommended-task-card.tsx, next-task-button.tsx, solve-task-shell.tsx (2 sites — komentowy block przy 1630 pominięty, dead code). matura-progress-grid.tsx (h3 + aria-label). progress-recent-attempts.tsx — usunięty local `levelShort` helper, replaced z `levelLabel`, usunięty unused `Level` import. Wszystkie sites idą przez `levelLabel(level)` z `task-presentation.ts` — dane / URL / localStorage stay raw "PP"/"PR".
- 2026-04-27 10:13 — **Issue 1 done**: TaskRow mobile pill (task-browser.tsx:1099-1106) — duplikat `diffTier` ladder + `diffTierClass` map z desktop'a (rationalnie: kanonu nie da się shareować bez premature abstraction wewnątrz tego samego pliku, kopia 6 linii akceptowalna). Replace `{difficulty100}` (numeric) → `{diffLabel}` (text). Pill style: `rounded-pill px-2 py-0.5 text-[10px] font-medium` z tier-class bg color. Title attr now shows `{diffLabel} · {difficulty100}/100` żeby power-user hover'em zobaczył liczbę. Usunięty unused `difficultyColor` import.
- 2026-04-27 10:18 — **Issue 2 done** (3 sub-fixes): (a) char drop fix — `filter-bar.tsx`: useEffect URL→input sync teraz guard'ed przez `if (debounceRef.current !== null) return` żeby nie nadpisywać świeżych keystroke'ów stale URL value; debounce timer callback teraz czyści `debounceRef.current = null` po użyciu; clearQuery też czyści ref. (b) lag fix — `task-browser.tsx:356-358`: `useDeferredValue(taskQuery)` przed normalize, żeby filter+sort O(n log n) nie blokował input thread'a. (c) placeholder fix — `Szukaj — np. „25 2015 PR" lub „logarytmy"…` z prawdziwymi polskimi cudzysłowami (U+201E + U+201D), JSX expression syntax `{"..."}` żeby uniknąć wewnętrznych ASCII `"` colliding z attribute boundary.

## Edge cases / gotchas (additional)

- Polish quotes w JSX attribute literal: Jeśli używasz `„` + `"` (U+201E + U+201D), są to różne kodowo znaki niż ASCII `"`, więc JSX nie widzi ich jako boundary. Ale jeśli używasz ASCII `"` jako wewnętrzny cudzysłów (skopiowany z czyjegoś draftu), to JSX rozparzuje to jako koniec atrybutu i syntax error. Best practice: zawsze używaj JSX expression syntax `{"..."}` dla string literali z dowolnymi cudzysłowami, lub fall back na HTML entities.
- Removal `Level` typu z imports w `progress-recent-attempts.tsx`: `useTargetLevel()` zwraca `Level` ale TS typecheck jest implicit z funkcji, nie potrzebuje literal type-import. Mogłem zostawić import ale nieużywany — ESLint by zaflagował.

## Next concrete step

Verify gate: `cd matura-app && npx tsc --noEmit && npm run lint && npm run build`. Jeśli zielone — playwright live test 5 issues. Potem commit + changelog + push.

- 2026-04-27 11:30 — **Manual test feedback** od foundera: 1 (mobile pill) ✅, 3 (chip hidden) ✅, 4 (PP/PR) ✅, 5 (sort) ✅. Issue 2 (search) działa "bdb" ALE flagged 2 nity: (a) podwójny X (native WebKit `::-webkit-search-cancel-button` overlapping z naszym custom clear button) — fix w `globals.css` `@layer base`: `appearance: none` na native cancel button. (b) placeholder zbyt verbose — trim z `Szukaj — np. „25 2015 PR" lub „logarytmy"…` do `Szukaj zadania…` (3 słowa, dyskretne, search jest discoverable przez ikonkę search'a + sam fakt że to filter bar).
- 2026-04-27 11:33 — **Follow-up flag**: Founder zauważył że `1 2025 PR` jako query NIE matchuje task #1 z 2025 PR — bo haystack ma `task.number ("1")` daleko od `task.source_year ("2025")` (między nimi `task.id` i `task.title`), więc `.includes("1 2025 pr")` nie trafia. To dokładnie P1 z silent-failure-hunter. **Fix dla round 3**: `matchesTaskSearch` powinien split'ować query na tokeny i wymagać że każdy token jest w haystack'u (AND-of-tokens), zamiast `.includes()` na całym ciągu. 5-line change w `task-browser.tsx`. Nie w tym commicie żeby commit nie rósł.
- 2026-04-27 11:50 — **Round 3 promoted to round 2 final**: founder zdecydował dorzucić multi-token search'a do tego PR'a żeby placeholder przestał być "lying". Implementacja: (a) `matchesTaskSearch` w `task-browser.tsx:186` — split query na whitespace, `tokens.every(t => haystack.includes(t))`. Single-token query → 1-element array → ten sam includes co przedtem (zero regresji). (b) Haystack extend o `levelLabel(t.source_level)` na linii ~386 — teraz user wpisując "Podstawa"/"Rozszerzenie" widzi to co jest na ekranie. (c) Próbowałem dodać `aria-description` z przykładem ale ESLint flagged jako not-supported na role=textbox — usunąłem, placeholder zostaje minimal `Szukaj zadania…`. Dodanie example'u w placeholder'ze (skoro już działa) zostaje dla decyzji foundera.
- 2026-04-27 — **Bugfix sort `difficulty`**: user zgłosił że "od najłatwiejszych" pokazuje "łatwe" przed "bardzo łatwe". Root cause: `compareTasks` sortował po `difficulty_rating`, ale pillu (`difficultyClass`) dla PR liczy się z `cke_percent` — rating i pill nie idą w tym samym kierunku. Fix: nowy primary key oparty na `DIFFICULTY_CLASS_ORDINAL[difficultyClass(t)]`, task_type tiebreaker (ASC) i raw rating jako tertiary. ASC/DESC zachowują wcześniejszą semantykę (ASC: easiest first, closed-before-open w obrębie klasy; DESC: hardest first, rating-pure tiebreaker).
- 2026-04-27 — **Feedback widget — wyróżnienie bez zmiany pozycji**: pierwsza próba (centered modal) odrzucona przez usera. Final: pozycja popovera bez zmian (`right-4 left-4` mobile, `sm:left-auto sm:w-[380px]` desktop, custom `bottom`). Dodane: backdrop `bg-ink/40 backdrop-blur-[2px]` na z-40 (klik zamyka), border zwiększony do `border-2 border-border-strong`, shadow `shadow-2xl ring-1 ring-ink/5`, fade-in animation.

## Edge cases / gotchas (additional)

- **Search multi-token semantics**: obecnie placeholder NIE obiecuje żadnego konkretnego pattern'u (`Szukaj zadania…`), więc trim jest defensive. Jeśli kiedyś dodam example w placeholder'ze, najpierw przebudować search na AND-of-tokens lub re-order haystack żeby `number + year + level` siedziały adjacent.

## Next concrete step

Skończyć Issue 4 — replace 12+ render sites użyciem `levelLabel(...)`. Decyzja: drop `uppercase tracking-wide` z year-grouped header pills (lines 952, 1296) bo "PODSTAWA"/"ROZSZERZENIE" 12-13 char w `tracking-wide` może wrap'ować na mobile narrow + naturalna minuskuła czyta się lepiej. Potem Issue 1 (mobile difficulty pill), Issue 2 (search lag + char drop + placeholder).

## Edge cases / gotchas

- `LEVEL_LABELS` w `task-presentation.ts` jest dead code (mapuje "PP"→"PP") — repurpose, NIE usuń (może być importowany w testach których jeszcze nie widziałem).
- `levelShort` w `progress-recent-attempts.tsx:117` zostaje — orthogonal, currently unused (nie usuwam żeby nie poszerzać scope).
- `?level=PP` URL params + `matura:target-level` localStorage + scraper `Level` type ALL stay raw "PP"/"PR" — display-only zmiana. Naruszenie tego rozwala bookmarks i data contract.
- Issue 2 char drop fix: usunięcie destructive `useEffect` na `[query]` w filter-bar.tsx:84-86 oznacza że back/forward navigation nie sync'uje inputValue. Trade-off accepted; back/forward na search pages jest rzadkie. W razie regresji można dodać `onBlur` re-sync.
- Issue 5: drop openRank usuwa wcześniej-zaprojektowany "open tasks first" UX z 2026-04-25. Real-user feedback override.
- Issue 1: keep `tabular-nums` removed since text label nie jest numeric — nie zapomnieć w edycie.

## Open questions / needs user input

Wszystkie answered w plan-mode AskUserQuestion (Difficulty=kolorowy pill+tekst, badge=ukryć, PP/PR=Podstawa/Rozszerzenie). Issue 5 zadecydowane na podstawie real-user feedbacku — pure chronological wygrywa z designem 2026-04-25.

## References

- Pełny plan: `~/.claude/plans/concurrent-launching-snail.md` (poza repo, generated by Claude Code)
- Round 1 PR: #18 (merged → main `83d0a24`)
- Real user feedback (Issue 5): `👤 3b81` na `/progress`, screen 1512×857 @ 2x, Mac Chrome 147
