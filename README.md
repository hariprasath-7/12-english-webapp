# Padikkalam 12 — 12th English, made simple

A complete full-stack learning website for one **Tamil Nadu State Board (Samacheer Kalvi) 12th Standard English** student. It teaches with **Study Mode**, tests with **Test Mode**, tracks **Progress**, and gives administrators a full **content management** area for uploading the textbook PDF, generating/reviewing questions and publishing lessons.

Every answer is explained in **simple English and Tamil**, and every question can carry its own per-option explanations, model answers and source reference.

---

## What is included

| Area | Status |
| --- | --- |
| Student app (React + Vite + Tailwind + React Router + TanStack Query + RHF + Zod) | Complete — Google login (Supabase OAuth), dev login for local use, dashboard, lessons, chapter detail, Study Mode, Test Mode, results, progress, profile |
| Admin app (same SPA, `/admin`) | Complete — dashboard, PDF upload, textbook management, processing jobs, chapter/content editor, AI generation trigger, question bank, question editor/review queue, publishing |
| Backend (FastAPI + Pydantic + SQLAlchemy + Alembic, modular monolith) | Complete — `/api/v1`, JWT verification, RBAC, ownership checks, answer-key protection, repositories/services, persistent jobs, worker |
| PDF pipeline | Complete — validated private upload, SHA-256 checksum, PyMuPDF extraction with page preservation, OCR fallback (Tesseract or HTTP), chapter detection, section organisation, existing question extraction |
| AI question generation | Complete and provider-configurable (OpenAI-compatible, Anthropic, Gemini, plus a clearly labelled synthetic `fixture` provider for local demos) — Pydantic-validated output, source-page validation, duplicate detection, pending-review drafts only |
| Database | SQLAlchemy models + Alembic migration for all 12 entities + Supabase RLS policies and private storage bucket migration |
| Tests | 67 backend tests (pytest) and 20 frontend tests (Vitest + Testing Library), plus a real-browser Playwright E2E flow (`npm run e2e:verify`) |
| Deployment | Vercel configs for frontend and backend, standalone worker, Supabase setup docs — **not deployed** because Supabase/Vercel/Google credentials and AI keys are not available in this environment |

> **Synthetic fixtures only.** No official textbook PDF was provided. All PDF tests and the browser E2E use a clearly labelled synthetic fixture (`backend/tests/fixtures/synthetic_fixture.pdf`) that says `SYNTHETIC TEST FIXTURE - NOT OFFICIAL TEXTBOOK CONTENT`. Never treat it as real Samacheer Kalvi material. The `fixture` AI provider produces clearly marked synthetic template questions for local demos only.

---

## Repository structure

```text
.
├── frontend/                     # React + Vite SPA
│   ├── src/
│   │   ├── components/           # UI primitives + learning components
│   │   ├── features/             # auth context, lessons/study/tests/progress/admin hooks
│   │   ├── layouts/              # StudentLayout, AdminLayout, route guards
│   │   ├── pages/
│   │   │   ├── auth/             # LoginPage, AuthCallbackPage
│   │   │   ├── student/          # Dashboard, Lessons, ChapterDetail, Study, Test, TestResult, Progress, Profile
│   │   │   └── admin/            # Dashboard, Textbooks, Jobs, Chapters, ChapterEditor, Questions, QuestionEdit, Review, Publishing
│   │   ├── services/             # apiClient, authStore, supabase client, endpoint modules
│   │   ├── utils/                # formatting helpers
│   │   └── test/                 # Vitest setup, mock API helper, test suites
│   ├── scripts/e2e-verify.mjs    # Real-browser E2E verification (Playwright + installed Edge/Chrome)
│   ├── public/favicon.svg
│   └── vercel.json
├── backend/
│   ├── app/
│   │   ├── api/v1/               # auth, lessons, study, tests, progress, admin_* routers
│   │   ├── core/                 # settings, DB session, JWT verification, dependencies, errors, logging
│   │   ├── models/               # SQLAlchemy models (12 tables)
│   │   ├── schemas/              # Pydantic request/response schemas
│   │   ├── repositories/         # data access layer
│   │   ├── services/
│   │   │   ├── pdf/              # extractor, OCR fallback, chapter detector, question extractor
│   │   │   ├── ai/               # provider adapters, validated schemas, generator
│   │   │   ├── chapters/         # chapter CRUD, lessons
│   │   │   ├── questions/        # validation, normalisation, review/publish state machine
│   │   │   ├── study/            # Study Mode
│   │   │   ├── tests/            # Test Mode, snapshots, scoring
│   │   │   ├── progress/         # progress recording + aggregation
│   │   │   ├── textbooks/        # upload/management + processing
│   │   │   └── jobs/             # job orchestration, retries
│   │   ├── main.py
│   │   └── worker.py             # standalone polling worker
│   ├── migrations/               # Alembic env + initial migration
│   ├── tests/                    # pytest suite + synthetic PDF fixture
│   ├── api/index.py              # Vercel serverless entry point
│   ├── alembic.ini
│   ├── requirements.txt / requirements-dev.txt
│   └── vercel.json
├── supabase/migrations/          # RLS policies + private storage bucket
├── docs/                         # PRD, Architecture, Database, API, AI generation, Deployment
├── .env.example
└── README.md
```

