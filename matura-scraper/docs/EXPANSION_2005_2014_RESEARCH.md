# 2005-2014 Expansion Research

Status: first-pass web research, partial.

Date: 2026-04-09

This document records the current evidence gathered for the proposed `2005-2014` source expansion
and `2026` prep. It is a research snapshot, not an implementation claim.

Current implemented scope still remains `2015-2025`.

## Implementation Probe Result

A staged implementation attempt on `2012-2014` was tried and then reverted.

Observed outcome:

- `2012`: the BIP attachment that downloaded cleanly as the report artifact was actually HTML, not a
  PDF payload.
- `2013`: level-specific math report PDFs downloaded, but the current `sprawozdanie` extractor
  produced `0` tasks for both `PP` and `PR`.
- `2014`: the math report PDF downloaded, but the current `sprawozdanie` extractor produced `0`
  tasks for both levels.

Follow-up inspection showed that the `2013-2014` reports are real text PDFs with task difficulty
tables and commentary, but they do not expose the same requirement-code pattern seen in the
`2015-2025` reports. No current-style requirement code patterns such as `1.4`, `G10.9`, or `I.4`
were observed in the extracted text.

Conclusion:

- `2012-2014` are **not** currently plug-in compatible with the existing pipeline contract.
- Adding them now would require either:
  - a legacy `sprawozdanie` extraction path that works without the current requirement-code layer, or
  - different official source documents that do contain per-task requirement codes.

## Local Legacy Report Audit (`2011-2014`)

Local inspection clarifies that the recovered pre-`2015` artifacts are not one uniform source type.

| Year | Local artifact state | Level coverage | Per-task fields visibly present | Key missing layer |
| --- | --- | --- | --- | --- |
| `2011` | downloaded artifact is HTML, not PDF | unknown from local file | none; local payload is a generic BIP HTML page | no usable report PDF |
| `2012` | downloaded artifact is HTML, not PDF | unknown from local file | none; local payload is a generic BIP HTML page | no usable report PDF |
| `2013` | real PDFs: `sprawozdanie_pp_2013.pdf` and `sprawozdanie_pr_2013.pdf` | separate `PP` and `PR` files | task number, max points, ease | no structured area, no structured skill text, no explicit requirement codes |
| `2014` | real PDF: `sprawozdanie_2014.pdf` | one report covering both `PP` and `PR` | task number, area/standard, skill description, percent/ease | no explicit requirement codes |

Implications from the local audit:

- `2011-2012` are blocked even before extractor design because the current local report artifacts are
  not usable PDFs.
- `2013` and `2014` are not just "old format" variants of the same table. They expose materially
  different task metadata.
- A single drop-in `F2005` path is not justified by the currently recovered `2011-2014` sample.
  Any support would likely be year-specific or at least era-specific.
- `2014` is the strongest local candidate for a degraded legacy path because it exposes task number,
  area, skill description, and percent per task.
- `2013` is weaker because its structured table is essentially difficulty-only plus max points.

## Current Contract Audit

The implemented `2015-2025` path is effectively `code-required`, not just `code-preferred`.

- `sprawozdanie` extraction currently drops rows unless it can extract at least one recognizable
  requirement code from the task metadata.
- Pipeline merge currently drops tasks unless at least one extracted code maps through
  `cke_to_tags.json`.
- Final `Task` objects still require a primary `cke_requirement_code` plus deterministic
  `mega_tag/sub_tag` values.
- Tests and processed-output checks currently assert that extracted and final tasks carry
  `cke_requirement_codes` and mapped tag data.

Implications:

- A legacy no-code path would be a contract change, not a small source-registry extension.
- If pre-2015 support is still desired, there are two viable directions:
  - add a separate legacy extraction/tagging path that infers a normalized tag from other metadata
    while keeping the final `Task` contract unchanged
  - relax the final `Task` / processed-output contract so legacy tasks may ship without a primary
    code-derived tag
- The first path is less invasive but introduces heuristic-tagging risk.
- The second path is more honest to the source material but would ripple through schema, tests,
  stats, and downstream consumers.

## Key Takeaways

- Official report coverage exists for every year `2005-2014`, but the source pattern changes by era.
- `2005-2007` are the riskiest years. The report layer exists, but the exact official
  `arkusz` / `zasady` PDF set is still incomplete and the recovered reports do not yet show the
  same requirement-code layer the current `sprawozdanie` contract expects.
