# Grading Cost Model — per-user, per-month economics

> **Status (2026-04-21):** initial framework with estimated model prices. Numbers below
> need verification against current OpenRouter / provider billing pages before making
> pricing decisions. Real calls from the Sonnet 4.6 test run should be dropped into the
> "Measured" column when available.
>
> **Why this doc exists:** cost-per-user determines minimum viable Stage 1 price (see
> [`PROJECT_CONTEXT.md`](PROJECT_CONTEXT.md) §staged monetization). Without this number
> we can't price the product.

## 1. User behavior assumptions

Three tiers covering realistic spread of engagement. Adjust based on real data post-launch.

| Tier | Zadań rozwiązanych | Avg attempts/zadanie | Total grading calls | Who |
|---|---|---|---|---|
| **Casual** (tester, ciekawski) | 10 | 1.5 | 15 | try-once user |
| **Moderate** (rozsądne użycie) | 40 | 2 | 80 | typical engaged student |
| **Power** (crunch mode) | 100 | 3 | 300 | hardcore final-weeks student |

**Kluczowe założenia bazowe:**

- `attempts per zadanie` = 3 max (user sprecyzował), 1.5-2 średnio
- `rozwiązywanie w ciągu 4-6 tygodni` przed maturą (Stage 0/1 market window)
- 1-pkt ABCD zadania (304 z 541) **nie generują LLM calls** — instant-grade, zero cost
- Otwartych zadań do LLM grading: **232 z 541** (43%), więc Power tier 100 zadań ≈ 43 LLM-graded, reszta instant
- Skorygowany Power tier realistycznie: ~150 LLM calls (nie 300) z 3 attempts/zadanie na 50 LLM-gradable zadaniach

Realne **LLM calls per user**:

| Tier | Korygowane LLM calls |
|---|---|
| Casual | ~6-10 |
| Moderate | ~35-50 |
| Power | ~120-180 |

## 2. Grading call anatomy (token counts)

Typical single grading call via multimodal LLM:

| Component | Tokens (input) |
|---|---|
| Student photo (1024px handwritten solution) | ~1500-2500 |
| CKE rubric text (full, verbatim) | ~800-1500 |
| System prompt + instructions (Polish + structure) | ~800 |
| **Total input (avg)** | **~4000** |

| Component | Tokens (output) |
|---|---|
| Structured JSON response (GradingResult) | ~500-800 |
| Extended thinking / reasoning (if model supports) | ~500-2000 |
| **Total output (avg bez thinking)** | **~700** |
| **Total output (avg z thinking ON)** | **~1800** |

## 3. Model prices (estimated, verify before use)

Ceny w USD per 1M tokens. Source: provider billing pages as of 2026-04 (approx).
`OpenRouter` prices typically match provider + small margin.

| Model | Input / 1M tok | Output / 1M tok | Multimodal? | Thinking? | Notes |
|---|---|---|---|---|---|
| `anthropic/claude-sonnet-4-6` | $3.00 | $15.00 | ✅ | ✅ | **Tested, works well** |
| `anthropic/claude-haiku-4-5` | $1.00 | $5.00 | ✅ | ✅ | Cheap fallback candidate |
| `anthropic/claude-opus-4-7` | $15.00 | $75.00 | ✅ | ✅ | Overkill for grading |
| `google/gemini-2.5-flash` | ~$0.15 | ~$0.60 | ✅ | ✅ | Cheapest, currently default |
| `google/gemini-2.5-pro` | ~$1.25 | ~$10.00 | ✅ | ✅ | Mid-tier |
| `openai/gpt-4o-mini` | $0.15 | $0.60 | ✅ | ❌ | Cheap baseline |
| `openai/gpt-5-mini` | ~$0.25 | ~$2.00 | ✅ | partial | Verify pricing + availability |

**Prompt caching discount** (Anthropic): if rubric text is cached, read cost drops ~90%.
Viable since same 232 rubrics reused across millions of grading calls. **Worth implementing.**

## 4. Cost per single grading call

Using 4000 in + 700 out (no thinking) as baseline, 4000 in + 1800 out (with thinking) as upper.

| Model | Cost/call (no thinking) | Cost/call (with thinking) |
|---|---|---|
| `claude-sonnet-4-6` | $0.012 + $0.011 = **$0.023** | $0.012 + $0.027 = **$0.039** |
| `claude-haiku-4-5` | $0.004 + $0.004 = **$0.008** | $0.004 + $0.009 = **$0.013** |
| `gemini-2.5-flash` | $0.0006 + $0.0004 = **$0.001** | $0.0006 + $0.001 = **$0.0016** |
| `gemini-2.5-pro` | $0.005 + $0.007 = **$0.012** | $0.005 + $0.018 = **$0.023** |
| `gpt-4o-mini` | $0.0006 + $0.0004 = **$0.001** | — | 
| `gpt-5-mini` | $0.001 + $0.0014 = **$0.0024** | varies |

**Z prompt caching (Anthropic):** subtract ~$0.008 from input cost dla Sonnet 4.6 → **~$0.015/call with thinking**, ~$0.008/call without.

## 5. Cost per user per month (LLM-graded tasks only)

Assumes `average cost/call` from column above. ABCD tasks excluded (instant grade).

### Scenario A — `gemini-2.5-flash` default ($0.0016/call z thinking)

| Tier | LLM calls | Total cost/month |
|---|---|---|
| Casual (10 calls) | 10 | **$0.016** |
| Moderate (50 calls) | 50 | **$0.08** |
| Power (180 calls) | 180 | **$0.29** |

