---
id: 2026-04-28-solve-nav-spacing
status: active
priority: P2
created: 2026-04-28
updated: 2026-04-28 00:00
blocks: []
blocked-by: []
owner: agent
---

# Większy odstęp wokół strzałek nawigacji w Ćwicz i Treningu

## Cel
W obu shellach: `gap-2` → `gap-4` między strzałkami (horyzontalnie);
wrapper `pt-2` przed `SequentialTaskNav` zamiast bezpośredniego sąsiedztwa z
przyciskami (wertykalnie). Dotyczy obu sekcji: instant-grade i photo-CTA.

## Dlaczego to się robi TERAZ

`[HUMAN]` 2026-04-28 — bezpośrednie życzenie foundera: "troszkę większy odstęp
pomiędzy strzałkami horyzontalnie oraz pomiędzy strzałkami a przyciskami
wertykalnie". Osobny PR do maina.

## Stan pracy (rolling log — append, never rewrite history)

- 2026-04-28 — zmieniono `gap-2` → `gap-4` w `SequentialTaskNav` w obu shellach;
  dodano `<div className="pt-2">` wrapper w obu sekcjach (instant + non-instant)
  w obu shellach; tsc + lint + build pending

## Edge cases / gotchas odkryte podczas pracy

- `space-y-3` na `SolveIntro` outer div ustawia `margin-top` via `> * + *` —
  wyższa specyficzność niż `mt-*` na dziecku; `mt-3` na starym wrapperze instant
  nie miało żadnego efektu. `pt-2` (padding wewnątrz wrappera) dodaje przestrzeń
  niezależnie od `space-y-3`.

## Decyzje podjęte w trakcie (inline)

- `[AGENT]` `gap-4` (16px) jako "troszkę większy" niż `gap-2` (8px) — proporcjonalny
  przyrost bez przesady.
- `[AGENT]` `pt-2` (8px padding) jako dodatkowy odstęp wertykalny — na tle istniejącego
  `space-y-3` (12px) daje łącznie 20px od przycisku do strzałek.

## Acceptance criteria

- [ ] `/solve/[id]` — strzałki mają więcej miejsca horyzontalnie i od przycisków
- [ ] `/trening/[id]` — to samo
- [ ] tsc + lint + build zielone
- [ ] PR do maina

## Next concrete step (if I walked away right now)

`cd matura-app && npx tsc --noEmit && npm run lint && npm run build`, potem commit +
`gh pr create --base main`.

## Open questions / needs user input

- (none)
