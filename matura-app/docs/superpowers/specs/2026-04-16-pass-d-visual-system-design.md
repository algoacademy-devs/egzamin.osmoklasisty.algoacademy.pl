# Pass D — System wizualny

**Status:** Draft (do akceptacji)
**Data:** 2026-04-16
**Scope:** matura-app (Next.js)

## Kontekst

Aplikacja matura-app ma current visual layer ocenione przez użytkownika jako "wygląda dramatycznie źle / random gradients / AI slop / random kolorowe badge / yellow gradient w tle". Przed redesignem flow / informacji potrzebny jest reset systemu wizualnego — fundament dla kolejnych passów (A — home, C — grading result, B — solve page).

Pass D **nie zmienia żadnego layoutu**. Wprowadza tokeny i reguły. Migracja konkretnych komponentów następuje w passach konsumentach (A/B/C).

## Decyzja kierunku

**Editorial / Stripe Press** (zwane "B" w brainstormingu) — cieplejsza cream baza, system serif w treści matematycznej i nagłówkach, system sans w UI, restrained terracotta akcent, borders zamiast cieni.

Odrzucone: A — Linear/Vercel (chłodne mono, zbyt techniczne na content matematyczny).

## Tokeny (do `src/app/globals.css` w bloku `@theme`)

### Kolory

| Token | Hex | Użycie |
|---|---|---|
| `--color-ground` | `#F7F3EC` | Tło stron (page background) |
| `--color-surface` | `#FFFCF6` | Karty, panele, inputy |
| `--color-surface-raised` | `#FFFFFF` | Modale, popovery (rzadko) |
| `--color-ink` | `#1C1917` | Tekst primary, primary button bg |
| `--color-ink-muted` | `#57534E` | Tekst secondary |
| `--color-ink-subtle` | `#78716C` | Meta, etykiety, podpisy |
| `--color-border` | `#E8DFCF` | Wszystkie borders default |
| `--color-border-strong` | `#D6CCB7` | Hover borders, focus rings |
| `--color-chip` | `#EFE7D7` | Bg dla cream pill chips, bg paska postępu |
| `--color-accent` | `#B45309` | Primary CTA tint, fill paska postępu |
| `--color-success` | `#15803D` | Status zaliczony / wynik ≥80% |
| `--color-warning` | `#B45309` | Status wymaga uwagi |
| `--color-danger` | `#B91C1C` | Status błąd / wynik <40% |

Stanowe (`success/warning/danger`) **tylko** dla statusów. Nigdy dla dekoracji.

**Uwaga**: `--color-accent` i `--color-warning` mają intencjonalnie ten sam hex (terracotta). Mamy w palecie tylko jeden ciepły kolor — używany jako "primary action" *i* jako "wymaga uwagi". Te kontekstowe użycia się nie nakładają (akcent na CTA, warning na pasku postępu w żółtej strefie), więc nie tworzą konfliktu wizualnego. Trzymamy je jako osobne tokeny semantyczne na wypadek przyszłej zmiany jednego z nich.

### Typografia

```css
--font-serif: "Charter", "Iowan Old Style", "Georgia", serif;
--font-sans: "Aptos", "Inter Variable", "Inter", "Segoe UI", system-ui, sans-serif;
--font-mono: ui-monospace, "JetBrains Mono", "Menlo", monospace;
```

Wszystkie z system stack — żadnego font-load. Aptos jest już fontem domyślnym (zachowujemy).

Skala (rem-based):

| Klasa | px | line-height | Użycie |
|---|---|---|---|
| `text-xs` | 11 | 1.5 | meta, etykiety, dates |
| `text-sm` | 13 | 1.55 | small body, button label |
| `text-base` | 15 | 1.55 | body |
| `text-lg` | 17 | 1.4 | subhead |
| `text-xl` | 20 | 1.35 | section heading |
| `text-2xl` | 24 | 1.25 | page title (h1) |
| `text-3xl` | 32 | 1.2 | display (score badge) |

**Reguła użycia serif** — tylko dla:
- Treści matematycznej zadań (`task.title`, body zadania)
- Nagłówków stron (h1, h2)
- Dużych liczb wyniku (score badge "4/6")

