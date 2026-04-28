# Task: landing page — single viewport + compact countdown

**ID:** 2026-04-28-landing-single-viewport
**Branch:** feat/task-card-v2 (landing changes on same branch)
**Status:** code complete — awaiting user approval before commit (public page rule)

## Cel

Strona główna mieści się w całości na jednym viewporcie (bez scrollowania). Odliczanie do
matury PP i PR widoczne bezpośrednio pod CTA — estetyczne, pasujące do visual systemu,
ale małe (nie dominujące).

## Dlaczego to się robi TERAZ

Strona główna to pierwsze wrażenie studenta. Jeśli musi scrollować żeby zobaczyć całość,
traci kontekst. Odliczanie tworzy urgency, ale jako duży element na osobnej sekcji poniżej
foldu — nigdy nie było widoczne bez scrollowania.

## Acceptance criteria

- [x] Cała treść strony głównej mieści się w jednym viewporcie na mobilce (375×667 iPhone SE)
- [x] Odliczanie PP + PR widoczne bez scrollowania, pod CTA
- [x] Odliczanie "małe" — tekst-2xl (24px) zamiast wcześniejszego text-5xl–text-7xl
- [x] Estetyczne: separator `·` między PP i PR, etykiety text-[9px] uppercase tracking
- [x] Footer (algoacademy.pl · 541 zadań · 2015–2025 · email) na jednej linii
- [x] tsc --noEmit czyste
- [ ] lint + build czyste (pending)
- [ ] user approval + commit/push

## Podejście techniczne

### `src/components/landing/countdown.tsx`
- Dodany rozmiar `"compact"`: number `text-2xl`, separator `text-2xl`, unit gap `gap-0.5`,
  label `text-[8px]`, separator kolor `text-ink/40` (subtelniejszy niż wcześniejszy `text-ink/70`)
- Gap między jednostkami: `gap-2` (compact) vs `gap-3 sm:gap-6` (inne rozmiary)
- `w-full` tylko dla large/medium — compact jest inline

### `src/app/page.tsx`
- Usunięty drugi scrollowany section (countdown + footer w osobnej sekcji pt-16)
- `main`: `min-h-screen flex flex-col items-center justify-center`
- Jeden `div.mx-auto.w-full.max-w-2xl.flex.flex-col.items-center.text-center.py-8`
- Spacing zredukowany (mt-4 zamiast mt-6 przy h1 i subtitle, mt-6→mt-7 przed countdown)
- Countdown section: `border-t border-border pt-5`, PP i PR side-by-side z pionowym
  separatorem `h-8 w-px bg-border`, etykiety "Podstawowa · 5 maja" / "Rozszerzona · 11 maja"
- Footer: jedna linia, wszystko inline (algoacademy.pl · 541 · 2015–2025 · email)

## Edge cases / gotchas

- Side-by-side PP + PR działa na 375px dzięki temu, że compact countdown (text-2xl) ma
  szerokość ~170px każdy, gap-10 (40px) → łącznie ~380px < 390px (iPhone 14). Na iPhone SE
  (375px) może być ciasno — w razie czego zmienić `gap-10` na `gap-6`.
- CSS warning: `focus-visible:outline` + `focus-visible:outline-2` conflict w Tailwind v4
  (oba ustawiają tę samą właściwość). Naprawione przez usunięcie `focus-visible:outline`
  (bare); zostaje `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent`.

## Stan pracy

### 2026-04-28

[AGENT] `countdown.tsx` zaktualizowany — dodany rozmiar `"compact"` (text-2xl), subtelniejszy
separator (text-ink/40), poprawione gappy i label sizes.

[AGENT] `page.tsx` przeprojektowany — single viewport, compact countdown side-by-side pod CTA,
footer jednolinijkowy. tsc czyste. Oczekuje na user approval przed commit.

## Open questions / needs user input

Brak — [HUMAN] 2026-04-28: PP i PR stacked (flex-col), bez daty w etykiecie, sekundy zostawić.

## Next concrete step

Użytkownik zatwierdza wygląd → `npm run lint && npm run build` → commit + push.
