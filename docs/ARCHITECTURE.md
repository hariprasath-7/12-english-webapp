# Architecture

## 1. Overview

Padikkalam 12 is a **modular monolith**: one FastAPI backend and one React SPA in one repository, backed by Supabase PostgreSQL/Auth/private Storage in production and SQLite + local storage for development and automated tests.

```text
┌──────────────────────────── Browser (student + admin) ────────────────────────────┐
│  React 19 + Vite + Tailwind CSS v4                                                │
│  React Router · TanStack Query · React Hook Form + Zod · Supabase JS (OAuth)       │
│  services/apiClient ── Bearer JWT ──► FastAPI /api/v1                              │
└────────────────────────────────────────────────────────────────────────────────────┘
                                         │ HTTPS / JSON
┌────────────────────────────────────────▼───────────────────────────────────────────┐
│  FastAPI backend (modular monolith)                                                │
│  api/v1 routers → services → repositories → SQLAlchemy models                      │
│  core: config, DB session, JWT verification (Supabase HS256/JWKS or dev HS256),   │
│        role dependencies, error handling, logging                                  │
│  workers: in-process BackgroundTasks + standalone `python -m app.worker`           │
└───────────────┬───────────────────────────────┬───────────────────────────────────┘
                │ SQLAlchemy (DATABASE_URL)      │ StorageService (private)
        ┌───────▼────────┐              ┌────────▼─────────────┐
        │ Supabase       │              │ Supabase Storage     │
        │ PostgreSQL     │              │ bucket: textbooks    │
        │ + RLS policies │              │ (local FS in dev)    │
        └────────────────┘              └──────────────────────┘
                │
        ┌───────▼──────────────┐      ┌──────────────────────────────┐
        │ Supabase Auth        │      │ AI provider (configurable)   │
        │ Google OAuth → JWT   │      │ OpenAI-compatible/Anthropic/ │
        │                      │      │ Gemini / fixture (synthetic) │
        └──────────────────────┘      └──────────────────────────────┘
```

## 2. Backend layers

| Layer | Location | Responsibility |
| --- | --- | --- |
| API/routers | `app/api/v1/*` | HTTP contract, auth dependencies, status codes, background-task scheduling. No business logic. |
| Schemas | `app/schemas/*` | Pydantic request/response validation & serialization; never return raw ORM models directly. |
| Services | `app/services/*` | Business rules: PDF processing, AI generation + validation, question workflow, study, tests/scoring, progress, jobs, storage. |
| Repositories | `app/repositories/*` | SQLAlchemy queries/persistence. |
| Models | `app/models/*` | 12 relational tables, UUID PKs, FKs, check constraints, indexes, timestamps. |
| Core | `app/core/*` | Settings (`pydantic-settings`), engine/session, JWT verification, dependencies/role checks, domain errors, logging. |

### Key modules

- `services/pdf/extractor.py` — PyMuPDF text extraction preserving 1-based page numbers; OCR fallback for sparse pages; PDF safety checks.
- `services/pdf/ocr.py` — OCR adapters: `tesseract` (via `pytesseract` when the binary exists), `http` (configurable OCR service), `none`.
- `services/pdf/chapter_detector.py` — `UNIT/CHAPTER n` heading detection (skips TOC-like pages) and section grouping with page ranges; fallback single chapter.
- `services/pdf/question_extractor.py` — heuristics for existing textbook MCQs and written exercises.
- `services/ai/provider.py` — provider adapters + prompt builder + JSON extraction; `FixtureAIProvider` (synthetic demo only).
- `services/ai/schemas.py` — Pydantic schema for generated questions + per-type rules + source-page validator.
- `services/ai/generator.py` — validates each item, checks source page range and duplicates (exact normalised checksum + fuzzy ≥ 0.90), persists drafts as `pending_review` with provenance `ai_generated`.
- `services/questions/factory.py` — prompt checksum, answer normalisation/matching, **publication validation** (single source of truth), accepted-answer assembly.
- `services/questions/service.py` — admin CRUD, duplicate check, sync of option/answer rows, review/publishing state machine, admin view with `validation_errors`, `approval_errors`, `can_approve`, `can_publish`.
- `services/tests/service.py` — balanced test creation, snapshotting, safe serialization, answer saving, scoring, immutability, results, self-assessment.
- `services/progress/service.py` — progress recording and the aggregated overview (objective accuracy vs. written self-assessment separated).
- `services/jobs/service.py` — persistent job creation/execution, retries, non-retryable failure classification, textbook status updates.
- `services/textbooks/processor.py` — idempotent PDF → chapters/sections/extracted-question drafts.
- `services/storage.py` — private storage abstraction: Supabase Storage REST (`service_role` key) or local filesystem; path traversal protected.
- `app/worker.py` — polling worker processing queued jobs (`python -m app.worker [--once]`).

