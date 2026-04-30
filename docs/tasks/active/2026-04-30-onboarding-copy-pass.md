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

## Edge cases / gotchas odkryte podczas pracy
- `/onboarding` jest skip-redirected dla zalogowanych w
  `onboarding/page.tsx:33-36` → tylko anon zobaczy te zmiany. Nie ma
  potrzeby dual-path testu (logged-in widzi tylko register card via
  direct URL, ale H2 i feature list są dla wszystkich).
- Feature #3 ("Algorytm dobiera kolejne zadania" / "wraca do tego, w
  czym jesteś słabszy") świadomie ZOSTAJE w istniejącej formie — to
  student-direct conversational voice (Spotify/TikTok-vibe "Algorytm",
  "podbić wynik" jako student-lingo). Future agents: NIE auto-formalizować
  tego copy. Dodano memory `feedback_landing_human_voice.md`.

## Decyzje podjęte w trakcie (inline)
- `[HUMAN]` 2026-04-30 — A/B/C OK, D rejected, E (landing subhead) =
  osobna sprawa większego redo. Zachować obecny landing copy ("Twój
  prywatny korepetytor w kieszeni") aż do landing-page task pickup.
- `[HUMAN]` 2026-04-30 — landing/marketing voice principle: short /
  personal / concrete / founder-named > EdTech clichés. Verbatim
  pitch saved jako voice anchor (`memory/project_founder_pitch_2026_04_30.md`).

## Acceptance criteria
- [x] 3 edycje aplikowane w 2 plikach
- [ ] `npx tsc --noEmit` zielone (verify before commit)
- [ ] `npm run lint` zielone (verify before commit)
- [ ] `npm run build` zielone (verify before commit)
- [ ] Commit z conventional message `fix(onboarding): tighten subhead
      + register copy (Krug+Zinsser pass)` na branchu
      `fix/onboarding-copy-pass`
- [ ] Push + PR — pending founder zgody (do not push without explicit
      "push" / "PR" w czacie)

## Next concrete step (if I walked away right now)
Run `cd matura-app && npx tsc --noEmit && npm run lint && npm run build`,
jeśli zielone — `git branch -m fix/onboarding-copy-pass` w worktree
`enchanted-vein`, then commit z message powyżej i `git status` żeby
potwierdzić. NIE pushować przed explicit founder ack.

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
