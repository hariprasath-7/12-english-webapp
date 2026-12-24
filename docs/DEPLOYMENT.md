# Deployment Guide

## Current deployment status

**Not deployed.** No Supabase project credentials, Google OAuth client, Vercel account/token or AI provider keys were available in this environment. The repository is deployment-ready; follow the steps below to go live. Everything has been verified locally (SQLite + local storage + dev login + synthetic fixtures/`fixture` AI provider), including a real-browser E2E flow.

Missing external configuration (exact list):

1. Supabase project (URL, anon key, service role key, database connection string, JWT secret or JWKS).
2. Google OAuth client configured in Supabase Auth (+ redirect URLs).
3. Vercel projects for `frontend/` and `backend/` (and a worker host if long processing is needed).
4. AI provider key (`AI_API_KEY`, `AI_PROVIDER`, optional `AI_MODEL`/`AI_BASE_URL`) for real question generation.
5. Optional OCR service/Tesseract if scanned PDFs must be supported.
6. Production domain(s) for CORS, `FRONTEND_URL`, and Google redirect URLs.

---

## 1. Supabase setup

### 1.1 Project & database

1. Create a Supabase project (PostgreSQL).
2. Copy from **Project Settings → API**:
   - Project URL → `SUPABASE_URL`
   - `anon` public key → `SUPABASE_ANON_KEY` (backend + frontend)
   - `service_role` key → `SUPABASE_SERVICE_ROLE_KEY` (backend only — never expose to frontend)
   - JWT secret (legacy HS256 projects) → `SUPABASE_JWT_SECRET`; if the project uses asymmetric signing keys, leave it blank and the backend verifies ES256/RS256 via `<SUPABASE_URL>/auth/v1/.well-known/jwks.json`.
3. Copy the Postgres connection string from **Project Settings → Database** → `DATABASE_URL` (use `postgresql+psycopg://...`, include `?sslmode=require`; the transaction pooler is recommended for serverless).

### 1.2 Database schema & RLS

Install the Postgres driver and run migrations from `backend/`:

```bash
pip install "psycopg[binary]"
export DATABASE_URL="postgresql+psycopg://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:6543/postgres?sslmode=require"
alembic upgrade head
```

Then apply the Supabase SQL migrations in order (SQL editor or Supabase CLI `supabase db push`):

1. `supabase/migrations/0001_rls_policies.sql` — RLS policies, helper functions, role-escalation trigger.
2. `supabase/migrations/0002_storage_bucket.sql` — private `textbooks` bucket (100 MB, PDF only, no client policies).

### 1.3 Storage

- Confirm bucket `textbooks` exists and is **private** (Storage → Buckets).
- Do not add public policies. The backend uses the service role key to upload/download; signed URLs are available server-side if ever needed.
- Set `SUPABASE_STORAGE_BUCKET=textbooks` and `STORAGE_BACKEND=supabase` (or `auto`).

### 1.4 Google OAuth

1. In Google Cloud Console → APIs & Services → Credentials, create an **OAuth 2.0 Web client**.
2. Authorised JavaScript origins: `https://<your-frontend-domain>` and `http://localhost:5173` (for local).
3. Authorised redirect URI: `https://<your-supabase-project-ref>.supabase.co/auth/v1/callback`.
4. In Supabase Dashboard → Authentication → Providers → **Google**: enable and paste Client ID/Secret.
5. Authentication → URL Configuration:
   - Site URL: `https://<your-frontend-domain>`
   - Redirect URLs: `https://<your-frontend-domain>/auth/callback` and `http://localhost:5173/auth/callback`.

### 1.5 Admin bootstrap

- Set backend `ADMIN_EMAILS=youradmin@gmail.com` (comma-separated). When that user first signs in, the backend creates their profile with `role='admin'`. Other users always become `student`.
- No API allows self-assignment of the admin role; the RLS trigger also blocks role changes from Supabase client sessions.
- To promote another admin later, add their email to `ADMIN_EMAILS` and have them sign in (or update via service role/DB owner).

---

## 2. Backend deployment (Vercel-compatible FastAPI)

### 2.1 Vercel project

- Create a Vercel project with **Root Directory = `backend/`**, Framework Preset = Other.
- Files provided:
  - `backend/api/index.py` — exposes `app` from `app.main`.
  - `backend/vercel.json` — Python function config (`memory 1024`, `maxDuration 60`, `includeFiles: app/**`) and rewrite all paths to `/api/index`.
  - `backend/requirements.txt` — pinned dependencies (add `psycopg[binary]` for PostgreSQL).
  - `backend/.python-version` (`3.12`).
- Vercel auto-detects Python from `api/index.py` and installs `requirements.txt` from the project root.

Environment variables (Vercel → Project → Settings → Environment Variables):

| Variable | Value |
| --- | --- |
| `APP_ENV` | `production` |
| `DATABASE_URL` | Supabase Postgres connection string (`postgresql+psycopg://...`) |
| `CORS_ORIGINS` | `https://<frontend-domain>` |
| `FRONTEND_URL` | `https://<frontend-domain>` |
| `SUPABASE_URL` | `https://<ref>.supabase.co` |
| `SUPABASE_ANON_KEY` | anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | service role key (secret) |
| `SUPABASE_JWT_SECRET` | legacy JWT secret, or leave empty to use JWKS |
| `SUPABASE_STORAGE_BUCKET` | `textbooks` |
| `STORAGE_BACKEND` | `supabase` |
| `ADMIN_EMAILS` | `youradmin@gmail.com` |
| `AUTH_DEV_MODE` | **`false`** (always in production; dev auth is also hard-disabled when `APP_ENV=production`) |
| `AI_PROVIDER` | `openai` / `anthropic` / `gemini` / `none` |
| `AI_API_KEY`, `AI_MODEL`, `AI_BASE_URL` | provider settings |
| `OCR_PROVIDER` | `none` / `tesseract` / `http` (+ `OCR_API_URL`, `OCR_API_KEY`) |
| `MAX_PDF_MB` | e.g. `100` |
| `JOB_MAX_ATTEMPTS` | `3` |