Wszystko inne (UI, body paragraf, meta, buttons, chips): sans.

**Tabular nums** — każda liczba w UI (punkty, %, daty, Elo, zad. numer) → `font-variant-numeric: tabular-nums`.

### Promienie

| Token | px | Użycie |
|---|---|---|
| `--radius-sm` | 4 | atomy: buttons, inputs, cards |
| `--radius-pill` | 999 | chips, badges, progress fills |

Maks. 2 promienie w widoku. Nie używamy `rounded-2xl`, `rounded-3xl`.

### Cienie

Default: **brak**. Zamiast cieni → borders.

Wyjątki funkcjonalne:
- `--shadow-sticky: 0 1px 0 rgba(28,25,23,0.06)` — sticky headers/footers (1px linia)
- `--shadow-modal: 0 8px 24px -8px rgba(28,25,23,0.18)` — modale, popovery

Brak `shadow-xl`, blob shadows, glowing shadows.

### Motion

| Token | Czas | Easing |
|---|---|---|
| `--motion-fast` | 120ms | ease-out (hover, focus) |
| `--motion-base` | 200ms | ease-out (transitions) |
| `--motion-slow` | 400ms | ease-out (sheet/modal open) |

Brak springs, bounce, spring physics. Brak transitions na elementach które ich nie wymagają.

## Atomy (baseline patterns)

Stosowane przez Tailwind utility classes inline. Ekstrakcja do `src/components/ui/` dopiero gdy atom powtarza się 3+ razy.

### Button

| Wariant | Klasy |
|---|---|
| Primary | `bg-ink text-surface rounded-sm py-2.5 px-4 text-sm font-medium hover:bg-ink/90` |
| Secondary | `bg-surface text-ink border border-ink rounded-sm py-2.5 px-4 text-sm font-medium` |
| Ghost | `text-ink-muted underline underline-offset-3 hover:text-ink` |

Brak hover scale. Brak transform animations.

### Card

```
bg-surface border border-border rounded-sm p-5
```

Hover (gdy klikalna): `border-border-strong`. Brak shadow.

### Chip / pill badge

| Wariant | Klasy |
|---|---|
| Default | `text-xs bg-chip text-ink-muted px-2.5 py-1 rounded-pill` |
| Active | `text-xs bg-ink text-surface px-2.5 py-1 rounded-pill` |
| Outline | `text-xs bg-transparent border border-border text-ink-muted px-2.5 py-1 rounded-pill` |

Jeden ton dla nieaktywnych. Mega_tag/sub_tag rozróżniamy tekstem, nie kolorem.

### Progress bar

```
<div class="h-1.5 bg-chip rounded-pill overflow-hidden">
  <div class="h-full rounded-pill" style="width:62%;background:var(--color-accent)" />
</div>
```

Kolor fill = `accent` dla "neutralny postęp" lub stanowy gdy klasyfikujemy mastery:
- `<40%` → `--color-danger`
- `40-79%` → `--color-accent` (warning)
- `≥80%` → `--color-success`

### Input

```
bg-surface border border-border rounded-sm px-3 py-2.5 text-sm
focus:border-ink-muted focus:outline-none
```

Brak focus rings, brak focus shadow.

### Score badge

```html
<div class="font-serif text-3xl font-medium tabular-nums text-ink">
  4<span class="text-ink-subtle text-lg">/6</span>
</div>
```

### Meta etykieta

```
text-xs uppercase tracking-[0.08em] text-ink-subtle
```

Używana **oszczędnie** — jako label nad sekcją, nie jako ornament na każdym ekranie.

## Anti-AI-slop reguły

### Twarde (do PR review)

