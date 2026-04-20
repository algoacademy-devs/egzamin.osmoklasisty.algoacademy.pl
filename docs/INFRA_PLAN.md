# Infrastructure Plan: Database, Auth, Observability

> **⚠️ Partially superseded by ADR 0003 (2026-04-21).** This doc was written 2026-04-18
> assuming Vercel as the deploy target. That decision has changed: hosting is now
> **self-hosted Dokploy (Docker)**, and LLM calls will route through **OpenRouter** instead
> of direct Gemini/OpenAI SDKs. See [adr/0003-dokploy-openrouter.md](adr/0003-dokploy-openrouter.md)
> and [deployment-roadmap.md](deployment-roadmap.md).
>
> **What is still valid here:** the auth strategy (Supabase Auth magic links over the current
> hardcoded-cookie approach), the observability plan, the rate-limit discussion, and the
> closed-beta scoping. The Supabase auth/DB pieces work the same on Dokploy as they would
> have on Vercel — they're not host-specific.
>
> **What is stale:** any reference to "Vercel env vars" or "Vercel dashboard" — on Dokploy
> these are set via the Dokploy project env config. Treat every "Vercel" mention below as
> "Dokploy" when planning the actual work.

**Written:** 2026-04-18
**Status:** Partially superseded 2026-04-21 (see banner above). Auth/observability/rate-limit
plans still applicable; swap Vercel for Dokploy.
**Scope:** Closed beta (~10 users) → foundation for public launch

---

## Problem statement

Current state:
- AI grading results live in **localStorage only** — per-device, per-browser, invisible to us
- We have **zero observability**: can't see what users submitted, what AI returned, whether grading is accurate, or what it costs
- Auth is a **hardcoded dict** in source code (`username === password`) — adding a user requires a production deploy
- The `user` cookie is an **unsigned plain string** — trivially forgeable via `curl -H "Cookie: user=maciek"`
- No rate limiting: one user can trigger 1000 grading API calls with no friction

What we need before inviting beta users:
1. See what the AI is actually returning (quality + cost monitoring)
2. Add/remove users without deploying
3. Properly secured sessions
4. (Eventually) grading history that works across devices

---

## Architecture decisions

### Auth: Supabase Auth with magic links

**Recommendation:** Replace cookie auth with Supabase Auth using email magic links.

**Why magic links for a 10-person beta:**
- No passwords to forget or manage
- Invite-only: disable public signups in Supabase dashboard, invite users manually (they receive a login link by email)
- Adding/removing a user = one click in Supabase dashboard, no deploy needed
- Sessions are signed JWTs stored in httpOnly cookies — fixes the current unsigned-cookie vulnerability
- Free tier, zero infra to manage

**Why not Google OAuth:**
- Polish high school students may not want to auth with Google
- More OAuth setup (client ID, redirect URIs, callback)
- Harder to restrict to specific people

**Why not invite codes:**
- More code to write; for 10 people, manual invite from dashboard is faster
- Can add invite codes later when going public

**Implementation stack:** `@supabase/ssr` (not the deprecated `auth-helpers-nextjs`).  
Server components use the server-side client; client components use the browser client.  
Middleware reads the Supabase session cookie instead of the `user` cookie.

---

### Database: Supabase (PostgreSQL)

Already planned in `docs/deployment-roadmap.md`. Confirms the choice.

**Minimum viable schema (Phase 0–1):**

```sql
-- Grading events: one row per grading call
CREATE TABLE grading_events (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  task_id       TEXT NOT NULL,
  provider      TEXT NOT NULL,          -- 'gemini' | 'openai'
  model         TEXT NOT NULL,          -- 'gemini-2.5-flash' | 'gpt-5.4'
  points_awarded INTEGER NOT NULL,
  max_points    INTEGER NOT NULL,
  confidence    FLOAT,
  need_human_review BOOLEAN,
  duration_ms   INTEGER,
  photo_url     TEXT,                   -- Supabase Storage URL (nullable until Phase 2)
  extracted_solution TEXT,              -- Gemini step-1 output (for prompt debugging)
  result        JSONB NOT NULL,         -- full GradingResult JSON blob
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index for the admin queries we'll run most often
CREATE INDEX ON grading_events (task_id);
CREATE INDEX ON grading_events (user_id, created_at DESC);
CREATE INDEX ON grading_events (need_human_review) WHERE need_human_review = TRUE;
```

**Phase 2 addition (attempts / history):**