- `2008-2014` look materially stronger. From `2008` onward there are clear official yearly
  results/report artifacts with math `PP` / `PR` analysis or subject-specific math reports.
- `2008`, `2009`, and `2011` now have the strongest direct URL coverage from the cleanup pass.
- The local artifact audit shows a second problem beyond URL recovery: recovered `2011-2014`
  report artifacts are heterogeneous. `2013` and `2014` do not share one clean structured
  requirement-code format, and `2011-2012` local report payloads are HTML rather than PDFs.
- As of `2026-04-09`, no official real-exam `2026` matura matematyka `arkusz` / `zasady` archive
  PDFs were found yet.

## Preliminary Integration Readiness

- `2005-2007`: not ready; report layer does not currently match the pipeline contract and direct
  source recovery is incomplete
- `2008-2010`: still unproven under the current extractor contract; they may have the same
  legacy-report problem as `2012-2014`
- `2011`: direct paper URLs still unresolved in a downloader-friendly form
- `2012-2014`: direct source URLs were largely recovered, but the implementation probe failed under
  the current `sprawozdanie` contract

## Year-by-Year Snapshot

### 2005

- Official report: `https://bip.cke.gov.pl/attachments/download/6121`
- Strong official OKE mirror for the report: `https://www.oke.poznan.pl/pliki/raporty/raport_matura_2005.pdf`
- Confirmed structure from the report:
  - `PP`: `10` tasks, `50` points
  - `PR`: `11` tasks, `50` points
- Current gaps:
  - exact official `arkusz PP` URL not recovered yet
  - exact official `arkusz PR` URL not recovered yet
  - exact official `zasady PP` URL not recovered yet
  - exact official `zasady PR` URL not recovered yet
- Assessment:
  - official report exists
  - recovered reports do not yet show the same task-code layer the current `sprawozdanie`
    extractor contract depends on
  - not ready for `sources.json` in the current state

### 2006

- Official math report: `https://bip.cke.gov.pl/attachments/download/6132`
- Strong official OKE mirror for the report: `https://www.oke.poznan.pl/pliki/raporty/raport_mat_2006.pdf`
- Official `PP` paper recovered from an OKE archive:
  - `https://www.oke.poznan.pl/pliki/arkusze/matura2006lato/a1_mat.pdf`
- Confirmed structure from the report:
  - `PP`: `11` tasks, `50` points
  - `PR`: `11` tasks, `50` points
- Current gaps:
  - exact official `arkusz PR` URL not recovered yet
  - exact official `zasady PP` URL not recovered yet
  - exact official `zasady PR` URL not recovered yet
- Assessment:
  - report layer looks usable
  - recovered reports do not yet show the same task-code layer the current `sprawozdanie`
    extractor contract depends on
  - direct source set is still incomplete

### 2007

- Official math commentary/report: `https://bip.cke.gov.pl/attachments/download/6199`
- Strong official OKE mirror for the report: `https://www.oke.poznan.pl/pliki/raporty/rap_mat_2007.pdf`
- Official `PP` paper: `https://www.oke.poznan.pl/pliki/arkusze/matura2007lato/a1_mat.pdf`
- Official `PP` solution/key: `https://www.oke.poznan.pl/pliki/arkusze/matura2007lato/a1_mat_rozw.pdf`
- Official `PR` solution/key: `https://www.oke.poznan.pl/pliki/arkusze/matura2007lato/a2_mat_rozw.pdf`
- Confirmed structure from the report/commentary:
  - `PP`: `11` tasks, `50` points
  - `PR`: `11` tasks, `50` points
- Current gaps:
  - exact official `arkusz PR` URL not recovered yet
- Assessment:
  - closer than `2005-2006`, but still not a complete clean source set
  - recovered reports do not yet show the same task-code layer the current `sprawozdanie`
    extractor contract depends on

### 2008

