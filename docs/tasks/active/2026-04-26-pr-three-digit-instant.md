# PR three-digit kratki — instant local grade

## Cel

Zadania PR z trzema kratkami na cyfry (2 pkt all-or-nothing w zasadach CKE) mają być oceniane lokalnie, bez AI — tak jak ABCD 1 pkt.

## Stan pracy

- [AGENT] 2026-04-26: lista ID + `answer_key` / override w `matura-app/src/lib/instant-three-digit-answer.ts`; UI trzech pól w `solve-task-shell.tsx`; PR 2019 = wiele poprawnych kodowań z zasad.
- [AGENT] 2026-04-26: badge „Sprawdź ocenę” na `/progress` tylko dla prób z `provider !== self` (ocena AI), nie dla instant/local — `isAiModelGradedAttempt` w `attempts.ts` + warunek w `progress-recent-attempts.tsx`.
- [AGENT] 2026-04-28: instant odpowiedzi (ABCD / P-F / 3-cyfry) dopięte do persisted attempts: `StoredAttempt.userAnswer` → `/api/attempts` → kolumna `attempts.user_answer` (DB). Dzięki temu analiza prób ma dostęp do surowej odpowiedzi użytkownika, nie tylko `result`.

## Next concrete step

- Po merge: smoke-test `/solve/matura_pr_2019_05` (wszystkie 6 wariantów) i jedno zadanie z pojedynczą odpowiedzią.
