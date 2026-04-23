# Prototype walkthrough — 2026-04-23

Checklist do ręcznego przejścia przez wszystko co zmieniliśmy w sesji
2026-04-23 (17 z 26 zdiagnozowanych bólów zaadresowane — reszta w
"nieruszone" na końcu).

**Żeby użyć:** odpal `npm run dev` w `matura-app/`, otwórz
http://localhost:3000, i fajkuj kolejne pozycje jak je zweryfikujesz.
Każda sekcja = jeden ekran + jeden commit-cluster.

**Hashe commitów dzisiejszej sesji** (na wypadek rollbacku):

| Commit | Co |
|---|---|
| `207e51d` | docs(ui): audit + plan + agent refs |
| `3a45e76` | fix(home): home slop removed |
| `d2901dc` | fix(solve): intro simplified |
| `91c3565` | fix(grading): accordion + diag hide |
| `576b41a` | feat(grading): thumbs feedback |
| `4a0b536` | fix(browser): columns + counter |
| `d8057a7` | feat(grading): progress bar + reveal |
| `7234012` | docs(changelog): daily entry |

---

## 1. `/zadania` (home dashboard po zalogowaniu)

Bóle: **#1, #2, #3, #6** · Commit: `3a45e76`

### Co zniknęło

- [ ] Brak dużego banner *"Zostało X dni do matury"*
- [ ] Brak paragrafu *"Zacznij od jednego zadania. AI oceni je w ~15 sekund."*
- [ ] Brak triptych **SERIA / WBITE / PUNKTY** z zerami
- [ ] Brak in-page tabs *"Home / Baza zadań"* na górze (sidebar jest sole nav)

### Co widać teraz (w kolejności od góry)

- [ ] **"Na dziś · wybrane dla Ciebie"** — eyebrow + 1-3 karty polecanych zadań
- [ ] **"Słabe tematy · do powtórki"** — pod spodem jako kontekst (jeśli masz attempts)
- [ ] Link **"Postęp →"** obok słabych tematów

### Co sprawdzić

- [ ] Sidebar *"Home"* link → `localhost:3000/zadania` (dashboard view)
- [ ] Sidebar *"Baza"* link → `localhost:3000/zadania?view=browser` (tabela)
- [ ] Przełączanie między nimi nie pokazuje już zdublowanej nawigacji

---

## 2. `/zadania?view=browser` (baza zadań — tabela)

Bóle: **#12, #13, #15** · Commit: `4a0b536`

### Column headers

- [ ] **"Zdało"** zamiast *%CKE* (z zachowanym tooltipem info)
- [ ] **"Twój wynik"** zamiast *Twój %* (szersza kolumna bo tekst dłuższy)

### Counter (pozycja kluczowa)

- [ ] *"Pokazuje X z Y zadań"* jest **cienką linijką pod filtrami / pill'ami** (nie w hero obok tytułu)
- [ ] *"Z zapisanym wynikiem"* (progress signal) **zniknął z browsera** — należy do `/progress` / home
- [ ] Liczba `X` boldowana, `Y` muted → wizualnie "filtered count out of total"

---

## 3. `/solve/[id]` — intro/capture phase (przed zdjęciem)

Bóle: **#16, #17, #19, #20, #21, #22** · Commit: `d2901dc`

Najlepiej wejść na jakieś otwarte zadanie (np. z geometrii PR) żeby nie było
instant-grade ABCD.

### Heading section

- [ ] **Brak** dużego `<h1>` *"Rozwiąż zadanie na kartce"*
- [ ] **Brak** paragrafu *"Gdy skończysz — zrób zdjęcie. AI oceni je..."*
- [ ] Od razu widać **task card** (chips z meta + treść + link do PDF)
- [ ] (Inspekcja a11y: jest `<h1 class="sr-only">` dla screen readera, niewidoczny)

### Tips

- [ ] **Brak** kart `[📄][✏️][💡]` z 3 wskazówkami
- [ ] Jest **jedna linia** pod task card, PRZED upload button:
  > *"Zanim zaczniesz: pisz czytelnie · jedno zdjęcie na zadanie · dobre światło przy fotografowaniu."*

### Upload

