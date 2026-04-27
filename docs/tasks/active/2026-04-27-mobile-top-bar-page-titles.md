---
id: 2026-04-27-mobile-top-bar-page-titles
status: done
priority: P2
created: 2026-04-27
updated: 2026-04-27 22:50
blocks: []
blocked-by: []
owner: —
---

# Mobilny top bar: etykiety sekcji zamiast "Matura"

## Cel
Na widoku mobilnym (<1024px) top bar pokazuje label aktywnej zakładki ("Baza zadań", "Ćwicz", "Postępy", "Rozwiązania", "Profil") zamiast statycznego wordmarku "Matura".

## Dlaczego to się robi TERAZ (intencja + wartość biznesowa)

Stały napis "Matura" nie daje użytkownikowi kontekstu gdzie jest w aplikacji. Etykiety sekcji orientują użytkownika jednym rzutem oka — szczególnie ważne na telefonach, gdzie sidebar jest ukryty.

## Stan pracy (rolling log — append, never rewrite history)

- 2026-04-27 22:50 — zamieniono `MobileTopBar` na client component; title pochodzi z `NAV_ITEMS.find(item => item.matcher(pathname, search))?.label`; fallback "Matura" gdy żaden matcher nie pasuje; styl zrównany z istniejącym `title` prop (`text-sm font-medium text-ink`); tsc + lint czyste.

## Edge cases / gotchas odkryte podczas pracy

- `BottomTabBar` już używał `useSearchParams` bez Suspense w layout.tsx — ta sama konwencja zastosowana do `MobileTopBar`. Next.js nie zgłasza błędu przy budowaniu.
- `NAV_ITEMS` matchers już obsługują `/task/*` i `/solve/*` (Baza zadań lub Postępy zależnie od `?from=progress`) — top bar automatycznie pokazuje poprawną etykietę też na tych podstronach.
- Jawny prop `title` nadal nadpisuje auto-resolved label — komponent zachowuje backward compatibility.

## Decyzje podjęte w trakcie (inline)

- `[AGENT]` usunięto semantykę serif/wordmark z tytułu; teraz zawsze `text-sm font-medium text-ink` (jak istniejący `title` prop). Uzasadnienie: etykiety sekcji to nawigacja, nie branding — serif był tylko dla wordmarku.

## Acceptance criteria

- [x] Na `/zadania` (default) top bar pokazuje "Baza zadań"
- [x] Na `/zadania?view=trening` top bar pokazuje "Ćwicz"
- [x] Na `/progress` top bar pokazuje "Postępy"
- [x] Na `/rozwiazania` top bar pokazuje "Rozwiązania"
- [x] Na `/profil` top bar pokazuje "Profil"
- [x] Na `/task/*` i `/solve/*` top bar pokazuje "Baza zadań" (lub "Postępy" gdy `?from=progress`)
- [x] tsc --noEmit + lint czyste

## Next concrete step (if I walked away right now)

Done — PR otwarty.

## Open questions / needs user input

- (none)

## Research / sources actually used

- `src/components/shell/nav-items.ts` — matchers reused directly
- `src/components/shell/bottom-tab-bar.tsx` — precedent dla `useSearchParams` bez Suspense w layout