### Scenario B — `claude-sonnet-4-6` default ($0.039/call z thinking, bez caching)

| Tier | LLM calls | Total cost/month |
|---|---|---|
| Casual (10) | 10 | **$0.39** |
| Moderate (50) | 50 | **$1.95** |
| Power (180) | 180 | **$7.02** |

### Scenario C — `claude-sonnet-4-6` z prompt caching ($0.015/call)

| Tier | LLM calls | Total cost/month |
|---|---|---|
| Casual (10) | 10 | **$0.15** |
| Moderate (50) | 50 | **$0.75** |
| Power (180) | 180 | **$2.70** |

### Scenario D — `claude-haiku-4-5` ($0.013/call z thinking)

| Tier | LLM calls | Total cost/month |
|---|---|---|
| Casual (10) | 10 | **$0.13** |
| Moderate (50) | 50 | **$0.65** |
| Power (180) | 180 | **$2.34** |

## 6. Cost at scale (monthly burn rate)

Hypothetical user mix:
- 60% Casual, 30% Moderate, 10% Power (typical pre-launch cohort)
- Weighted avg calls/user: `0.6×10 + 0.3×50 + 0.1×180 = 6 + 15 + 18 = 39 calls/user/month`

| Users | Sonnet 4.6 (no cache) | Sonnet 4.6 (cache) | Haiku 4.5 | Gemini Flash |
|---|---|---|---|---|
| 100 | $152/mc | $59/mc | $51/mc | $6/mc |
| 1,000 | $1,520/mc | $590/mc | $510/mc | $62/mc |
| 10,000 | $15,200/mc | $5,900/mc | $5,100/mc | $620/mc |

## 7. Implikacje dla Stage 1 pricing

Minimum viable price (break-even per user, zero margin):

- Sonnet 4.6 + caching: ~$0.80/user/month raw cost → **price ≥ 19 PLN/month** (~$5 w CE Europe = ~5× markup, healthy margin)
- Gemini Flash: ~$0.08/user/month → **price ≥ 10 PLN/month** możliwe na limitach
- Haiku 4.5: ~$0.65/user/month → **price ≥ 15 PLN/month**

**Rekomendacja:** price 19-29 PLN/mc działa ekonomicznie przy każdym modelu powyżej pod warunkiem:
- Prompt caching włączone (jeśli Anthropic)
- Rate limit ~180 calls/mc/user zapobiega Power tier wyrywaniu się powyżej assumptions
- Fallback na cheaper model (Haiku/Flash) gdy Sonnet nie dostępny

## 8. Decyzje do wzięcia (pending)

- [ ] **Default model** po cost-efficiency eval pass — Sonnet 4.6 (jakość) vs Haiku 4.5 / Flash (cena)?
- [ ] **Prompt caching implementation** — warto bo zjada ~60% input cost
- [ ] **Rate limit cap** — ile calls/24h/user acceptable? (180/mc = ~6/dzień avg)
- [ ] **Stage 1 cena** — 19, 29, 49 PLN? Decyzja po cost-eval + target retention
- [ ] **Cheapest-good-enough threshold** — jaka minimum acceptable accuracy (vs human grader) uzasadnia przejście z Sonnet na Haiku/Flash?

## 9. Open research

- [ ] **Prompt caching ROI** — verify że Anthropic caching faktycznie pokrywa CKE rubric reuse pattern (92% hit rate szacowane jeśli 232 rubrics są cached z TTL 5min przy ruchu >5 req/5min)
- [ ] **Real token counts** — zrobić 10 grading calls na realnych zdjęciach, zmierzyć actual input/output tokens, zaktualizować tabelę §2
- [ ] **Multimodal token cost** — Anthropic liczy images jako tokens (scaling z rozdzielczością), verify dla typowego student photo
- [ ] **Thinking budget tuning** — `GEMINI_THINKING_BUDGET = -1` (dynamic) vs fixed low budget — porównać quality/cost tradeoff
- [ ] **Prices verification** — potwierdzić wszystkie ceny z OpenRouter/provider pricing pages przed decyzją

## 10. Measured data (fill after real tests)

<!-- Wypełnić po real-photo test run z Sonnet 4.6. -->

### Sonnet 4.6 test run (2026-04-21, N=TBD)

| Metric | Value |
|---|---|
| Avg input tokens | — |
| Avg output tokens | — |
| Avg cost per call | — |
| Accuracy vs human (N=TBD) | — |
| Percent of refusals / human-review flags | — |

### Inne modele — benchmark po eval pass

| Model | Accuracy | Avg cost/call | Notes |
|---|---|---|---|
| claude-sonnet-4-6 | — | — | — |
| claude-haiku-4-5 | — | — | — |
| gemini-2.5-flash | — | — | — |
| gemini-2.5-pro | — | — | — |
| gpt-4o-mini | — | — | — |

## Related

- [`PROJECT_CONTEXT.md`](PROJECT_CONTEXT.md) §staged monetization — Stage 1 pricing trigger
- [`deployment-roadmap.md`](deployment-roadmap.md) Phase 1b — OpenRouter migration enables
  easy model swap bazując na tych liczbach
- [`adr/0003-dokploy-openrouter.md`](adr/0003-dokploy-openrouter.md) — OpenRouter decision
- `matura-app/docs/GRADING_PIPELINE_REVIEW_2026-04-21.md` — eval harness status, blocker na golden data