---

## Quick start (local development)

Prerequisites: **Python 3.12+** (developed and verified on Python 3.14), **Node.js 20+** (verified on Node 24), npm.

### 1. Backend

```bash
python -m venv .venv
# Windows: .venv\Scripts\python -m pip install -r backend\requirements-dev.txt
# macOS/Linux: .venv/bin/pip install -r backend/requirements-dev.txt

cd backend
cp ../.env.example ../.env      # edit values (AUTH_DEV_MODE=true for local sign-in)
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

Minimal local `.env` for demo mode (without Supabase or AI keys):

```env
APP_ENV=development
DATABASE_URL=sqlite:///./dev.db
AUTH_DEV_MODE=true
DEV_JWT_SECRET=local-dev-secret-change-me-0123456789
ADMIN_EMAILS=admin@example.com
AI_PROVIDER=fixture
STORAGE_BACKEND=local
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
```

- Docs: <http://localhost:8000/docs> · Health: <http://localhost:8000/health>
- In demo mode the login page offers **Student demo** (`student@example.com`) and **Admin demo** (`admin@example.com`). The admin demo account only gets the administrator role because its email is in `ADMIN_EMAILS` — never from client input.

### 2. Frontend

```bash
cd frontend
npm install
cp .env.example .env.local      # VITE_API_URL=http://localhost:8000
npm run dev                     # http://localhost:5173
```

### 3. Try the full workflow

1. Sign in as **Admin demo** → **Textbooks** → upload any PDF (for a quick test use `backend/tests/fixtures/synthetic_fixture.pdf`) → processing extracts chapters.
2. Open a chapter → **Generate question drafts** (works with `AI_PROVIDER=fixture` or a real provider) → follow the job on **Processing jobs**.
3. **Review queue** → approve complete drafts (incomplete extracted drafts stay blocked with a list of what's missing).
4. **Publishing** → publish the chapter, then publish approved questions.
5. Sign out → **Student demo** → Study Mode → Test Mode → Results → Progress.

---

## Tests and verification commands

```bash
# Backend tests (67 tests)
cd backend && ../.venv/Scripts/python -m pytest tests -q      # Windows
cd backend && ../.venv/bin/python -m pytest tests -q           # macOS/Linux

# Frontend unit/component tests (20 tests)
cd frontend && npm test

# Frontend production build
cd frontend && npm run build

# Lint & formatting
cd backend && ../.venv/Scripts/python -m ruff check app tests migrations
cd backend && ../.venv/Scripts/python -m ruff format --check app tests migrations
cd frontend && npm run lint && npm run format:check

# Migration validation
cd backend && DATABASE_URL="sqlite:///./check.db" ../.venv/Scripts/python -m alembic upgrade head
cd backend && DATABASE_URL="sqlite:///./check.db" ../.venv/Scripts/python -m alembic downgrade base

# Real-browser E2E against live servers (needs a fresh dev database, Edge or Chrome installed)
#   Terminal 1: backend as above (AUTH_DEV_MODE=true, ADMIN_EMAILS=admin@example.com, AI_PROVIDER=fixture)
#   Terminal 2: cd frontend && npm run dev
cd frontend && npm run e2e:verify
```

The E2E script writes screenshots to `docs/screenshots/` and fails on any browser console/page error.

---

## Documentation

- [docs/PRD.md](docs/PRD.md) — product requirements and behaviour
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — system design, security flows, decisions
- [docs/DATABASE.md](docs/DATABASE.md) — schema, constraints, migrations, RLS
- [docs/API.md](docs/API.md) — every endpoint and contract
- [docs/AI-QUESTION-GENERATION.md](docs/AI-QUESTION-GENERATION.md) — prompt contract, validation, provenance and review policy
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) — Supabase, Google OAuth, Vercel, worker, and remaining steps

---

## Important product rules enforced by the code

- Only **three question formats**: MCQ (four options, one correct, per-option English + Tamil explanations), fill in the blanks (correct answer + accepted alternatives), written (2-mark or 4-mark, model answer, keywords, expected points). None of them can be published until complete.
- **Study Mode** never marks a question learned just because it was opened — only a correct answer or explicit "Got it" self-assessment does.
- **Test Mode** hides every answer and explanation until submission. Objective questions are auto-scored; written answers are never auto-scored — students compare with model answers and self-assess separately. Submitted tests are immutable and keep a snapshot so later question edits don't change historical results.
- **AI/extracted content is never auto-published.** Every draft requires administrator review and publication.
- Student-owned data and answer keys are protected on the backend (ownership checks) and by Supabase RLS policies.
- This website is practice material. AI-generated questions are **not** official examination questions and must be verified against the textbook by the administrator before publishing.
