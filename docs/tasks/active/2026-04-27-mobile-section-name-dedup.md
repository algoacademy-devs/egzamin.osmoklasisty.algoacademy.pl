---
id: 2026-04-27-mobile-section-name-dedup
title: Usunięcie powtórzeń nazw sekcji na mobilce
status: done
branch: fix/mobile-section-name-dedup
---

## Cel

Na mobilce nazwa sekcji (np. "Baza zadań") pojawiała się dwa razy: w bottom tab bar
i jako h1 w treści strony. Cel: jeden raz, na górze ekranu, w font-serif.

## Dlaczego to się robi TERAZ

Drobny UX ból zgłoszony przez założyciela 2026-04-27. Łatwy fix przed launchem.

## Acceptance

- Na /zadania, /progress, /rozwiazania, /zadania?view=trening — MobileTopBar pokazuje
  nazwę sekcji (font-serif text-[22px]) zamiast "Matura"
- h1 na tych stronach jest niewidoczny na mobilce (hidden lg:block), widoczny na desktopie
- Na /task/* i /solve/* MobileTopBar nadal pokazuje "Matura" (brak dokładnego matcha)
- tsc --noEmit bez błędów

## Decyzje podjęte w trakcie

- [AGENT] MobileTopBar → client component z usePathname + useSearchParams (ten sam wzorzec co BottomTabBar)
- [AGENT] Dopasowanie TYLKO dla dokładnych ścieżek głównych nav (nie sub-pages) — na /task/* wróć do "Matura"
- [AGENT] font-serif text-[22px] — taki sam jak h1 "Baza zadań", większy niż poprzednie text-lg (18px)
- [AGENT] h1 sekcji: hidden lg:block (znika mobilka, widoczne desktop)

## Stan pracy

- 2026-04-27: DONE. 5 plików zmienionych: mobile-top-bar.tsx (client component z URL-matching),
  task-browser.tsx + zadania/page + progress/page + rozwiazania/page (hidden lg:block na h1).
  tsc clean. PR otwarty.

## Next concrete step

DONE — merged lub oczekuje na merge.
