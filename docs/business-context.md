# Matura Trainer — Pełny kontekst biznesowy i killer feature

> Dokument do wklejania AI / pitching / onboardingu. Skompresowany brief produktu,
> killer feature, przewag rynkowych i insightów. Źródła: `docs/product-vision.md`,
> `matura-scraper/docs/DECISIONS.md`, `matura-scraper/docs/APP_PLAN.md`,
> `matura-scraper/docs/IMPLEMENTATION_STATUS.md`, `matura-scraper/CLAUDE.md`.

## Czym to jest (w jednym zdaniu)

Adaptacyjna platforma do przygotowania do matury matematycznej (PP i PR), która
w ostatnich 4–6 tygodniach przed egzaminem daje maturzyście trenera 1:1 za cenę
jednej pizzy — dzięki temu, że LLM-y z widzeniem (Gemini / GPT-4o) dostają jako
prompt **oficjalne CKE zasady oceniania**, czyli ten sam dokument, według którego
punktuje prawdziwy egzaminator.

## Fundamenty produktu (dane)

- **541 zadań** z oficjalnych arkuszy CKE 2015–2025 (PP + PR), wszystkie 22 sesje główne.
- **191 unikalnych kodów wymagań CKE** zmapowanych deterministycznie (zero ML) do
  **25 sub-tagów** w 4 mega-tagach (Algebra, Funkcje_i_Ciągi, Geometria, Dyskretna) —
  struktura odziedziczona wprost z oficjalnego informatora CKE, nie wymyślona.
- **`grading_rubric` na każdym zadaniu** — pełny, dosłowny tekst oficjalnej rubryki
  oceniania z PDF-a zasad CKE, z podziałem punktów, warunkami częściowego zaliczenia,
  typowymi błędami i alternatywnymi metodami rozwiązania.
- **`difficulty_rating`** wyliczone z prawdziwych wyników populacji maturzystów formułą
  logitową `1500 − 400·log10(p/(100−p))` — nie z sufitu, tylko z oficjalnych sprawozdań CKE.
- **Dwa formularze egzaminu** (F2015 2015–2022, F2023 2023–2025) zunifikowane jedną
  warstwą znormalizowanych tagów, przy zachowaniu pełnego raw provenance
  (F2015 vs F2023 jest auditowalne, nie ukryte).

## Killer feature — dlaczego to zmienia grę

