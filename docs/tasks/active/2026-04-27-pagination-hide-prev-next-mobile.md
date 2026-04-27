---
id: 2026-04-27-pagination-hide-prev-next-mobile
title: Ukryj przyciski prev/next paginacji na mobilce
status: done
branch: fix/pagination-hide-prev-next-mobile
---

## Cel

Wyrzucić przyciski "← Poprzednia" i "Następna →" z paginacji na urządzeniach mobilnych. Na mobilce wystarczą same numery stron — przyciski zajmują miejsce i są redundantne przy touch scroll.

## Dlaczego to się robi TERAZ

Prośba użytkownika 2026-04-27. Drobny UI declutter przed launchem.

## Acceptance

- Na mobilce (`< sm`) przyciski prev/next niewidoczne w obu miejscach paginacji
- Na desktopie (`sm+`) przyciski widoczne jak poprzednio
- Numerki stron działają na mobilce, wycentrowane

## Pliki

- `matura-app/src/components/task-browser/task-browser.tsx` — `PaginationControls`
- `matura-app/src/components/progress/progress-recent-attempts.tsx` — paginacja listy prób

## Stan pracy

### 2026-04-27 — DONE

**task-browser.tsx:** dodano `hidden sm:inline-flex` do obu przycisków (prev/next), usunięto wewnętrzne span z `sm:hidden`/`hidden sm:inline` bo nie potrzebne.

**progress-recent-attempts.tsx:** wrapper divy prev/next zmienione na `hidden sm:block`, grid nav uproszczony — usunięto `max-sm:grid-cols-2` i pozycjonowanie row/col na mobilce, środkowy div (numery) dostosowany do samodzielnego działania jako jedyny element na mobilce.

## Edge cases / gotchas

- W `progress-recent-attempts.tsx` grid używał `max-sm:row-start-2` dla numery stron bo prev/next były w row-1. Po ukryciu prev/next grid ma tylko 1 element na mobilce — usunięto te klasy i zostawiono tylko `sm:col-start-2 sm:row-start-1` dla desktopowego układu.
- `tsc --noEmit` przeszedł czysto po zmianach.

## Next concrete step

n/a — done
