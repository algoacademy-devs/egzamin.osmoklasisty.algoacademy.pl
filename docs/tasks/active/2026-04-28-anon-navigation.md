---
id: anon-navigation
started: 2026-04-28
branch: fix/anon-navigation
status: in-progress
---

# Cel

Nawigacja (BottomTabBar + Sidebar + MobileTopBar) widoczna dla niezalogowanych użytkowników na wszystkich stronach aplikacji z wyjątkiem landingu (`/`).

# Dlaczego to się robi TERAZ

Middleware jest już w pełni otwarty — anon users mogą przeglądać `/zadania`, `/trening`, `/solve/*` itd. bez logowania. Ale layout.tsx pokazywał shell nawigacyjny tylko dla zalogowanych, więc anon widzieli strony bez żadnej nawigacji — brak orientacji w aplikacji.

# Acceptance criteria

- [ ] Anon user na `/zadania` widzi BottomTabBar (mobile) i Sidebar (desktop)
- [ ] Anon user na `/solve/[id]` widzi nawigację
- [ ] Anon user na `/trening` widzi nawigację
- [ ] Sidebar dla anon: zamiast „Wyloguj" i nazwy usera — przycisk „Zaloguj się"
- [ ] Landing page `/` nadal full-bleed bez shell nawigacyjnego (design single-viewport)
- [ ] Zalogowani userzy — bez zmian w zachowaniu
- [ ] `tsc --noEmit && npm run lint && npm run build` przechodzą

# Podejście

**Middleware header approach** — middleware ustawia `x-pathname` jako request header przy każdym `NextResponse.next()`. Layout.tsx czyta ten header via `headers()` z `next/headers` i decyduje, czy renderować shell. Shell pojawia się na wszystkich stronach OPRÓCZ `/`.

Alternatywy odrzucone:
- **Route groups `(app)`**: wymagałoby przeniesienia ~10 plików, duże ryzyko regresji
- **Zawsze pokazuj shell + zmiana landing page**: naruszałoby single-viewport landing (52px top + 64px bottom bar byłyby odliczone od `min-h-svh`)
- **Tylko CSS hide/show**: layout musi wiedzieć wcześniej (SSR), nie może polegać na client-side pathname

# Pliki do zmiany

1. `matura-app/src/middleware.ts` — dodaje `x-pathname` request header na finalnym `NextResponse.next()`
2. `matura-app/src/app/layout.tsx` — czyta `x-pathname`, buduje `loginUrl` dla anon, zmienia `user ? shell : children` na `showShell ? shell : children`
3. `matura-app/src/components/shell/sidebar.tsx` — nowy prop `loginUrl?: string`, w slocie użytkownika pokazuje „Zaloguj się" gdy brak `logoutUrl`

# Stan pracy

## 2026-04-28 — kod kompletny, pending weryfikacja

- [x] `middleware.ts` — dodany `x-pathname` request header na ostatnim `NextResponse.next()`
- [x] `layout.tsx` — import `buildLoginUrl` + `headers`, `currentPathname`/`showShell`/`loginUrl`, JSX zmieniony z `user ?` na `showShell ?`, sidebar dostaje `logoutUrl` / `loginUrl` conditional
- [x] `sidebar.tsx` — prop `logoutUrl` teraz optional, nowy prop `loginUrl?: string`; slot użytkownika: jeśli `logoutUrl` → avatar + Wyloguj, jeśli `loginUrl` → przycisk „Zaloguj się", else null

# Edge cases / gotchas

- **`x-pathname` jest request headerem, nie response headerem** — `NextResponse.next({ request: { headers: ... } })` propaguje do `headers()` w server componentach. Zwykłe `response.headers.set()` nie.
- **Middleware matcher excludes `_next/static`, `favicon.ico`** — te ścieżki nie przejdą przez middleware, ale layout też dla nich nie renderuje, więc OK.
- **Fallback gdy brak `x-pathname`**: default `"/"` → `showShell = false` → landing behavior. Bezpieczny fallback.
- **Logged-in users on `/`**: middleware redirectuje do `/trening`, więc layout nigdy nie renderuje `/` dla zalogowanych. Poprawne.

# Next concrete step

Weryfikacja: `cd matura-app && npx tsc --noEmit && npm run lint && npm run build`. Potem commit + PR do main.