## 3. Request and security flows

### 3.1 Authentication

1. **Production (Supabase):** the SPA calls `supabase.auth.signInWithOAuth({ provider: 'google', redirectTo: <origin>/auth/callback })`. Supabase handles OAuth and redirects back with a session. The SPA stores `session.access_token` and sends it as `Authorization: Bearer <jwt>` to FastAPI.
2. FastAPI `verify_token`:
   - If `AUTH_DEV_MODE=true` and algorithm HS256 → verifies with `DEV_JWT_SECRET` and requires `iss=dev-auth` (blocked when `APP_ENV=production`).
   - Else if `SUPABASE_JWT_SECRET` and HS256 → verifies with secret + `aud`.
   - Else if `SUPABASE_URL` and ES256/RS256 → fetches signing key from `<SUPABASE_URL>/auth/v1/.well-known/jwks.json` and verifies.
   - Anything else → 401.
3. `get_current_user` upserts a `profiles` row from claims (`sub`, `email`, `user_metadata.full_name/avatar_url`). Role is assigned **only** from server-side `ADMIN_EMAILS` (promotion) or defaults to `student`. Client payloads can never set a role (`PATCH /auth/me` only accepts `full_name`).
4. `require_admin` returns 403 unless `profile.role == 'admin'`.
5. **Local dev only:** `POST /auth/dev-login` issues a 12-hour HS256 token for a deterministic UUID derived from the email. Enabled only with `AUTH_DEV_MODE=true` and non-production env; admin role still requires membership in `ADMIN_EMAILS`.

### 3.2 Authorization & ownership

- Every student endpoint requires an authenticated profile.
- Student resources are filtered server-side: published chapters only, published questions only, `student_id = current user` for test sessions/responses/progress/records.
- Another student's test returns **404** (existence is not leaked).
- Admin endpoints all use `require_admin`.
- Frontend route guards (`RequireAuth`, `RequireAdmin`, `RequireGuest`) are UX only; server checks are authoritative.

### 3.3 Supabase RLS (defense in depth)

See `supabase/migrations/0001_rls_policies.sql`. Summary:

- Students can directly `SELECT` their own `profiles`, `student_progress`, `study_records`, `test_sessions`, `test_responses`, plus published `chapters`/`chapter_content` (and admin can read admin tables).
- No student policies exist on `questions`, `question_options`, `question_answers`, `generation_jobs` or `textbooks` — the backend is the only path to answer keys and drafts.
- No client write policies exist for student-owned data, tests, progress or content; the backend (owner/service role) performs all writes so scoring, immutability and validation cannot be bypassed through the Supabase client.
- A trigger blocks clients from changing `profiles.role`, `email` or `id`.
- Storage bucket `textbooks` is private with no client policies; only the service role accesses PDFs.

### 3.4 Answer-key protection in Test Mode

- Test creation stores a full snapshot (including keys) in `test_responses.question_snapshot`.
- `GET /tests/{id}` and `PUT .../responses/{response_id}` serialize only safe fields. Automated tests assert that forbidden fields never appear in pre-submission responses.
- `GET /tests/{id}/result` returns keys only for submitted tests; calling it before submission returns `409`.
- After submission, response saving returns `409`; only written `self_assessment` updates are permitted.
- Snapshots guarantee historical integrity when questions are edited or deleted (`question_id` FK is `SET NULL`).

## 4. PDF + AI job architecture

- Jobs are persisted in `generation_jobs` (`queued → running → completed | failed`) with attempts, max_attempts, progress %, processed/total items, `payload`, `result_summary`, error message.
- API endpoints create the job and schedule `run_job_with_retries` as a FastAPI `BackgroundTasks` task. The worker (`app/worker.py`) can poll and process queued jobs independently when reliable long-running processing is needed (e.g., Vercel serverless time limits).
- Retry policy: unexpected exceptions increment attempts and requeue until `max_attempts`; configuration errors (AI not configured, missing content, invalid PDF, deleted textbook/chapter) fail immediately without retrying.
- Idempotency:
  - Textbook uploads: unique checksum → 409.
  - Processing: existing chapters by chapter number are skipped; re-run never duplicates content/questions.
  - Question generation: normalised checksum + fuzzy similarity duplicate checks + invalid/source checks.
