# Task: solve/browser nav UX fixes

**ID:** 2026-04-28-solve-browser-nav-ux
**Branch:** fix/rubric-highlight-zero (piggyback)
**Date:** 2026-04-28
**Status:** DONE

---

## Cel

Trzy poprawki UX w widoku bazy zadań (`/solve/[id]` + `/task/[id]`):

1. Duplikat przycisku "Sprawdź statystyki zadania" przy złej odpowiedzi ABCD/TF
2. Flash chipów metadanych (PP·rok, Zadanie N, N pkt, typ) nad zdjęciem przy nawigacji "Następne zadanie"
3. Brak linku nawigacyjnego w obu widokach — użytkownik nie wiedział jak wrócić

## Dlaczego to się robi TERAZ

Bezpośrednia prośba użytkownika 2026-04-28. Małe, samowystarczalne poprawki,
nie blokują żadnej innej pracy.

---

## Acceptance criteria

- [x] "Sprawdź statystyki zadania" pojawia się dokładnie raz po złej odpowiedzi instant-grade
- [x] Chipy PP·rok / Zadanie N / N pkt / typ nie pokazują się w SolveIntro (usunięte)
- [x] `/solve/[id]` — górny lewy róg: link "Treść zadania" → `/task/[id]`
- [x] `/task/[id]` — górny lewy róg: link "Lista zadań" widoczny na mobile (było `hidden sm:inline-flex`)
- [x] tsc clean, lint clean (0 errors)

---

## Decyzje podjęte w trakcie

- **[HUMAN] 2026-04-28**: zmiany tylko w `/solve/[id]` i `/task/[id]` — NIE ruszać widoków `/trening/*` (ćwicz)
- **[AGENT]**: Duplikat: był jeden przycisk przed footrem (prawidłowy) + jeden w środku footera (zbędny) — usunięto ten drugi (linia ~2905 przed edycją)
- **[AGENT]**: Chipy usunięte z SolveIntro — "czasami" = flash podczas auto-redirect intro→result gdy następne zadanie ma max wynik z poprzedniej próby
- **[AGENT]**: import `formatTaskType` usunięty z solve-task-shell.tsx (stał się zbędny)

## Edge cases / gotchas

- `ZadaniaBackLink` w `/task/[id]` był `hidden sm:inline-flex` — widoczny tylko na desktopie. Zmieniono na `inline-flex` (zawsze widoczny). Fallback `<Link href="/zadania">` (w `<Suspense>`) nie miał tej klasy — jest prawidłowy.
- Link "Treść zadania" w solve shell nie korzysta z ZadaniaBackLink — wskazuje bezpośrednio `/task/${task.id}`, bez zachowania filtrów bazy (celowe, nie wracamy do listy).

## Stan pracy

- **2026-04-28 ~session**: Wszystkie 4 zmiany + tsc/lint zielone. DONE.

## Next concrete step

Commit + merge do main.
