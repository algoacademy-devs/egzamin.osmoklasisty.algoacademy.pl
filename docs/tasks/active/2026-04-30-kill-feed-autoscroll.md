---
id: 2026-04-30-kill-feed-autoscroll
status: active
priority: P1
created: 2026-04-30
updated: 2026-04-30 04:15
blocks: []
blocked-by: []
owner: devs@algoacademy.pl
---

# Kill auto-advance po max-points w feedzie (`/trening`, `/zadania/[id]`)

## Cel

Usuwamy automatyczne przewinięcie do następnej karty 4s po uzyskaniu max
punktów. User zawsze sam decyduje kiedy przejść dalej (tap "Następne
zadanie", swipe w górę, ↓ na klawiaturze). Toggle "Auto: ON/OFF" znika z
kodu (i tak był dead code — `FeedHud` nie był renderowany nigdzie).

## Dlaczego to się robi TERAZ (intencja + wartość biznesowa)

`[HUMAN]` 2026-04-30 — bezpośredni feedback od usera: "autoscroll w dół
w tym feed STRASZLIWIE WKURWIA USERA". To jest **retention killer** w
core flow (`/trening` to ścieżka po onboardingu, `/zadania/[id]` po
kliknięciu w Bazie zadań). Pre-launch market window (maj 2026) +
**progress tracking jest co-equal acquisition feature z grading'em**
(memory `product_progress_tracking_core`) → frustracja w głównym
loopie ćwiczeń obniża retention przed launch'em.

Dodatkowy kontekst (diagnoza pre-implementacja):

- **Default ON, brak kontroli UX**: `loadAutoAdvance()` zwraca `true` gdy
  `localStorage` puste (`feed-hud.tsx:8`), a chip "Auto: ON/OFF" z
  `FeedHud` nie był renderowany nigdzie w `feed-shell.tsx` ani w innym
  komponencie — userzy nie mieli żadnego sposobu na wyłączenie tego z UI.
- **Edukacyjny mismatch**: 4s po max-points to dokładnie moment kiedy
  user potrzebuje czasu żeby przeczytać feedback / zobaczyć rozwiązanie.
  Konkurencja edukacyjna (Duolingo, Anki, Quizlet) ma zero autoscrolla;
  TikTok / Reels / Shorts auto-loopują ten sam clip ale NIGDY nie
  scrollują automatycznie do następnego (autonomy = engagement);
  Netflix dodał globalny opt-out po skargach 2018-2020.
- **Przeprojektowywano już raz**: `AUTO_ADVANCE_MS = 4000` ma komentarz
  `[HUMAN] dev-feedback 2026-04-29` — wcześniej było krótsze, podbito
  do 4s po pierwszym feedbacku. Drugi krok (kill całkowicie) wynika z
  drugiej rundy feedbacku.

## Stan pracy (rolling log — append, never rewrite history)

- 2026-04-30 04:15 — task file utworzony, branch
  `feedback-autoscroll-feed-frustruje-uytkownika` ready, opcja A
  (kill switch) zatwierdzona przez `[HUMAN]`.
- 2026-04-30 04:25 — kod zmieniony. `feed-shell.tsx`: usunięty
  import `loadAutoAdvance`, const `AUTO_ADVANCE_MS`, `autoTimerRef`,
  cleanup w bg-toast effect, cleanup w unmount effect, cleanup
  w `handleAdvance` (też używał `autoTimerRef`), cały `handleSolved`
  callback, prop `onSolved={...}` na FeedCard. `feed-hud.tsx`
  skasowany całkowicie. Pre-verify grep: zero referencji do
  `loadAutoAdvance` / `AUTO_KEY` / `FeedHud` / `autoTimerRef` /
  `handleSolved` / `AUTO_ADVANCE_MS` w `matura-app/src/`.

## Edge cases / gotchas odkryte podczas pracy

- **`onSolved?` zostaje jako optional prop** w `feed-card.tsx` i
  `feed-card-grader.tsx` mimo że po tym kommicie nie ma żadnego
  konsumenta. Powód: jest to semantyczny event ("user solved this
  card") wywoływany z 5 ścieżek gradingu (AI done / self-grade
  ABCD / P-F / open-text / kratki). Wycinanie całego prop chain'u
  poszerzyłoby scope zmiany na 4 dependency arrays w grader bez
  benefitu — łatwiej dopisać konsumenta jutro niż wycinać+dopisywać
  na nowo. Per CLAUDE.md zasada "don't add error handling for
  scenarios that can't happen" — prop bez konsumenta nie jest
  defensywnym kodem, tylko zachowanym API surface.
- **`feed-hud.tsx` SKASOWANY w całości** — był dead code
  (`FeedHud` komponent nie był renderowany nigdzie, tylko helper
  `loadAutoAdvance()` był importowany w `feed-shell.tsx`).

## Decyzje podjęte w trakcie (inline)

- `[HUMAN]` 2026-04-30 — opcja A (kill switch), nie B (default OFF +
  ożyw chip), nie C (smart cancel pattern). Powód: user dał jasny
  sygnał frustracji + konkurencja edukacyjna nie używa autoscrolla +
  market window się zwęża (prościej dziś usunąć, jutro dopisać jeśli
  pojawi się druga strona feedbacku).
- `[AGENT]` 2026-04-30 — `onSolved?` callback chain pozostaje w
  `feed-card.tsx` + `feed-card-grader.tsx` jako optional API mimo
  braku konsumenta. Patrz "Edge cases" wyżej.

## Acceptance criteria

- [ ] `feed-shell.tsx` nie zawiera `handleSolved`, `AUTO_ADVANCE_MS`,
      `autoTimerRef`, ani importu `loadAutoAdvance`.
- [ ] `feed-hud.tsx` skasowany; brak referencji do `loadAutoAdvance` /
      `FeedHud` / `matura:feed:auto-advance` w całym `matura-app/src/`.
- [ ] Manual smoke (mobile + desktop): po max-points karta ZOSTAJE na
      ekranie; user przechodzi dalej tylko przez tap "Następne zadanie",
      swipe w górę, lub ↓ na klawiaturze.
- [ ] Manual smoke: scroll nie-max-points result (np. 1/2 pkt) także
      nie scrolluje automatycznie (regresja byłaby gdyby coś wyciekło).
- [ ] `npx tsc --noEmit && npm run lint && npm run build` zielone.
- [ ] Commit message zgodny z Conventional Commits + task file w tym
      samym commicie (docs-discipline hook).

## Next concrete step (if I walked away right now)

Code zrobiony. Pozostało: (1) `cd matura-app && npx tsc --noEmit && npm
run lint && npm run build` — gate verification, (2) update
`docs/state/current.md` (przenieść z In progress do Recently done
sekcji albo dopisać In progress dopóki PR niemerged), (3) commit
(Conventional Commits, scope `feed`, type `fix` bo bug-fix UX
frustracji) z task file w tym samym commicie, (4) push do origin
+ otworzyć PR do main z linkiem do task file w opisie.

## Open questions / needs user input

- (none)

## Research / sources actually used

- `matura-app/src/components/feed/feed-shell.tsx` — 3 mechanizmy
  scrolla zmapowane (auto-advance po max-points, initial scroll po URL,
  programmatic na user actions); tylko #1 jest wycinany.
- `matura-app/src/components/feed/feed-hud.tsx` — confirmed dead code
  via grep `grep -rn "FeedHud\b" matura-app/src/`.
- `matura-app/src/components/feed/feed-card-grader.tsx` — 5 call sites
  `onSolved?.({ isMax: ... })` przegrep'owane, callback łańcuch
  zachowany.
- Memory: `feedback_documentation_discipline.md` (entry mandatory),
  `product_progress_tracking_core.md` (retention rationale).
