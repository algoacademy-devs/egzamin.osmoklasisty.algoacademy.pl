/**
 * TypeScript types matching the matura-scraper Task/TaskSet schema.
 * Source of truth: matura-scraper/src/matura_scraper/schemas.py
 */

export type MegaTag = "Algebra" | "Funkcje_i_Ciągi" | "Geometria" | "Dyskretna";

export type SubTag =
  | "liczby_rzeczywiste"
  | "potęgi_pierwiastki_logarytmy"
  | "wyrażenia_algebraiczne"
  | "wielomiany_wyrażenia_wymierne"
  | "równania_nierówności"
  | "wartość_bezwzględna_parametry"
  | "układy_równań"
  | "funkcje_własności_wykresy"
  | "funkcja_liniowa"
  | "funkcja_kwadratowa"
  | "funkcje_wykładnicze_logarytmiczne"
  | "ciągi"
  | "granice_szeregi"
  | "rachunek_różniczkowy"
  | "optymalizacja"
  | "trygonometria"
  | "równania_trygonometryczne"
  | "planimetria"
  | "geometria_analityczna"
  | "stereometria"
  | "kombinatoryka"
  | "prawdopodobieństwo"
  | "statystyka";

export type TaskType = "closed_abcd" | "closed_tf" | "open";

export type DifficultyClass = "very_easy" | "easy" | "medium" | "hard" | "very_hard";

export type Level = "PP" | "PR";

export type Formula = "F2015" | "F2023";

export interface TaskAsset {
  source_key: string;
  level: Level;
  year: number;
  task_number: string;
  task_slug: string;
  page_number: number;
  asset_root: string;
  task_dir: string;
  page_image_path: string;
  crop_path: string;
  manifest_path: string;
}

export interface PdfUrls {
  arkusz: string;
  zasady: string;
  sprawozdanie: string;
}

/** Shared block from the arkusz PDF, e.g. "Informacja do zadań 8.–10." + body (merge into tasks by hand or app logic). */
export interface ArkuszSharedInfoBlock {
  heading: string;
  body: string;
  /** Task numbers this block applies to, e.g. ["8", "9", "10"] */
  applies_to_task_numbers: string[];
  /** 1-based page in the arkusz PDF where the heading was found */
  pdf_page: number | null;
}

export interface Task {
  id: string;
  number: string;
  title: string;
  task_type: TaskType;
  max_points: number;
  cke_percent: number;
  difficulty_rating: number;

  mega_tag: MegaTag;
  sub_tag: SubTag;
  tag_refs: [MegaTag, SubTag][];

  cke_requirement: string;
  cke_requirement_code: string;
  cke_requirement_codes: string[];
  cke_area: string;

  answer_key: string;
  solution_short: string;
  grading_rubric: string;

  arkusz_pdf_page: number;
  zasady_pdf_page: number | null;
  pdf_urls: PdfUrls;
  task_asset: TaskAsset;

  pdf_page: number;
  source_year: number;
  source_level: Level;
  source_formula: Formula;
}

export type TaskListItem = Pick<
  Task,
  | "id"
  | "number"
  | "title"
  | "task_type"
  | "max_points"
  | "cke_percent"
  | "difficulty_rating"
  | "mega_tag"
  | "sub_tag"
  | "tag_refs"
  | "source_year"
  | "source_level"
  | "arkusz_pdf_page"
> & { difficulty_class: DifficultyClass };

export interface TaskSet {
  source: string;
  year: number;
  level: Level;
  formula: Formula;
  total_points: number;
  task_count: number;
  extracted_at: string;
  pdf_urls: PdfUrls;
  tasks: Task[];
  /** Optional; may be missing on older JSON. */
  arkusz_shared_info?: ArkuszSharedInfoBlock[];
}
