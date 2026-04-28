import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { parseTieredRubric } from "./grading-rubric-parser";

describe("parseTieredRubric — guards", () => {
  it("returns null for null rubric", () => {
    expect(parseTieredRubric(null, 4)).toBeNull();
  });

  it("returns null for undefined rubric", () => {
    expect(parseTieredRubric(undefined, 4)).toBeNull();
  });

  it("returns null for empty rubric", () => {
    expect(parseTieredRubric("", 4)).toBeNull();
  });

  it("returns null for maxPoints < 2 (1-pkt task)", () => {
    expect(parseTieredRubric("1 pkt – pełne rozwiązanie", 1)).toBeNull();
  });

  it("returns null when only one tier is found (no maxPoints anchor)", () => {
    const rubric = "1 pkt – częściowe rozwiązanie";
    expect(parseTieredRubric(rubric, 4)).toBeNull();
  });

  it("returns null when max-points tier is missing", () => {
    // Tiers 0..3 found but maxPoints=4 → reject.
    const rubric = `
      0 pkt – brak rozwiązania
      1 pkt – częściowe rozwiązanie
      2 pkt – istotny postęp
      3 pkt – prawie pełne
    `;
    expect(parseTieredRubric(rubric, 4)).toBeNull();
  });
});

describe("parseTieredRubric — modern format (2021+)", () => {
  it("parses simple 2-tier rubric, sorted asc", () => {
    const rubric = `
      Zasady oceniania
      2 pkt – pełne rozwiązanie
      1 pkt – istotny postęp
      0 pkt – pozostałe sytuacje
    `;
    expect(parseTieredRubric(rubric, 2)).toEqual([
      { points: 0, description: "pozostałe sytuacje" },
      { points: 1, description: "istotny postęp" },
      { points: 2, description: "pełne rozwiązanie" },
    ]);
  });

  it("parses 4-tier rubric with em-dash separator", () => {
    const rubric = `
      4 pkt — pełne i poprawne rozwiązanie
      3 pkt — pokonanie zasadniczych trudności zadania
      2 pkt — częściowy postęp
      1 pkt — pierwszy krok
      0 pkt — brak istotnego postępu
    `;
    const out = parseTieredRubric(rubric, 4);
    expect(out).not.toBeNull();
    expect(out!.map((t) => t.points)).toEqual([0, 1, 2, 3, 4]);
    expect(out![4]!.description).toBe("pełne i poprawne rozwiązanie");
  });

  it("caps description at 250 chars", () => {
    const longDesc = "lorem ipsum dolor sit amet ".repeat(20); // ~540 chars
    const rubric = `
      2 pkt – ${longDesc}
      1 pkt – krótki opis
      0 pkt – brak
    `;
    const out = parseTieredRubric(rubric, 2);
    expect(out).not.toBeNull();
    expect(out![2]!.description.length).toBeLessThanOrEqual(250);
  });

  it("filters out tier with points > maxPoints", () => {
    // Sometimes a stray "5 pkt" appears in narrative text; should not affect a 3-pt task.
    const rubric = `
      3 pkt – pełne
      2 pkt – istotny postęp
      1 pkt – pierwszy krok
      Patrz wzorzec dla zadania o 5 pkt – to ten sam schemat.
    `;
    const out = parseTieredRubric(rubric, 3);
    expect(out).not.toBeNull();
    expect(out!.every((t) => t.points <= 3)).toBe(true);
  });

  it("first match wins for duplicate point values", () => {
    const rubric = `
      2 pkt – pierwsza wersja
      2 pkt – druga wersja (powinna być zignorowana)
      1 pkt – częściowo
      0 pkt – nic
    `;
    const out = parseTieredRubric(rubric, 2);
    expect(out).not.toBeNull();
    const top = out!.find((t) => t.points === 2);
    expect(top!.description).toBe("pierwsza wersja");
  });
});