- Official CKE results page: `https://bip.cke.gov.pl/artykul/156/942/wyniki-egzaminu-maturalnego-w-2008-roku`
- Strong official report candidate: `https://bip.cke.gov.pl/attachments/download/6137`
- Strong direct OKE mirror set:
  - `arkusz PP`: `https://oke.wroc.pl/wp-content/uploads/library/File/pdfy/MMA-P1_1P-082.pdf`
  - `arkusz PR`: `https://oke.wroc.pl/wp-content/uploads/library/File/pdfy/MMA-R1_1P-082.pdf`
  - `zasady PP`: `https://oke.wroc.pl/wp-content/uploads/library/File/pdfy/MMA-P1_1P-082r.pdf`
  - `zasady PR`: `https://oke.wroc.pl/wp-content/uploads/library/File/pdfy/MMA-R1_1P-082r.pdf`
  - `report`: `https://oke.poznan.pl/pliki/raporty/raport_mat_2008.pdf`
- Observed structure:
  - `PP`: `12` tasks, `50` points
  - `PR`: `12` tasks, `50` points
- Assessment:
  - direct source set looks complete enough for a first staged integration candidate

### 2009

- Official `PP` paper: `https://bip.cke.gov.pl/attachments/download/6422`
- Official `PR` paper: `https://bip.cke.gov.pl/attachments/download/6423`
- Official shared math key/criteria PDF:
  - `https://www.cke.edu.pl/images/stories/klucze_mat_09/matematyka.pdf`
- Official exam page: `https://bip.cke.gov.pl/artykul/175/986/matura-maj-2009-matematyka-13-maja-2009-r`
- Official results page: `https://bip.cke.gov.pl/artykul/156/944/wyniki-egzaminu-maturalnego-w-2009-roku`
- Official report attachment: `https://bip.cke.gov.pl/attachments/download/6145`
- Strong OKE Warsaw report mirror:
  - `https://bip.oke.waw.pl/new/download/files/File/matura/2009/sprawozdanie/ZESZYT_3_2009.pdf`
- Confirmed structure from the paper front pages:
  - `PP`: `11` tasks, `50` points
  - `PR`: `11` tasks, `50` points
- Assessment:
  - one of the stronger early years
  - key PDF appears to be shared at subject level, which is acceptable if the registry points both
    levels at the same `zasady` URL

### 2010

- Official archived CKE exam page: `https://www.cke.gov.pl/egzamin-maturalny/egzamin-w-starej-formule/arkusze/2010-2/maj-2010/`
- Official archived CKE key page: `https://www.cke.gov.pl/egzamin-maturalny/egzamin-w-starej-formule/arkusze/2010-2/klucze-punktowania-maj-2010/`
- Official OKE `PP` key/criteria mirror: `https://oke.wroc.pl/wp-content/uploads/library/File/pdfy/MMA-P1-1P-102kp.pdf`
- Strong official OKE paper candidates:
  - `PP`: `https://oke.wroc.pl/wp-content/uploads/library/File/pdfy/MMA-P1_1P-102.pdf`
  - `PR`: `https://www.oke.wroc.pl/images/library/File/pdfy/MMA-R1-1P-102.pdf`
- Official report PDFs:
  - `PP` analysis: `https://bip.oke.waw.pl/new/download/files/File/raporty/2010/mat_pp.pdf`
  - `PR` analysis: `https://bip.oke.waw.pl/new/download/files/File/raporty/2010/mat_pr.pdf`
  - general report: `https://bip.oke.waw.pl/new/download/files/File/matura/2010/raport/matematyka.pdf`
- Confirmed structure:
  - `PP`: `34` tasks, `50` points
  - `PR`: `11` tasks, `50` points
- Current gaps:
  - exact official `zasady PR` URL not recovered yet
- Assessment:
  - promising year
  - still not symmetric enough for registry inclusion if we want complete paper+key coverage

### 2011

- Official `PP` paper: `http://www.cke.edu.pl/images/stories/00002011_matura/P/matematyka_pp.pdf`
- Official `PR` paper: `http://www.cke.edu.pl/images/stories/00002011_matura/R/pr_matematyka.pdf`
- Official `PP` criteria: `https://www.cke.edu.pl/images/stories/00002011_matura/kryteria/matematyka_model_PP.pdf`
- Official `PR` criteria: `https://www.cke.edu.pl/images/stories/00002011_matura/kryteria/matematyka_model_PR.pdf`
- Official report: `https://bip.cke.gov.pl/attachments/download/6150`
- Confirmed structure:
  - `PP`: `33` tasks, `50` points
  - `PR`: `12` tasks, `50` points