- [ ] **JEDEN** przycisk: *"Wybierz zdjęcie rozwiązania"*
- [ ] **Brak** drugiego przycisku *"Załącz z galerii"* (zniknął razem ze skrótem na desktopie)
- [ ] Klik otwiera native file picker (na mobile OS sam zaoferuje "Take Photo / Photo Library")

### Notatka

- [ ] Nowy label: **"Masz nieczytelne pismo lub użyłeś nietypowej metody? Dodaj notatkę →"** (użycie widoczne przed klikiem)
- [ ] Klik rozwija textarea jak wcześniej (progressive disclosure nad input, nie motywacją)

---

## 4. Grading loader (po Sprawdź rozwiązanie, w trakcie API call)

Bóle: **#23** + enhancement · Commit: `d8057a7`

**Tip:** otwórz DevTools → Network tab → zmień throttle na *Slow 3G*
żeby wydłużyć wait i dokładnie obejrzeć animację.

### Co zniknęło

- [ ] **Brak** checklisty 5 kroków: *Odczytuję → Porównuję → Oceniam → Przygotowuję → Gotowe*
- [ ] **Brak** countdownu *"X / 5"* + *"~Y s"* pod paskiem

### Co widać teraz

- [ ] **Jeden** smooth progress bar (6px grubości, rounded-pill)
- [ ] Kolor paska **zmienia się w czasie**:
  - [ ] początek: **czerwony** (`var(--color-bad)`) — ok. 0-33%
  - [ ] środek: **amber/pomarańczowy** (`var(--color-warn)`) — ok. 33-66%
  - [ ] koniec: **zielony** (`var(--color-ok)`) — ok. 66-100%
- [ ] Pasek **nie dochodzi do 100%** dopóki response nie wróci (asymptotyczny fill)
- [ ] Rotating tekst co 3 sek: *"Odczytuję Twoje pismo..."* → *"Porównuję z rubryką CKE..."* → *"Oceniam punkt po punkcie..."* → *"Zbieram uwagi i wskazówki..."*
- [ ] Napis **"Ocenianie zajmie ok. 10–15 sek."** na górze loadera
- [ ] Zdjęcie które wysyłasz jest widoczne jako preview (bez zmian)

---

## 5. Grade-result (po otrzymaniu oceny)

Bóle: **#23 enhancement, #24, #25, #26** · Commity: `91c3565`, `576b41a`, `d8057a7`

### Score reveal animation (enhancement do #23)

- [ ] Punkty animują się **od 0 do finalnego wyniku** w ~800ms (nie instant flash)
- [ ] Percent (po prawej) też się animuje (np. leci 0% → 67% przy 4/6)
- [ ] Tło hero (heroBg — bg-ok-soft / bg-warn-soft / bg-bad-soft) **nie miga** — od razu finalny kolor
- [ ] Jeśli masz `prefers-reduced-motion: reduce` → pojawia się finalny wynik instant (bez animacji)

### Rubric accordion (#24)

- [ ] Sekcja *"Oceniane kryteria — zgodnie z rubryką CKE"*
- [ ] Każde criterium które **ma explanation** jest klikalne:
  - [ ] Collapsed view: icon (✓/✗) + tytuł + punkty po prawej
  - [ ] Expanded view: LLM explanation pod spodem (po kliknięciu)
  - [ ] Chevron ▶ obraca się na 90° gdy open
- [ ] Criterium **bez explanation** → zwykły row (no chevron, no click)
- [ ] Domyślnie **wszystkie collapsed**

### Hidden diagnostic fields (#26)

- [ ] **Brak** *"Co odczytał AI z Twojego zdjęcia"*
- [ ] **Brak** *"Trafiona rubryka CKE"*
- [ ] **Brak** *"Pewność modelu: XX%"*

Żeby je zobaczyć w dev (do debugu):

```bash
# w matura-app/.env.local
NEXT_PUBLIC_SHOW_DIAG_FIELDS=true
```

Restart `npm run dev` — wtedy pola pojawiają się jak wcześniej.

- [ ] Z env flag=true → 3 pola widoczne (2 w `<details>` + confidence jako tekst)
- [ ] Bez env flag → żadne pole się nie pokazuje

### Thumbs up/down feedback (#25)

- [ ] **Pod** rubryką (i nad task-details / history) jest sekcja:
  > *"Czy ocena jest trafna?"* + `[👍 Tak]` + `[👎 Nie]`