**Insight:** CKE każdego roku publikuje *Zasady oceniania rozwiązań zadań* — dokument,
w którym dla każdego zadania otwartego rozpisano **dokładnie, za co przyznaje się ile
punktów**, jakie są typowe błędy uczniów (np. „Jeśli uczeń przyjął trójkąt równoboczny
→ 0 pkt"), i jakie alternatywne metody są akceptowalne. To nie jest opis. To jest
**deterministyczny algorytm oceniania napisany ludzkim językiem**.

**Konsekwencja:** Wystarczy podać ten tekst multimodalnemu LLM-owi wraz ze zdjęciem
ręcznie napisanego rozwiązania ucznia — i dostajemy ocenę, która **powtarza decyzję
prawdziwego egzaminatora CKE** z dokładnością znacznie wyższą niż jakikolwiek generyczny
„AI tutor". Bo model nie zgaduje kryteriów — dostaje je gotowe, z oficjalnego źródła.

**Workflow w aplikacji (Faza 2 — DONE):**

```
uczeń robi zdjęcie rozwiązania na kartce
  → upload w aplikacji (mobile-first)
  → Gemini extraction (2-step) lub OpenAI Responses API (structured output)
  → grading_rubric z CKE jako system prompt
  → zwrot strukturalny: points_awarded, per-criterion breakdown,
    errors, strengths, polski summary
  → zapis do localStorage (attempt history)
```

## Dlaczego to pomoże zestresowanemu maturzyście

1. **Feedback w 30 sekund, o 3 w nocy, bez tutora.** Klasyczna korepetycja: 120 zł/h,
   dostępność popołudniami, czekasz tydzień na termin. Tu: piszesz, fotografujesz,
   masz ocenę zanim zaparzy się herbata.
2. **Ocena jest *taka sama* jak na maturze.** Inne aplikacje dają „odpowiedź końcową"
   (4/5 bez wyjaśnienia) albo generyczny ChatGPT-owy bełkot. Tutaj każdy przyznany/
   nieprzyznany punkt jest uzasadniony cytatem z CKE.
3. **Adaptacja do słabości.** Per-tag progress summary pokazuje 3–5 najsłabszych sub-tagów.
   Uczeń wie, na co wydać następną godzinę.
4. **Elo-based next task.** System proponuje zadanie „trochę za trudne" — dokładnie to,
   co maksymalizuje tempo uczenia (strefa proksymalnego rozwoju, skalibrowana `cke_percent`).
5. **Tagi ukryte przed rozwiązaniem.** Uczeń nie widzi „to zadanie z ciągów", bo wtedy
   rozwiązuje metakontekstem zamiast matematyką. Tak jak na prawdziwym egzaminie.
6. **Historia prób + re-drill.** „Gorszy wynik najpierw" jako sortowanie → natychmiastowa
   ścieżka do punktów, które uciekły poprzednim razem.
7. **Mobilny pierwszy.** Uczniowie używają telefonów, robią zdjęcie kartki, a nie skanują.

## Przewagi rynkowe nad droższą konkurencją

| Wymiar | Korepetytor 1:1 (~2000 zł/msc) | Kursy online | **Matura Trainer** |
|---|---|---|---|
| **Koszt** | 120 zł/h, ~16h/msc | 300–1500 zł za kurs | target 29–49 zł / 19 zł/msc |
| **Źródło oceniania** | Interpretacja nauczyciela | Generyczne klucze | **Oficjalne zasady CKE, dosłownie** |
| **Feedback na zadania otwarte** | Tak, ale raz/tydzień | Rzadko, często tylko ABCD | **On-demand, 24/7, strukturalny** |
| **Adaptacyjność** | Nauczyciel pamięta | Statyczna ścieżka | Elo + per-tag, realny signal |
| **Pokrycie zadań** | To, co nauczyciel przyniesie | Wybrane przykłady | **Wszystkie 541 oficjalnych zadań 2015–2025** |
| **Difficulty kalibracja** | „Ja uważam, że trudne" | Ręcznie typowane | **Logit z prawdziwej populacji CKE** |
| **PP vs PR** | Tutor musi wiedzieć różnicę | Często wymieszane | Explicite rozdzielone, nieporównywane |
| **Transparency** | Zero | Zero | `tag_refs`, `cke_requirement_code`, `source_formula` |

## Dlaczego *ten* moment to okazja

- **Gemini 2.x ma multimodal grade produkcyjny dopiero od ~2025.** Jeszcze 18 miesięcy
  temu ta feature nie dałaby się zbudować.
- **CKE skończyło reformę F2023** — mamy 3 roczniki nowej formuły + 8 starej, co pozwala
  skalibrować dane bez gonienia moving targetu.
- **Bariera wejścia jest wysoka, ale jednorazowa.** Scrapowanie 22 PDF-ów z 4 różnych
  layoutów, mapowanie 191 kodów CKE, budowa taksonomii z danych — to 6 miesięcy pracy.
- **Koszt operacyjny mikroskopijny.** Next.js static + localStorage + call do Gemini per
  grading (~$0.002). Pierwsze 1000 uczniów utrzymasz z pieniędzy za kawę.

## Plan wdrożenia (stan na 2026-04-21)

- **Faza 0:** Dirty test killer feature → **DONE**, ocena sensowna
- **Faza 1A:** Task browser (filtry, sort, detail) → **DONE**
- **Faza 2:** AI grading (Gemini preferred, OpenAI fallback) → **DONE** — dual-provider
  (migrujemy do OpenRouter pre-launch)
- **Faza 3-lite:** History + per-tag progress + Elo adaptive → **DONE**
- **Zostało przed oknem rynkowym (kwiecień/maj 2026):** self-hosted deploy na Dokploy
  (Docker, nie Vercel), OpenRouter migration dla LLM calls, landing page, geometry figure
  crops (49 HIGH-risk zadań), cost-efficiency eval pass, E2E z prawdziwymi kluczami API
- **Post-launch:** Google OAuth, Supabase/Neon Postgres, Stripe, teacher dashboard, Capacitor

## Non-goals (świadome)

Nie social network. Nie platforma do tworzenia treści (CKE robi to za nas). Nie video
course. Nie gamifikacja poza score badges. Nie ogólny tutor. Nie inne przedmioty dopóki
matematyka się nie opłaci.

## One-liner do pitch-decka

> *„Prawdziwy egzaminator CKE nie pomieści w kalendarzu 300 000 maturzystów. Ale jego
> rubryka — tak."*

---

## Top insighty — od najważniejszego, co czyni produkt realnie wartościowym

1. **Rubryka CKE verbatim = oficjalny egzaminator w promptcie.** Nikt inny nie daje
   uczniowi feedbacku identycznego z prawdziwą maturą. Cała reszta to konsekwencja
   tego jednego insightu. Jeśli to zabierzesz — produkt jest zwykłym quizem.

2. **Data moat buduje się sam co rok.** Każda kolejna sesja CKE = darmowe rozszerzenie
   produktu. Konkurencja musiałaby odtworzyć ten sam pipeline 11× wstecz, przez 4
   layouty PDF-ów, 2 formuły egzaminu (F2015/F2023), plus nadążać co roku.

3. **Zero marginal cost architecture.** Next.js static + localStorage + pay-per-grading
   API. 1 user ≈ 1000 userów pod względem kosztu infrastruktury. Break-even na
   1. płacącym kliencie.

4. **Difficulty skalibrowana na prawdziwej populacji maturzystów.** Logit transform
   z `cke_percent` — nie „easy/medium/hard" z czapy. To jedyna platforma edukacyjna
   w PL z realną skalą trudności, bo opiera się na danych, których nikt inny nie
   ma przerobionych.

5. **Dogfooding = gwarantowany PMF dla Fazy 1.** Autor sam jest maturzystą
   (maj 2026). Nie trzeba walidować user research'em — wiadomo, że jeden człowiek
   użyje i powie dokładnie, co jest zepsute.

6. **Timing window 2026–2028.** Gemini 2.x multimodal production-grade (od 2025),
   reforma F2023 skończona, ~300k maturzystów/rok. Okno się zamyka, gdy konkurencja
   odrobi pracę domową.

7. **Tagi ukryte przed rozwiązaniem.** Pozornie drobna decyzja UX, w rzeczywistości
   jedyna rzecz, która odróżnia „prawdziwy trening matury" od „quizu z podpowiedziami
   w rogu ekranu".

8. **Grading łapie partial credit i alternative methods.** Model nie zgaduje, kiedy
   rozwiązanie jest „prawie dobre" — cytuje kryterium CKE. To właśnie te ostatnie
   3–5 punktów decydujące o 85% vs 92%, i o tym, czy uczeń dostanie się na wymarzone studia.

9. **B2B gotowy od dnia 1.** Teacher dashboard + student assign = każdy korepetytor
   to 10–30 uczniów. Lifetime value mnoży się bez wysiłku sprzedażowego — tutor
   sam robi marketing, bo chce skalować swoją praktykę.

10. **Content refresh = uruchomienie pipeline'u.** Maj 2026 się skończy, CKE opublikuje
    zasady 2026, scraper dokłada rocznik w kilka godzin. Żaden konkurent tego nie
    powtórzy bez Twojej taksonomii i mapowania 191 kodów.

11. **Privacy-by-default.** localStorage, brak backendu, zdjęcia lecą tylko do grading
    API i nigdzie się nie zapisują. Rodzice nie muszą się bać GDPR, szkoły mogą używać.

12. **Cross-domain tasks dzięki `tag_refs`.** 14 zadań z np. „planimetria+optymalizacja"
    pojawia się w obu filtrach. Inne platformy gubią te edge cases (mają tylko jeden
    tag per task) — a to są właśnie najtrudniejsze zadania maturalne.

13. **Elo/Glicko w przyszłości = prawdziwy signal, nie badge.** Difficulty zadań jest
    realną wielkością (logit na prawdziwej populacji), więc rating użytkownika też
    będzie miał sens. Można porównywać, trackować progression, prognozować wynik matury.

14. **Polski UX native.** „Zasady oceniania", „Arkusz", „Sprawozdanie" — żadna translacja.
    Konkurencja często robi English-first z PL tłumaczeniem — cringey formułowania
    natychmiast to zdradzają i budują dystans u maturzysty.

15. **Sustainable one-person economics.** Deterministyczne tagowanie (zero ML do
    utrzymania), warning-first validation (nic nie crashuje w prod), no DB do
    multi-user. Produkt robiony przez 1 osobę w weekendy może zarabiać przy 29 zł
    ticket price i nie wymaga rundy finansowania.
