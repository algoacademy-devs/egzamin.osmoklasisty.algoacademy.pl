# LLM Grading Dirty Test

> **Historical (pre-shipping).** This doc is the original manual-grading-test template from
> before the killer feature shipped. The grading flow is now live in the app, and a proper
> eval harness exists (`matura-app/npm run eval:grading`, fixtures in
> `matura-app/evals/grading/`). For current grading quality assessment see
> [`../../matura-app/docs/GRADING_AUDIT_2026-04-20.md`](../../matura-app/docs/GRADING_AUDIT_2026-04-20.md).
> Left here for historical context, not as a live action item.

This is the original dirty-test package for the killer feature: grade a student solution photo using the exact CKE `zasady oceniania` rubric text.

## Selected Task

- Source: `pr_2025` (`matura_pr_2025`, `F2023`)
- Task ID: `matura_pr_2025_01`
- Task number: `1`
- Points: `2`
- Final tag: `Funkcje_i_Ciągi / funkcje_wykładnicze_logarytmiczne`
- Raw CKE provenance: `V.14`
- Raw extracted codes: `["V.14"]`
- CKE area: `II`

## Why This Task

This task has a long, specific rubric and a clear numerical answer. It is good for a first dirty test because the model must handle:

- a short factual stem
- one correct answer with a percentage
- a rubric that allows partial credit
- an explicit note about an alternative reasoning path

## Task Context

The task asks for the hourly growth rate in a population model. The final answer is `25%`.

## Rubric Structure Summary

The stored `grading_rubric` contains:

- the task header and points
- the CKE requirement area text
- `2 pkt` rule: correct method and correct result
- `1 pkt` rule: correct equation setup only
- `0 pkt` rule: wrong method or no solution
- an `Uwaga` section about recognizing the answer directly and justifying uniqueness
- a full worked solution

## Copy-Paste Prompt Template

```text
You are grading a Polish matura mathematics solution using the official CKE rubric.

Task metadata:
- Source: pr_2025
- Task ID: matura_pr_2025_01
- Task number: 1
- Max points: 2
- Raw CKE code: V.14
- Topic tag: Funkcje_i_Ciągi / funkcje_wykładnicze_logarytmiczne

Rubric:
<PASTE grading_rubric HERE>

Student submission:
- Image: <ATTACH_STUDENT_PHOTO>
- Optional transcription: <PASTE_STUDENT_TEXT_IF_AVAILABLE>

Return only structured JSON with:
- awarded_points
- score_rationale
- matched_rubric_clause
- mistakes_found
- confidence
- need_human_review
```

## Expected JSON Schema

```json
{
  "awarded_points": 0,
  "score_rationale": "string",
  "matched_rubric_clause": "string",
  "mistakes_found": ["string"],
  "confidence": 0.0,
  "need_human_review": false
}
```

## Note

No external multimodal model was actually run for this dirty test. This file only prepares the prompt and response shape. Run it manually with Gemini, Claude, or another multimodal model once the credentials/tooling are available.