**👍 flow:**
- [ ] Klik → kontrolki znikają, pojawia się bar: *"👍 Dzięki! To pomaga nam doskonalić AI."*
- [ ] Bar ma role="status" + aria-live="polite" (screen readery to przeczytają)

**👎 flow:**
- [ ] Klik → rozwija się inline form:
  > *"Co było nie tak? (opcjonalne)"*
- [ ] 5 radio options:
  - [ ] Ocena za niska
  - [ ] Ocena za wysoka
  - [ ] Źle odczytał moje pismo
  - [ ] Błąd w rubryce, nie u mnie
  - [ ] Inne
- [ ] Po wyborze **"Inne"** → pojawia się textarea (placeholder *"Opisz krótko, maks. 200 znaków"*)
- [ ] Przycisk *"Wyślij"* (primary) + *"Pomiń"* (ghost)
- [ ] *"Wyślij"* → bar *"👎 Dzięki, sprawdzimy to."*
- [ ] *"Pomiń"* → zapisuje thumbs-down bez reason, ten sam bar

**Persist check:**
- [ ] Otwórz F12 → Application → Local Storage → `localhost:3000`
- [ ] Klucz `matura.grading-feedback.v1` zawiera JSON array z twoimi feedbackami
- [ ] Każdy entry ma: `attemptId`, `taskId`, `rating`, `reason?`, `reasonText?`, `submittedAt`

**Historical view:**
- [ ] Wejdź na attempt z historii (jeśli masz) — feedback controls powinny być **ukryte** (historicalView = true)

---

## 6. Żeby obejrzeć "nowy user" state

```js
// F12 → Console
localStorage.clear();
location.reload();
```

Wtedy:
- [ ] Home `/zadania` pokaże pusty stan rekomendacji (*"Brak rekomendacji — zacznij rozwiązywać zadania..."*)
- [ ] Slabe tematy widget jest **ukryty** (bo null bez attempts)
- [ ] `/zadania?view=browser` wszystkie zadania unnattempted
- [ ] Po pierwszym gradingu thumbs up/down feedback pojawia się normalnie

---

## Co zostało NIEtknięte (9 bólów pending)

Te rzeczy dalej cię wkurzą — zostały z konkretnych powodów (complexity /
time / wymagają decyzji):

- [ ] ~~#4~~ **PP/PR selector reset'uje się** po odświeżeniu strony (wymaga localStorage persist — ~20 min pracy)
- [ ] ~~#7~~ **Tabela `/zadania?view=browser`** dalej "rozjebana" wizualnie (wymaga visual-craft pass ze screenshotami)
- [ ] ~~#8~~ **Search input** bez placeholder / widocznego feedbacku (decision: implement vs hide)
- [ ] ~~#9~~ **Filtry wielopoziomowe** (temat → sub-tag → trudność → rok) dalej męczą — **biggest remaining change** (~45 min parallel chips rewrite)
- [ ] ~~#10~~ **Sub-tag chipy zlewają się** (brak odstępów) — rozwiązuje się razem z #9
- [ ] ~~#11~~ **Kolejność filtrów ≠ myślenie usera** — rozwiązuje się razem z #9
- [ ] ~~#14~~ **Brak gradientu trudności** w tabeli (kiedyś był, było "pleasing")
- [ ] ~~#18~~ **Treść zadania urwana + PDF w nowej karcie** (wymaga sprawdzenia czy scraper JSON ma pełną treść)

Wszystkie kompletne diagnozy + fix plany w
[`ux-audit-2026-04-22.md`](ux-audit-2026-04-22.md) i
[`ux-redesign-plan-2026-04-23.md`](ux-redesign-plan-2026-04-23.md).

---

## Rollback jeśli coś jest tragiczne

```bash
# Zobacz commity tej sesji
git log --oneline -10

# Cofnij do wybranego commita (reset dopiero przed fajerki)
git reset --hard <hash>

# Lub cofnij pojedynczy commit zachowując historię
git revert <hash>
```

## Jeśli dev server zwariował

```bash
# Kill wszystko + restart
pkill -f "next dev"
cd matura-app && npm run dev
```

## Jeśli TypeScript się psuje

```bash
cd matura-app && npx tsc --noEmit && npm run lint
```

Jeśli to pass'y, a HMR krzyczy — F5 hard reload (Cmd+Shift+R).