```sql
-- User's persisted attempts (replaces localStorage)
-- One "attempt" per solve-and-grade session; may have multiple grading_events
CREATE TABLE attempts (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  task_id       TEXT NOT NULL,
  task_number   TEXT NOT NULL,
  source_year   INTEGER NOT NULL,
  source_level  TEXT NOT NULL,          -- 'PP' | 'PR'
  points_awarded INTEGER NOT NULL,
  max_points    INTEGER NOT NULL,
  photo_url     TEXT,
  grading_event_id UUID REFERENCES grading_events(id),
  result        JSONB NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX ON attempts (user_id, created_at DESC);
CREATE INDEX ON attempts (user_id, task_id);
```

Row Level Security: users can only read/write their own rows. Service role key (server-side only) can read all rows for admin queries.

---

### Image storage: Supabase Storage

Photos are currently sent as base64, used for AI, then discarded. We want to store them for debugging (re-run grading on past images, inspect what AI saw).

**Upload flow (Phase 1+):**

```
Client → [image file] → POST /api/grade
  → API route: upload to Supabase Storage (private bucket "grading-photos")
  → API route: send image data to Gemini
  → API route: write grading_events row (with photo_url)
  → Return GradingResult to client
```

Rationale: the API route is the single authority — client doesn't interact with Supabase Storage directly (avoids CORS, simplifies RLS).

**Storage concern:** Supabase free tier = 1 GB. Estimate: 10 users × 100 gradings × avg 2 MB = 2 GB. **Exceeds free tier.**

Mitigation options (pick one before Phase 2):
1. Client-side image compression before upload (target ≤ 500 KB). Canvas API, `browser-image-compression` lib.
2. Keep only last N photos per user (delete old ones on new upload).
3. Upgrade to Supabase Pro ($25/mo) — includes 100 GB storage.

For closed beta with 10 users, option 1 (compress to ≤ 500 KB) is enough: 10 × 100 × 0.5 MB = 500 MB.

---

## Implementation phases

### Phase 0 — Observability now (today, ~2–3 hours)

**Goal:** See what AI is doing, without touching auth or breaking anything live.

Actions:
1. Create Supabase project (free tier)
2. Create `grading_events` table (schema above)
3. Add `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` to Vercel env vars
4. In `/api/grade/route.ts`: after getting the result, fire-and-forget insert into `grading_events`
   - Include: `task_id`, `provider`, `model`, `points_awarded`, `max_points`, `confidence`, `need_human_review`, `duration_ms`, `extracted_solution`, `result`
   - `user_id`: read from the `user` cookie for now (nullable, will be proper UUID after Phase 1)
   - `photo_url`: null for now
5. Test that grading still works; confirm rows appear in Supabase dashboard

**No auth changes. No client changes. Zero user-facing impact.**

After this: query `grading_events` in Supabase dashboard to see:
- How many gradings per day
- Score distribution per task
- Which tasks have `need_human_review = true`
- Provider/model breakdown

---

### Phase 1 — Auth migration (2–3 days)

**Goal:** Replace hardcoded-dict auth with Supabase Auth. Add/remove users without deploys.

Actions:
1. Install `@supabase/ssr`, `@supabase/supabase-js`
2. Create Supabase Auth server/browser client helpers (standard Next.js App Router pattern)
3. Rewrite `src/middleware.ts` to check Supabase session instead of `user` cookie
4. Replace `src/app/login/actions.ts` with Supabase `signInWithOtp` (magic link)
5. Replace login page form with email-only input (no password field)
6. Disable public signups in Supabase dashboard
7. Manually invite current users (radek, maciek, maja, ...) from dashboard — they get magic link email
8. Update `grading_events` insert to use `auth.uid()` instead of cookie string
9. Add `user_id` column on `attempts` (Phase 2 prep)

