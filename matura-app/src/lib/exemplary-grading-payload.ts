import type { GradingResult } from "@/lib/grading";
import type { Task } from "@/lib/types";

/**
 * Shared body for `DEV_MOCK_GRADING` on `/api/grade` and for the `?exemplary=1`
 * localStorage exemplar on `/solve/*` (dev only).
 */
export function buildExemplaryGradingResult(task: Task): GradingResult {
  const max = task.max_points;
  const half = max > 0 ? Math.max(0, Math.floor(max / 2)) : 0;
  const c1 = Math.ceil(half / 2);
  const c2 = half - c1;
  const M =
    "Inline: $\\sqrt{x}$, $\\sqrt[3]{27}$, potęga $2^{10}$, $a^{n}\\cdot a^{m}=a^{n+m}$. " +
    "Ułamki: $\\frac{a}{b}$, $\\tfrac{1}{2}$. " +
    "Newton: $\\binom{n}{k}=\\frac{n!}{k!(n-k)!}$. " +
    "Logarytmy: $\\log_{10} 1000$, $\\ln e$, $\\log_2 64$. " +
    "Inne: $\\left|x\\right|$, $\\sum_{i=1}^{n} i$, $\\prod_{k=1}^{3}k$, ograniczenie $\\lim_{x\\to 0}\\frac{\\sin x}{x}$.";

  return {
    provider: "openai",
    model: "dev-mock",
    task_id: task.id,
    task_number: task.number,
    points_awarded: half,
    max_points: max,
    criteria: [
      {
        criterion: "Kryterium 1 (mock) — pierwiastek / potęga",
        points: c1,
        explanation:
          "Przykładowa ocena: poprawne użycie $\\sqrt{49}=7$ oraz zapisu $x^{1/2}=\\sqrt{x}$. " +
          "Uwaga: w pliku widać też wariant Unicode √7 — model czasem miesza LaTeX z Unicode.",
      },
      {
        criterion: "Kryterium 2 (mock) — log / silnia / dwumian",
        points: c2,
        explanation:
          "Przykład z rozwiązań: $\\log_2(8)=3$ bo $2^3=8$; " +
          "zapis kombinatoryczny $\\binom{5}{2}=10$; rozwinięcie $(a+b)^2=a^2+2ab+b^2$.",
      },
      {
        criterion: "Kryterium 3 (mock) — zero punktów (treść tylko do podglądu formatu)",
        points: 0,
        explanation:
          "Faktoryzacja: $x^2-4=(x-2)(x+2)$. Ułamek niewłaściwy: $\\frac{x^2+1}{x}$. " +
          "Gdy $x\\to+\\infty$: $\\frac{1}{x}\\to 0$.",
      },
    ],
    errors: [
      "Lista «Błędy»: przykładowa uwaga z $\\tfrac{1}{\\sqrt{2}}=\\frac{\\sqrt{2}}{2}$ (racjaonalizacja mianownika).",
      "Czasem model zwraca surowe tokeny: \\sqrt{x}, binom(n,k), log10(x) — to też widać w tym polu.",
    ],
    strengths: [
      "Lista «Co było dobre»: poprawne równanie $3^x=81 \\Rightarrow x=4$ (bo $3^4=81$).",
      "Dobrze: $\\gcd(12,18)=6$ oraz rozkład $12=2^2\\cdot 3$ (czynniki pierwsze).",
    ],
    key_mistake:
      "Mock — zwykle tu byłby główny błąd; przykład formatu: pomylono $\\log(x^2)$ z $2\\log x$ dla $x>0$.",
    summary:
      `[dev mock ${task.number}, ${task.source_year} ${task.source_level}] Podsumowanie — próbka formatów z modelu. ${M} ` +
      "Porównaj z polami Uzasadnienie / kryteria / listy poniżej; wszystko to zwykły tekst w UI.",
    score_rationale:
      "Uzasadnienie (mock): przykładowa ścieżka rubryki + LaTeX w jednym bloku. " +
      "Student pokazał np. $F'(x)=3x^2$ oraz $\\int_0^1 2x\\,dx=1$. " +
      "Dla nieskończoności: $\\displaystyle\\int_{-\\infty}^{0}e^x\\,dx=1$. " +
      "Jeśli kiedyś dołożymy render math, trzeba będzie przepuścić te pola przez KaTeX/MathML.",
    matched_rubric_clause: "Zasady mock — jedna ścieżka; poniżej: próbka LaTeX w wielu polach odpowiedzi.",
    extracted_solution:
      "Pole «Co odczytał AI» (włącz diagnostykę: NEXT_PUBLIC_SHOW_DIAG_FIELDS=true). " +
      "Transkrypcja przykładowa z mieszanką: napis pisma + wzory $E=mc^2$, " +
      "ciąg $\\{a_n\\}$, granica $\\lim_{n\\to\\infty}\\frac{1}{n}=0$, " +
      "nierówność $x^2+y^2\\le 1$ na okręgu $S^1$ w $\\mathbb{R}^2$.",
    confidence: 0.5,
    need_human_review: false,
    rejection_reason: "none",
    usage: { input_tokens: 0, output_tokens: 0 },
    raw_response_text: "{}",
  };
}