Verify after deploy:

```bash
curl https://<backend-domain>/health
# {"status":"ok","database":"ok","storage_backend":"supabase",...}
```

### 2.2 Background processing & separate worker

- Upload/generate endpoints create persistent jobs and schedule them via FastAPI `BackgroundTasks`. On Vercel serverless, the function may be frozen/terminated after the response, so **long PDF processing or AI generation is not guaranteed in-process**.
- For reliable processing, deploy the worker (`backend/app/worker.py`) as a long-running service (Railway, Render, Fly.io, a VPS, etc.):
  - Root/build: `backend/`, install `requirements.txt`, start command: `python -m app.worker`
  - Same environment variables as the backend (especially `DATABASE_URL`, `SUPABASE_*`, `AI_*`).
  - It polls `generation_jobs` where `status='queued'`, processes them (with retries) and updates status/progress.
- Alternatively, trigger `python -m app.worker --once` from a scheduled job (e.g., a cron every minute) when jobs are queued.
- Jobs are idempotent and safe if both in-process and worker execution overlap (the runner skips jobs already running/completed).
- If PDFs are large or AI calls are slow, raise function `maxDuration` on a plan that allows it, or rely on the worker for all processing.

---

## 3. Frontend deployment (Vercel)

- Create a Vercel project with **Root Directory = `frontend/`**, Framework Preset = Vite.
- `frontend/vercel.json` configures build (`npm run build`), output (`dist`) and SPA rewrites to `/index.html` (client-side routes such as `/lessons/:id`, `/tests/:id/result`, `/admin/*`, `/auth/callback` work on refresh).
- Environment variables (Production):

| Variable | Value |
| --- | --- |
| `VITE_API_URL` | `https://<backend-domain>` |
| `VITE_SUPABASE_URL` | `https://<ref>.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | Supabase anon key (public by design) |

Never put the service-role key or AI keys in frontend variables.

After deploy, add the frontend domain to backend `CORS_ORIGINS` and Supabase Auth redirect URLs, and redeploy the backend if CORS changed.

---

## 4. Local production-style check

```bash
# Backend
cd backend
alembic upgrade head
uvicorn app.main:app --host 0.0.0.0 --port 8000

# Frontend
cd frontend
npm ci
npm run build
npm run preview -- --port 5173
```

With the env values above, the production build talks to the backend URL from `VITE_API_URL`.

---

## 5. Verification checklist

| Check | Command / action |
| --- | --- |
| Backend tests | `cd backend && python -m pytest tests -q` |
| Frontend tests | `cd frontend && npm test` |
| Frontend build | `cd frontend && npm run build` |
| Migration upgrade/downgrade | `alembic upgrade head`, `alembic downgrade base`, `alembic upgrade head` |
| Backend health | `GET /health` shows `database: ok` |
| Real-browser E2E (local) | Fresh DB + servers running → `cd frontend && npm run e2e:verify` (Edge/Chrome) |
| Production smoke | Sign in with Google as an `ADMIN_EMAILS` user → `/admin`; upload a real textbook PDF; confirm job completes; generate → review → publish; student Google login sees the lesson and can study/test; progress updates. |

### E2E script notes

- `npm run e2e:verify` expects a fresh database (it uploads a PDF with a unique checksum; a duplicate returns 409). Reset local DB with `alembic downgrade base && alembic upgrade head` or delete `backend/dev.db` and re-run `alembic upgrade head`.
- It requires `AUTH_DEV_MODE=true`, `ADMIN_EMAILS` containing `admin@example.com`, `AI_PROVIDER=fixture` (or another configured provider) and local storage on the backend.
- Screenshots land in `docs/screenshots/`.

---

## 6. Security checklist for production

- [ ] `APP_ENV=production`, `AUTH_DEV_MODE=false`.
- [ ] `ADMIN_EMAILS` contains only trusted administrator emails.
- [ ] Service-role key and AI keys exist only in backend env vars.
- [ ] `CORS_ORIGINS` lists only real frontend origins.
- [ ] Supabase RLS migrations applied; storage bucket private.
- [ ] Supabase Google redirect URLs restricted to the real domain + localhost (dev).
- [ ] `alembic upgrade head` executed before first use; RLS SQL applied after schema.
- [ ] Database backups enabled in Supabase.
- [ ] Worker deployed (or cron) for reliable PDF/AI jobs.

## 7. Known limitations / remaining external work

- Real Google sign-in and Supabase-backed storage/DB will only be exercised after Supabase + Google credentials are supplied; local verification used dev login, SQLite and local storage.
- Real AI provider calls were not executed without API keys; validation/dedupe/fallback behaviour was tested with stub and synthetic fixture providers. Add your key and run one generation job to confirm provider access/quota.
- Real OCR requires Tesseract installed in the runtime image (`tesseract` binary + `pytesseract`) or an HTTP OCR service; neither was available locally (the fallback path is unit-tested with a stub OCR function).
- No official textbook PDF was available; all pipeline verification used clearly labelled synthetic fixtures.