**Edge cases:**
- Existing localStorage data remains valid — `StoredAttempt` records don't require auth to read
- Users logging in for the first time: localStorage history still shows (it's per-device)
- Cookie name changes: current `user` cookie → Supabase's `sb-*` cookies. Middleware must handle the transition: if old cookie exists but no Supabase session, redirect to login.

---

### Phase 2 — Persistent attempts in DB (3–5 days)

**Goal:** Multi-device history, admin visibility into what users solved.

Actions:
1. Create `attempts` table (schema above)
2. On grading completion: save attempt to DB in addition to localStorage (localStorage stays as offline fallback)
3. On page load: if user is logged in, fetch DB attempts instead of localStorage
4. LocalStorage migration: on first login post-Phase 2, offer to sync localStorage → DB (one-time migration button), then clear localStorage.
5. Image upload: compress on client (target ≤ 500 KB), upload in API route, store `photo_url`

**Admin view (no custom UI needed yet):**  
Use Supabase dashboard to query. Example queries:
```sql
-- Who's struggling with what topic?
SELECT u.email, t.sub_tag, COUNT(*), AVG(ge.points_awarded::float / ge.max_points)
FROM grading_events ge
JOIN auth.users u ON u.id = ge.user_id
GROUP BY u.email, t.sub_tag;

-- Tasks where AI flags need_human_review most often
SELECT task_id, COUNT(*) as flags
FROM grading_events WHERE need_human_review = TRUE
GROUP BY task_id ORDER BY flags DESC;
```

---

### Phase 3 — Rate limiting + cost tracking (later, pre-public)

- Per-user limit: check count of `grading_events` in last 1 hour in API route; return 429 if > threshold (suggest 20/hr for beta)
- Token cost estimation: log `input_tokens`/`output_tokens` from API response (add to `grading_events` schema)
- Simple `/admin` page (server-only, role-gated) for non-technical viewing

---

## Key edge cases and risks

### 1. LocalStorage data integrity across deploys
Vercel deploys do NOT clear browser localStorage — it's client-side. The `v1` key means data persists unless the user clears their browser. Safe.

### 2. Unsigned cookie forgery (current bug)
The current `user` cookie is an unsigned string. Anyone with network access can forge it (`curl -H "Cookie: user=maciek" ...`). This is fixed by Supabase Auth in Phase 1.

### 3. Gemini 2-step = 2 API calls per grading
Each grading costs 2 Gemini calls (extraction + grading). At Gemini Flash pricing (~$0.0004/grading), 10 users × 200 gradings = $0.80. Not a concern for closed beta, but log it for awareness.

### 4. `extracted_solution` as debugging gold
The Gemini step-1 output (OCR of the handwritten solution) is what the grading prompt actually sees. Storing it in `grading_events.extracted_solution` lets you rerun grading on text without re-uploading images. High value, no cost, small text field.

### 5. Deduplication: same user, same task, multiple attempts
All attempts are stored — this is correct. The task detail page should show all attempts sorted by date. The "score badge" in the task browser should show the latest (or best?). Decision needed before Phase 2: **latest or best score shown in browser?**

### 6. Image storage vs free tier
Addressed above. Compress to ≤ 500 KB on client before Phase 2.

### 7. GDPR for closed beta
10 known users. Email address (personal data) + photos of math solutions (not sensitive personal data per GDPR). For closed beta: get explicit consent before adding users (magic link = "you're accepting to use this service"). Before public launch: privacy policy required.

### 8. Auth on `/api/grade` route
Currently the grading API has no auth check — only the middleware protects pages. The middleware `matcher` excludes `/api/auth` but not `/api/grade`. An unauthenticated request to `POST /api/grade` will work. Phase 1 should add session validation to the API route.

---

## What NOT to do (traps to avoid)

- **Don't build a custom admin panel** — Supabase dashboard is enough for 10 users
- **Don't add invite codes yet** — manually managing 10 users from dashboard is faster and involves zero code
- **Don't migrate localStorage in Phase 0 or 1** — do it in Phase 2 as a deliberate step
- **Don't add Google OAuth** — unnecessary complexity for closed beta
- **Don't change the grading prompt or model** until Phase 0 data shows it's needed
- **Don't add complex rate limiting** until you see abuse (simple DB-count check in Phase 3 is enough)

---

## Decisions

### Score shown in task browser: latest attempt
Show the **latest** attempt score in the task browser badge, not the best. Rationale: best score is motivating but misleading — it can reflect an early lucky guess. Latest score is the most honest signal of current skill, which is what the study flow optimizes for.

### Image compression target: 500 KB
Compress on the client to ≤ 500 KB before upload. Rationale: 10 users × 200 gradings × 0.5 MB = 1 GB — fits inside Supabase free tier storage limit. Gemini 2.5 Flash reads handwriting clearly at this resolution. If quality proves insufficient (tested empirically), raise to 800 KB and accept that Supabase Pro ($25/mo, 100 GB) becomes necessary before public launch anyway.

### Magic link email domain: Supabase default for beta
Use Supabase's default `noreply@mail.supabase.io` for the closed beta. No DNS setup required. Before public launch, configure a custom sending domain (e.g. `noreply@algoacademy.pl`) — this is a pre-launch infra task, not a beta blocker.

---

## Open questions (for the person handling infra setup)

1. **Supabase project / organization:** Should this project live under an existing Supabase organization, or create a new one? Affects billing, access control, and environment isolation.
2. **Custom email sending domain:** Configure before public launch. Requires adding DNS records (SPF, DKIM) for the sending domain. Supabase docs: Settings → Auth → SMTP settings.