- Assessment:
  - direct URL coverage looked strong during research
  - current local report artifact is not a usable PDF; it is an HTML payload saved as `.pdf`
  - not currently viable for staged integration

### 2012

- Official archived CKE page: `https://cke.gov.pl/egzamin-maturalny/egzamin-w-starej-formule/arkusze/2012-2/maj-2012/`
- Official `PP` paper: `http://www.cke.edu.pl/images/stories/00000000000000002012_matura2012/matm_pp.pdf`
- Official `PP` criteria: `http://www.cke.edu.pl/images/stories/00000000000000002012_matura2012/klucze/matemat_pp_klucz.pdf`
- Official `PR` paper: `http://www.cke.edu.pl/images/stories/00000000000000002012_matura2012/matm_pr.pdf`
- Official report:
  - `https://bip.cke.gov.pl/attachments/download/6154`
  - strong OKE Warsaw math report candidate:
    `https://www.oke.waw.pl/new/download/files/File/raporty/2012/lo/RAPORT_2012_Matura.pdf`
- Confirmed structure:
  - `PP`: `34` tasks, `50` points
  - `PR`: `11` tasks, `50` points
- Current gaps:
  - the cleanly downloadable BIP report attachment did not yield a real PDF payload during the
    implementation probe
- Assessment:
  - not currently viable under the existing pipeline contract
  - current local report artifact is HTML, not PDF

### 2013

- Official archive page: `https://www.oke.gda.pl/cms_ms/index.php?page=o2013`
- Official math report candidate: `https://www.oke.gda.pl/cms_ms/plikiOKE/Opracowania_wynikow/2013-2014/2013_09_20_sprawozdanie_MMA_kuj-pom.pdf`
- Strong official OKE Warsaw detailed math report candidate:
  - `https://www.oke.waw.pl/new/download/files/File/matura/2013/wyniki/szczegolowe/matematyka_pp_obowiazkowy.pdf`
- Confirmed structure from report analysis:
  - `PP`: `34` tasks, `50` points
  - `PR`: `12` tasks, `50` points
- Current gaps:
  - the level-specific math reports download, but the current `sprawozdanie` extractor returns `0`
    tasks
- Assessment:
  - not currently viable under the existing pipeline contract
  - level-specific report PDFs are real and structured, but the visible structured table only gives
    task number, max points, and ease

### 2014

- Official archive page: `https://www.oke.gda.pl/cms_ms/index.php?page=o2014`
- Official math report candidate: `https://www.oke.gda.pl/cms_ms/plikiOKE/Opracowania_wynikow/2014/2014_09_19_Raport_MMA_pom.pdf`
- Strong official national math report candidate:
  - `https://www.oke.poznan.pl/files/cms/363/matematyka_raport_kraj_2014.pdf`
- Confirmed structure from report analysis:
  - `PP`: `34` tasks, `50` points
  - `PR`: `12` tasks, `50` points
- Assessment:
  - report downloads, but the current `sprawozdanie` extractor returns `0` tasks
  - local field audit shows the report contains task number, area/standard, skill description, and
    ease for both levels, but still no explicit requirement-code layer
  - not currently viable under the existing pipeline contract

## 2026 Check

As of `2026-04-09`:

- no official real-exam `2026` matura matematyka archive page or PDF set was found
- official archive pages currently visible in research only go through `2025`
- the only confirmed `2026` official item found was a próbny exam notice, not the real exam archive:
  - `https://oke.lomza.pl/aktualnosci/probny-egzamin-maturalny-2026/`

## Current Decision

- Do not add `2005-2014` years to `sources.json` under the current pipeline contract yet.
- The key blocker is no longer just URL discovery. It is source-contract mismatch: the older
  `sprawozdanie` artifacts recovered so far do not match the current requirement-code-based
  extraction model.
- Treat the current pipeline as `code-required` until an explicit legacy-contract decision is made
  and implemented.
- Do not assume one generic legacy `sprawozdanie` path will cover `2011-2014`. The locally audited
  artifacts are heterogeneous enough that any legacy support decision should be framed as a
  year-specific or era-specific contract decision.
- The next useful technical step is not more registry editing. It is a targeted legacy-report audit
  for `2008-2010`, followed by an explicit extractor/output-contract decision.