- Storage path `textbooks/{id}/{sanitised filename}`; checksum re-verified when processing.

## 5. Frontend architecture

- **Build:** Vite + React 19, JavaScript, Tailwind CSS v4 via `@tailwindcss/vite`.
- **Routing (`App.jsx`):** nested routes with guards; student routes inside `StudentLayout`; admin routes inside `AdminLayout`; auth callback outside guards.
- **Server state:** TanStack Query with centralised hooks per feature (`features/*/hooks.js`). Mutations invalidate related queries (lessons, progress, tests, admin lists). Admin lists poll while jobs are active.
- **Auth state:** `features/auth/AuthContext.jsx` loads `/auth/config`, restores Supabase/dev sessions, exposes `user`, `loginWithDev`, `loginWithGoogle`, `completeGoogleLogin`, `logout`, `updateName`. Tokens live in `localStorage` via `services/authStore.js`.
- **API client:** `services/apiClient.js` builds URLs from `VITE_API_URL`, attaches Bearer token, serialises JSON/FormData, normalises errors (`ApiError` with `status`, `errors`).
- **Forms:** React Hook Form + Zod (login, profile, textbook upload, chapters, content sections, question editor, generate form).
- **Pages:** all student and admin pages listed in the PRD; loading/empty/error states everywhere; confirm dialogs for deletions/rejections; toasts for outcomes.
- **Design system:** `components/ui.jsx` (Button, Card, Badge, Modal, ConfirmDialog, Field, Inputs, ProgressBar, StatCard, EmptyState, ErrorState, Alert, Toast, Spinner) and `components/learning.jsx` (BilingualBlock, QuestionTypeBadge, DifficultyBadge, StatusBadge, ProvenanceBadge, FeedbackBanner, ScoreRing).
- **Styling:** CSS custom theme tokens in `src/index.css` (paper/ink/brand/sun/mint/rose palettes, Plus Jakarta Sans + Noto Sans Tamil, subtle fade/pop animations). Mobile bottom navigation, desktop top navigation, admin sidebar + mobile drawer.

## 6. Error handling and observability

- Backend domain errors (`AppError` subclasses) → JSON `{detail, code, errors}` with 400/401/403/404/409/422.
- Pydantic validation errors → 422 with `errors: [{field, message}]`.
- Unhandled errors are logged with stack traces and return a generic 500 message.
- Request logging via uvicorn; application logs via configured logger. `GET /health` reports DB connectivity, storage backend, AI provider, OCR provider, environment.
- Frontend shows API messages and field-level details; network failures produce a friendly retryable error state.

## 7. Notable engineering decisions

| Decision | Rationale |
| --- | --- |
| Alembic is the single source of schema; Supabase SQL files contain only RLS/storage policies | One migration history, works on SQLite and Postgres; RLS is Supabase-specific. |
| Snapshots on test responses | Historical results stay reliable when questions change; answer keys are stored centrally and never leaked. |
| Only backend accesses question tables | Simplifies answer-key protection and avoids duplicating scoring/authorization logic in RLS. |
| Persistent job table + BackgroundTasks + optional worker | Works out of the box in local/dev/Vercel for small PDFs, and upgrades cleanly to a dedicated worker for reliable long processing. |
| Strict publish validation shared by AI/admin/question services | MCQ option explanations, answers, model answers and source references are enforced consistently before publishing. |
| Edits to live questions return them to review | Prevents unreviewed changes reaching students. |
| Local SQLite + filesystem storage + dev login | Lets the whole product (and tests/E2E) run without external credentials, while production uses Supabase as required. |

## 8. Data flow examples

**Student answers an MCQ in Study Mode:** `POST /study/questions/{id}/mcq-response` → service verifies question published & chapter published → evaluates option → writes `study_records` + upserts `student_progress` (learned/needs_practice) → returns all option explanations and progress status → frontend invalidates progress/lessons caches.

**Student submits a test:** `POST /tests/{id}/submit` → ownership + in-progress check → for each response: MCQ compares selected label with snapshot correct label; fill uses normalised answer matching against snapshot accepted answers; written left unscored → objective score/max computed → session set submitted → progress updated for answered objective questions → full result returned (keys from snapshot).

**Admin publishes a question:** `POST /admin/questions/{id}/status {action: publish}` → state must be `approved` → `validation_errors(question, chapter_status)` must be empty → sets `published`, `published_at` → student APIs now include it if the chapter is published.