1. **Brak gradientów** — żadnych `bg-gradient-*`, radial backgrounds, multi-color teł, blob shadows (`blur-3xl`).
2. **Brak shadow-as-decoration** — cienie tylko gdy funkcjonalnie potrzebne (sticky header/footer, modal). Default = border.
3. **Brak rainbow-tags** — chipy mają jeden ton. Mega_tag/sub_tag różnicowane TEKSTEM, nie kolorem.
4. **Brak ALL-CAPS eyebrów wszędzie** — meta etykiety używamy oszczędnie, nie jako ornament każdej sekcji.
5. **Brak amber/blue "tip" boxów** — żadnych `bg-amber-50` "💡 Wskazówka:" kontenerów.
6. **Maks. 2 promienie w widoku** — `4px` + `999px`. Nie miksujemy `rounded-2xl/lg/3xl`.
7. **Liczby = tabular-nums** wszędzie gdzie liczby wyświetlamy w kolumnach lub porównywalnie.
8. **Akcent (terracotta) oszczędnie** — primary CTA, fill paska postępu, accent text. Nigdy dekoracja.

### Miękkie

9. **Emoji są opcjonalne, intencjonalne** — używane rzadko, jako **celebracja momentu** (po zaliczonym zestawie zadań, po pierwszym 100% w danym tagu). Nie jako codzienny ornament UI. Decyzja każdorazowo: czy to wnosi "świeżość 2026" czy AI-slop. Default: nie używamy.
10. **Polish copy ścisły** — żadnych "Twoja podróż edukacyjna 🚀" / "Świetna robota! ✨" / "Czas na wyzwanie!". Pisz jak dobry nauczyciel: konkretnie, bez motywacyjnego waty.

## Implementacja

### Pliki do zmiany

| Plik | Zmiana |
|---|---|
| `src/app/globals.css` | Dodaj wszystkie tokeny do bloku `@theme inline` (kolory, fonts, radii, shadows, motion). Ustaw default `body { background: var(--color-ground); color: var(--color-ink); font-family: var(--font-sans); }` |
| `src/app/layout.tsx` | Usuń obecny user-bar styling z hardcoded zinc-/border-b/. Zmień na `bg-surface border-b border-border text-ink-subtle text-sm`. Body baseline wynika z globals.css. |
| `matura-app/CLAUDE.md` | Dodaj sekcję "Visual system" z 1-linijkowym summary + linkiem do tego spec'a. |
| `.gitignore` (root) | Dodaj `.superpowers/` (artefakty visual companion'a, lokalne). |

### Pliki NIE migrowane w Passie D

Każdy komponent w `src/components/**` — migracja w ramach swojego konsumenta-passa:
- `src/components/progress/progress-summary.tsx` → migrowana w Pass A
- `src/components/task-browser/task-browser.tsx` → migrowana w Pass A
- `src/components/solve/solve-task-shell.tsx` → migrowana w Pass B (po Option B w scraperze)
- `src/components/solve/solve-preview-shell.tsx` → migrowana w Pass B
- `src/components/task-detail/*` → migrowana w Pass A (jako that home page links to detail)

## Out of scope dla Passa D

- Konkretne układy stron (home, solve, task detail) → Pass A/B/C
- Animacje wyniku grading → Pass C
- Ikony zestaw / biblioteka → używamy inline SVG ad-hoc
- Dark mode → out of scope (single user, day-time use)
- i18n → out of scope (Polish only)
- Migracja `task-browser`/`solve-task-shell` w Passie D — to wielogodzinna robota, należy do passów konsumentów

## Akceptacja Passa D

Done gdy:

- [ ] Tokeny w `globals.css` (Tailwind v4 generuje utility classes)
- [ ] `layout.tsx` body i user-bar używają nowych tokenów
- [ ] `.gitignore` zawiera `.superpowers/`
- [ ] Sekcja "Visual system" w `matura-app/CLAUDE.md`
- [ ] `npx tsc --noEmit && npm run lint && npm run build` przechodzi
- [ ] Spec zaakceptowany przez użytkownika

## Co NIE jest oczekiwane po Passie D

- Cała aplikacja NIE wygląda jeszcze nowo. Tokeny są fundamentem; reszta wyglądu zmienia się dopiero gdy konkretna strona jest migrowana w swoim passie.
- Task browser, progress page, solve page — wciąż wyglądają jak teraz. Fix naprawdę widoczny pojawia się w Passie A.