describe("parseTieredRubric — older format (2015-2020)", () => {
  it("parses 'Zdający otrzymuje ... X p. gdy <opis>'", () => {
    // Real-world shape from matura_pp_2015_27.
    const rubric = `Schemat oceniania I sposobu rozwiązania
Zdający otrzymuje ............................................................................................................... 1 p.
gdy zapisze nierówność w postaci równoważnej i na tym poprzestanie lub dalej popełnia błędy.
Zdający otrzymuje ............................................................................................................... 2 p.
gdy przeprowadzi pełny dowód.`;
    const out = parseTieredRubric(rubric, 2);
    expect(out).not.toBeNull();
    expect(out!.map((t) => t.points)).toEqual([1, 2]);
    expect(out![1]!.description.toLowerCase()).toContain("pełny dowód");
    expect(out![0]!.description.toLowerCase()).toContain("nierówność");
  });

  it("splits at 'albo' so we keep the first sub-clause only", () => {
    const rubric = `
Zdający otrzymuje ............ 1 p.
gdy zapisze równanie w postaci A albo zapisze równanie w postaci B
Zdający otrzymuje ............ 2 p.
gdy doprowadzi rozwiązanie do końca.
    `;
    const out = parseTieredRubric(rubric, 2);
    expect(out).not.toBeNull();
    const tier1 = out!.find((t) => t.points === 1);
    expect(tier1!.description.toLowerCase()).toContain("postaci a");
    expect(tier1!.description.toLowerCase()).not.toContain("postaci b");
  });
});

describe("parseTieredRubric — mixed formats", () => {
  it("first format wins for duplicate point values across both regexes", () => {
    // Both regexes match "1 p" but at different offsets; new format should be encountered
    // first because matchAll for newFmt runs before oldFmt loop.
    const rubric = `
      2 pkt – pełne rozwiązanie (modern)
      1 pkt – częściowe (modern)
Zdający otrzymuje ............ 1 p.
gdy zrobi cokolwiek (older format)
    `;
    const out = parseTieredRubric(rubric, 2);
    expect(out).not.toBeNull();
    const tier1 = out!.find((t) => t.points === 1);
    expect(tier1!.description).toBe("częściowe (modern)");
  });
});

describe("parseTieredRubric — corpus gate", () => {
  // __dirname works in Vitest ESM tests via the bundled CJS shim; we use
  // process.cwd() as the safer baseline because npm test runs from matura-app/.
  const CORPUS_DIR = path.resolve(
    __dirname,
    "..",
    "..",
    "..",
    "matura-scraper",
    "data",
    "processed",
    "matura",
  );

  interface CorpusTask {
    id: string;
    task_type: "closed_abcd" | "closed_tf" | "open";
    max_points: number;
    grading_rubric: string;
    source_year: number;
  }

  function loadCorpus(): CorpusTask[] {
    const files = readdirSync(CORPUS_DIR).filter((f) => f.endsWith(".json"));
    const out: CorpusTask[] = [];
    for (const f of files) {
      const raw = JSON.parse(
        readFileSync(path.join(CORPUS_DIR, f), "utf8"),
      ) as { tasks: CorpusTask[] };
      for (const t of raw.tasks) {
        if (t.task_type === "open" && t.max_points >= 2) {
          out.push(t);
        }
      }
    }
    return out;
  }

  it("hits ≥60% of multipoint open tasks across the full corpus", () => {
    const tasks = loadCorpus();
    expect(tasks.length).toBeGreaterThan(50);
    const hits = tasks.filter(
      (t) => parseTieredRubric(t.grading_rubric, t.max_points) !== null,
    ).length;
    const rate = hits / tasks.length;
    // Soft floor 0.60; current data lands ~0.626. Locked here so a regex tweak
    // that drops coverage gets caught at PR time.
    expect(rate).toBeGreaterThanOrEqual(0.6);
  });

  it("hits ≥85% of multipoint open tasks from 2021+", () => {
    const tasks = loadCorpus().filter((t) => t.source_year >= 2021);
    expect(tasks.length).toBeGreaterThan(20);
    const hits = tasks.filter(
      (t) => parseTieredRubric(t.grading_rubric, t.max_points) !== null,
    ).length;
    const rate = hits / tasks.length;
    // Current data lands ~0.93; modern rubrics are structurally consistent
    // and this is the format we actually rely on for fresh content.
    expect(rate).toBeGreaterThanOrEqual(0.85);
  });

  it("never produces tiers with points > maxPoints", () => {
    const tasks = loadCorpus();
    for (const t of tasks) {
      const out = parseTieredRubric(t.grading_rubric, t.max_points);
      if (!out) continue;
      for (const tier of out) {
        expect(tier.points).toBeLessThanOrEqual(t.max_points);
        expect(tier.points).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it("always anchors max tier at maxPoints when result is non-null", () => {
    const tasks = loadCorpus();
    for (const t of tasks) {
      const out = parseTieredRubric(t.grading_rubric, t.max_points);
      if (!out) continue;
      // Tiers are sorted asc, so last element is the top.
      expect(out[out.length - 1]!.points).toBe(t.max_points);
    }
  });
});
