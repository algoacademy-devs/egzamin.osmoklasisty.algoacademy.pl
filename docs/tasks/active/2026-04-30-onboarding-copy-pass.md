---
id: 2026-04-30-onboarding-copy-pass
status: active
priority: P2
created: 2026-04-30
updated: 2026-04-30 01:10
blocks: []
blocked-by: []
owner: devs@
---

# Onboarding copy minimal pass — Krug + Zinsser audit (A/B/C)

## Cel
Trzy publiczne onboarding surfaces (`/onboarding` intro card subhead +
register card H2 + register card feature #4 title) przepisane na czytelniejszą
formę po audycie "Don't Make Me Think" + "On Writing Well": parallelizm,
plural "postępy", konkretne benefity zamiast weasla.

## Dlaczego to się robi TERAZ (intencja + wartość biznesowa)
Ruch na `/onboarding` rośnie po przepięciu landing CTA (commit `ce955c6`
2026-04-29). Trzy konkretne defekty widoczne w copy: (1) słowo
"rozwiązanie" leciało dwa razy w sąsiednich zdaniach na intro cardzie
+ trzy razy "który/które" w jednym zdaniu, (2) H2 register card
obiecywał "pełen dostęp" które nic nie znaczy (anon ma już większość
funkcji), (3) feature #4 title "Postęp zapisany na zawsze" overclaim
+ kolidował z resztą UI gdzie używamy plural "Postępy". Niski-koszt
fix, wysoka-readability win, wcześniej niż kolejny duży landing redo.

## Stan pracy (rolling log — append, never rewrite history)
- 2026-04-30 01:00 — propozycja A/B/C/D/E przedstawiona founderowi.
  D (feature #3 algorithm-card rewrite) odrzucone bez modyfikacji,
  E (landing subhead rewrite) odsunięte do osobnej, większej dyskusji.
- 2026-04-30 01:05 — A/B/C zatwierdzone przez foundera, D rejected
  ("nie podoba mi się wgl"), E parked.
- 2026-04-30 01:10 — edycje zaaplikowane:
  - `onboarding-intro-card.tsx:17-20` — subhead split na dwa em-dash
    clauses, "który/które" usunięte, podwójne "rozwiązanie" usunięte,
    "ocenia się" passive → "wynik od razu", "AI, które" → "AI, która"
    (sztuczna inteligencja).
  - `onboarding-register-card.tsx:30-32` — feature #4 title
    "Postęp zapisany na zawsze" → "Postępy zapisane na koncie".
  - `onboarding-register-card.tsx:60` — H2 "otrzymać pełen dostęp"
    → "zapisać postępy".
- 2026-04-30 01:30 — commit `512e52f` (A+B+C bez D), pre-commit zielony.
- 2026-04-30 01:45 — founder doprecyzował: rejekt D na poprzednim kole
  ≠ "feature #3 zostaje na zawsze", tylko "ta konkretna propozycja
  była zła". Zaktualizowane `feedback_landing_human_voice.md` (pkt 7).
  Plus zapis `feedback_polish_chat_no_anglicisms.md` po zgłoszeniu
  niejasnego "sparkowane" w czacie.
- 2026-04-30 01:50 — druga iteracja feature #3, wariant **C**
  zatwierdzony przez foundera (`[HUMAN]`):
  - `onboarding-register-card.tsx:25-28` — body
    "Po każdej próbie wraca do tego, w czym jesteś słabszy — żeby
    najszybciej podbić wynik." → "Po każdej próbie celuje w twoje
    słabe strony — żeby jak najszybciej podbić wynik." Tytuł
    "Algorytm dobiera kolejne zadania" niezmieniony. Frazy "celuje
    w twoje słabe strony" + "jak najszybciej" zaimportowane wprost
    z founder pitch (`memory/project_founder_pitch_2026_04_30.md`).
- 2026-04-30 02:00 — commit `88e6a83` (feature #3 wariant C),
  pre-commit zielony.
- 2026-04-30 02:10 — odpalony dev server na porcie 3003 (3001 +
  3002 zajęte przez perfect-rudbeckia + longing-move worktrees),
  user testuje wizualnie. Note: `DEV_MOCK_USER_EMAIL` jest set
  → `/onboarding` redirectuje na `/zadania` server-side. Anon
  preview wymaga toggle envu lub innego sposobu.
- 2026-04-30 02:20 — scope expand: founder odkrył edge case na
  `/profil` — dla anon strona pokazuje placeholder ("Maturzysta",
  pusty email, **"Wyloguj się"** CTA prowadzący do
  algoacademy.pl/auth/logout który jest no-op dla nie-zalogowanego).
  Audit: `nav-items.ts:92-100` ma "Profil" tab bez auth-gate'u,
  middleware (`src/middleware.ts:20-22`) jawnie dopuszcza wszystkie
  page routes dla anon. Trust-killer: "Wyloguj się" sygnalizuje
  zalogowanie, gdy user nie jest zalogowany.
- 2026-04-30 02:25 — `[HUMAN]` potwierdził scope minimum: tylko
  swap "Wyloguj się" → "Zaloguj się" gdy `!user`. Nie ruszamy
  avatar/heading/MaturaGoalToggle/BetterModelSupportCard/postępy —
  wszystkie działają anon-friendly (localStorage-first, sync na
  login). Aplikuję 3 edycje w `src/app/profil/page.tsx`:
  - import `buildLoginUrl` obok `buildLogoutUrl`
  - drop unused const `logoutUrl` (inline w JSX teraz)
  - conditional render single `<a>` z ternaries dla href / icon paths
    / label, lucide log-in icon (door-on-right + arrow-IN) dla
    anon, log-out icon (door-on-left + arrow-OUT) dla zalogowanego.
- 2026-04-30 02:35 — commit `547ee4d` (`/profil` Wyloguj↔Zaloguj),
  pre-commit zielony.
- 2026-04-30 02:50 — founder testuje na dev 3003 (po toggle
  `DEV_MOCK_USER_EMAIL` off + nuke `.next`): widzi Stripe support
  card na anon /profil → "absolutnie absurdalne kazac niezalogowanemu
  placic". Decyzja: scope expand x2 — hide `BetterModelSupportCard`
  dla anon w `src/app/profil/page.tsx:67-71` (`{user && !isPremium ? ...`
  zamiast `{!isPremium ? ...`). Plus founder rewija kontekst do
  /onboarding i wraca z preferencją: H2 "Załóż konto, żeby zapisać
  postępy" niech wróci do "Załóż konto, żeby otrzymać pełen dostęp"
  — original był "duzo lepsze" w jego ocenie po teście live. Revert
  B z copy pass aplikowany w `onboarding-register-card.tsx:60`.
- 2026-04-30 03:00 — voice principle stoi (feedback memory bez
  zmian); to NIE jest exception, tylko preferencja foundera po
  faktycznym przejściu flow. Decyzja zarejestrowana jako
  `[HUMAN]` override punktowy, nie unfix principle.

## Edge cases / gotchas odkryte podczas pracy
- `/onboarding` jest skip-redirected dla zalogowanych w
  `onboarding/page.tsx:33-36` → tylko anon zobaczy te zmiany. Nie ma
  potrzeby dual-path testu (logged-in widzi tylko register card via
  direct URL, ale H2 i feature list są dla wszystkich).
- Feature #3 ("Algorytm dobiera kolejne zadania" / "wraca do tego, w
  czym jesteś słabszy") początkowo zinterpretowane jako "świadomie
  zachować" — błędny readout, founder później doprecyzował. Pkt 7
  w `feedback_landing_human_voice.md` nowo dodany żeby przyszły agent
  nie powtórzył tego błędu.
- `/profil` jest dostępny dla anon (middleware `src/middleware.ts:20-22`
  jawnie dopuszcza wszystkie page routes; nav `nav-items.ts:92-100`
  pokazuje "Profil" tab bez gate'u). Anon ląduje na placeholderowej
  stronie ze sztucznymi danymi. Po fixie:
  - heading "Maturzysta" + initial "M" zostaje (placeholder OK do
    momentu zalogowania, dane się zsynchronizują)
  - email line nadal renderuje pusty `<p>` dla anon (kosmetyczny
    defekt; explicitly NIE fixowane w tej iteracji per scope)
  - `MaturaGoalToggle` działa anon-friendly (localStorage)
  - `BetterModelSupportCard` renderuje się dla anon (w teorii Stripe
    payment bez konta jest możliwy; explicitly NIE fixowane per scope)
  - "Twoje postępy" link działa (desktop only, /progress czyta
    localStorage attempts dla anon)
  - "Wyloguj się" → "Zaloguj się" gdy `!user` (jedyna zmiana w tej
    iteracji)

## Decyzje podjęte w trakcie (inline)
- `[HUMAN]` 2026-04-30 — A/B/C OK, D (pierwsza wersja) rejected,
  E (landing subhead) = osobna sprawa większego redo. Zachować
  obecny landing copy ("Twój prywatny korepetytor w kieszeni") aż
  do landing-page task pickup.
- `[HUMAN]` 2026-04-30 — landing/marketing voice principle: short /
  personal / concrete / founder-named > EdTech clichés. Verbatim
  pitch saved jako voice anchor (`memory/project_founder_pitch_2026_04_30.md`).
- `[HUMAN]` 2026-04-30 — D-rejekt znaczył "ta konkretna propozycja
  zła", NIE "feature #3 zostaje". Druga iteracja, wariant C
  (tytuł nietknięty + body w pitch voice) zatwierdzony.
- `[AGENT]` 2026-04-30 — wariant C wybrany nad A (minimal fix
  anaphor) i B (full restructure title-as-benefit) bo zachowuje
  buy-in foundera na tytule "Algorytm dobiera kolejne zadania"
  i jednocześnie podnosi voice w body przez import z pitcha.

## Acceptance criteria
- [x] 3 edycje aplikowane w 2 plikach (commit `512e52f`)
- [x] tsc / eslint / build zielone na commit `512e52f`
- [x] Commit `512e52f` z conventional message
      `fix(onboarding): tighten subhead + register copy (Krug+Zinsser pass)`
- [x] Druga iteracja feature #3 (wariant C) aplikowana, commit `88e6a83`
- [x] `/profil` swap Wyloguj↔Zaloguj dla anon, commit `547ee4d`
- [x] BetterModelSupportCard hide for anon (post live-review)
- [x] H2 revert "pełen dostęp" (post live-review)
- [ ] Czwarty commit z message
      `fix: post-pass tweaks per founder review (profil + onboarding H2)`
- [ ] Push + PR — pending founder zgody (do not push without explicit
      "push" / "PR" w czacie)

## Next concrete step (if I walked away right now)
Drugi commit gotowy na branchu `fix/onboarding-copy-pass` (rebase main
nie potrzebny, branch siedzi na `e2d6392 = origin/main`). Founder ack
na push wymagany — czekać na "push" lub "PR" w czacie. Po push:
`git push -u origin fix/onboarding-copy-pass` + opcjonalnie
`gh pr create` z conventional title.

## Open questions / needs user input
- Czy feature #3 ("Algorytm dobiera kolejne zadania") wymaga w przyszłości
  rewordowania jednak? Founder odrzucił D na 2026-04-30 ale nie wykluczył
  iteracji. Park do landing-page redo.
- `maturamatma.pl` URL w founder pitch — to inna domena niż `matura.algoacademy.pl`?
  Aspirational? Mirror? Confirm przed użyciem w jakimkolwiek committable
  copy. Mirror w memorii `project_founder_pitch_2026_04_30.md`.

## Research / sources actually used
- Krug, "Don't Make Me Think Revisited" (3rd ed.) — self-evident, conventions
  beat novelty, action-feedback model.
- Zinsser, "On Writing Well" (30th anniv.) — cut every word that serves
  no function; relative clauses are usually verbs in disguise; passive
  voice = weasel.
- `memory/feedback_landing_human_voice.md` (created this session) — founder
  principle, future copy work cite this.
