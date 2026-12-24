# Database

## 1. Technology & migrations

- **ORM:** SQLAlchemy 2.x typed declarative models (`backend/app/models/`).
- **Migrations:** Alembic (`backend/alembic.ini`, `backend/migrations/`), single initial revision `151fa5f075c8_initial_schema.py` creating all tables, constraints and indexes.
- **Production database:** Supabase PostgreSQL via `DATABASE_URL` (pooled/direct Postgres connection string). Portable types are used (`Uuid`, `JSON`, `DateTime(timezone=True)`, `String/Text/Integer/Float/Boolean`).
- **Local/testing:** SQLite (`sqlite:///./dev.db`, test DB in `backend/tests/`). SQLite is used only for local development/tests; the schema is Postgres-compatible.
- **Supabase-specific SQL:** `supabase/migrations/0001_rls_policies.sql` (RLS) and `0002_storage_bucket.sql` (private bucket). These are applied after Alembic creates the tables.

Apply locally:

```bash
cd backend
DATABASE_URL="sqlite:///./dev.db" ../.venv/Scripts/python -m alembic upgrade head
```

Apply to Supabase (from `backend/`):

```bash
DATABASE_URL="postgresql+psycopg://..." ../.venv/Scripts/python -m alembic upgrade head
```

Then run the SQL files in `supabase/migrations/` via Supabase SQL editor or `supabase db push`.

> Note: `psycopg[binary]` (or `psycopg2-binary`) is required for PostgreSQL connections. It is intentionally optional in `requirements.txt` for SQLite-only local runs; install it in production (see DEPLOYMENT.md).

## 2. Conventions

- Primary keys: application-generated UUIDv4 (`Uuid`).
- All tables except `study_records` have `created_at`/`updated_at` timestamps (timezone-aware, server defaults). `study_records` has `created_at` only.
- Enumerations are stored as short strings with `CHECK` constraints (`status`, `role`, `question_type`, etc.).
- Foreign keys enforce ownership/cascade rules; `ON DELETE SET NULL` is used where history or audit needs to survive, `CASCADE` for owned children.
- Indexes cover foreign keys, lookup filters, uniqueness rules and common composite queries.

## 3. Tables

### 3.1 `profiles`

Mirrors Supabase `auth.users` (id = JWT `sub`).

| Column | Type | Constraints |
| --- | --- | --- |
| id | uuid | PK (no auto-default; set from JWT sub) |
| email | varchar(320) | NOT NULL, UNIQUE, indexed |
| full_name | varchar(200) | nullable |
| avatar_url | varchar(1000) | nullable |
| role | varchar(20) | NOT NULL, default `student`, CHECK in (`student`,`admin`) |
| created_at, updated_at | timestamptz | NOT NULL |

Admin bootstrap: `ADMIN_EMAILS` on profile upsert; frontend/profile updates cannot change `role`.

### 3.2 `textbooks`

| Column | Type | Constraints |
| --- | --- | --- |
| id | uuid | PK |
| title | varchar(300) | NOT NULL |
| subject / grade / board | varchar | defaults `English`, `12`, `Tamil Nadu State Board (Samacheer Kalvi)` |
| edition | varchar(120) | nullable |
| description | text | nullable |
| original_filename | varchar(300) | NOT NULL |
| storage_path | varchar(600) | NOT NULL (private storage key) |
| file_size_bytes | integer | NOT NULL default 0 |
| checksum | varchar(64) | NOT NULL, UNIQUE, indexed (SHA-256; prevents duplicate uploads) |
| page_count | integer | nullable (filled by processing) |
| status | varchar(20) | NOT NULL, CHECK in (`uploaded`,`processing`,`processed`,`failed`) |
| uploaded_by | uuid | FK → profiles.id SET NULL |
| created_at, updated_at | timestamptz | NOT NULL |

### 3.3 `chapters`

| Column | Type | Constraints |
| --- | --- | --- |
| id | uuid | PK |
| textbook_id | uuid | FK → textbooks.id CASCADE, indexed |
| chapter_number | integer | NOT NULL, CHECK ≥ 0 |
| title | varchar(300) | NOT NULL |
| description | text | nullable |
| start_page, end_page | integer | nullable (source pages preserved) |
| status | varchar(20) | NOT NULL, CHECK in (`draft`,`published`), default draft |
| created_at, updated_at | timestamptz | NOT NULL |

Indexes: `(textbook_id, chapter_number)`.

### 3.4 `chapter_content`

Reading material and optional Tamil translations; preserves source page ranges.

| Column | Type | Constraints |
| --- | --- | --- |
| id | uuid | PK |
| chapter_id | uuid | FK → chapters.id CASCADE, indexed |
| content_type | varchar(20) | CHECK in (`summary`,`section`,`notes`,`intro`) |
| title | varchar(300) | nullable |
| content_en | text | NOT NULL |
| content_ta | text | nullable |
| source_page_start, source_page_end | integer | nullable |
| order_index | integer | NOT NULL default 0 |
| created_at, updated_at | timestamptz | NOT NULL |

Index: `(chapter_id, order_index)`.

### 3.5 `generation_jobs`

Persistent processing/AI jobs.

| Column | Type | Constraints |
| --- | --- | --- |
| id | uuid | PK |
| job_type | varchar(30) | NOT NULL, CHECK in (`process_textbook`,`generate_questions`) |
| textbook_id | uuid | FK → textbooks.id CASCADE, nullable, indexed |
| chapter_id | uuid | FK → chapters.id CASCADE, nullable, indexed |
| status | varchar(20) | NOT NULL, CHECK in (`queued`,`running`,`completed`,`failed`) |
| attempts | integer | NOT NULL default 0 |
| max_attempts | integer | NOT NULL default 3 |
| progress | integer | NOT NULL default 0, CHECK 0–100 |
| processed_items, total_items | integer | NOT NULL default 0 |
| error_message | text | nullable |
| result_summary | json | nullable |
| payload | json | nullable (generation counts/instructions) |
| created_by | uuid | FK → profiles.id SET NULL |
| started_at, completed_at | timestamptz | nullable |
| created_at, updated_at | timestamptz | NOT NULL |

Index: `(status, created_at)`.

### 3.6 `questions`

| Column | Type | Constraints |
| --- | --- | --- |
| id | uuid | PK |
| chapter_id | uuid | FK → chapters.id CASCADE, indexed |
| textbook_id | uuid | FK → textbooks.id CASCADE, indexed |
| question_type | varchar(20) | NOT NULL, CHECK in (`mcq`,`fill_blank`,`written`) |
| prompt | text | NOT NULL |
| prompt_ta | text | nullable |
| marks | integer | NOT NULL, CHECK > 0 |
| difficulty | varchar(10) | CHECK in (`easy`,`medium`,`hard`) |
| is_important | boolean | NOT NULL default false |
| explanation_en, explanation_ta | text | nullable at draft; required for publishing (service validation) |
| model_answer_en, model_answer_ta | text | written model answer; fill-blank primary correct answer |
| keywords | json | list of strings (written) |
| expected_points | json | list of strings (written) |
| accepted_answers | json | list of strings (fill blank; includes primary) |
| source_page | integer | nullable |
| source_reference | varchar(300) | nullable (page/paragraph reference) |
| provenance | varchar(20) | NOT NULL, CHECK in (`textbook`,`ai_generated`,`admin_created`) |
| status | varchar(20) | NOT NULL, CHECK in (`draft`,`pending_review`,`approved`,`published`,`rejected`,`archived`) |
| generation_job_id | uuid | FK → generation_jobs.id SET NULL (AI/extraction job provenance) |
| checksum | varchar(64) | NOT NULL, indexed (normalised prompt + type; duplicate detection) |
| created_by | uuid | FK → profiles.id SET NULL |
| reviewed_by | uuid | FK → profiles.id SET NULL |
| reviewed_at, published_at | timestamptz | nullable |
| created_at, updated_at | timestamptz | NOT NULL |

Index: `(chapter_id, status)`.

Business-level content validation (not all representable as DB checks) is centralised in `services/questions/factory.py::validation_errors`: four options A–D with one correct, English + Tamil explanation per option, fill accepted answers + explanations, written marks ∈ {2,4} + model answer + keywords + points + explanations, source reference present, and chapter published before publishing.

### 3.7 `question_options`

| Column | Type | Constraints |
| --- | --- | --- |
| id | uuid | PK |
| question_id | uuid | FK → questions.id CASCADE, indexed |
| option_label | varchar(1) | CHECK in (`A`,`B`,`C`,`D`) |
| text_en | text | NOT NULL |
| text_ta | text | nullable |
| explanation_en, explanation_ta | text | nullable at draft; required for publishing |
| is_correct | boolean | NOT NULL default false |
| order_index | integer | NOT NULL default 0 |
| created_at, updated_at | timestamptz | NOT NULL |

Unique index: `(question_id, option_label)`.

### 3.8 `question_answers`

Canonical answer rows for non-MCQ questions (accepted alternatives for fill-in-the-blank, model answers for written).

| Column | Type | Constraints |
| --- | --- | --- |
| id | uuid | PK |
| question_id | uuid | FK → questions.id CASCADE, indexed |
| answer_type | varchar(20) | CHECK in (`accepted`,`model`) |
| answer_text | text | NOT NULL |
| answer_ta | text | nullable |
| is_primary | boolean | NOT NULL default false |
| order_index | integer | NOT NULL default 0 |
| created_at, updated_at | timestamptz | NOT NULL |

### 3.9 `test_sessions`

| Column | Type | Constraints |
| --- | --- | --- |
| id | uuid | PK |
| student_id | uuid | FK → profiles.id CASCADE, indexed |
| chapter_id | uuid | FK → chapters.id SET NULL, nullable |
| title | varchar(300) | NOT NULL |
| scope | varchar(20) | CHECK in (`chapter`,`all`) |
| question_count | integer | NOT NULL |
| status | varchar(20) | NOT NULL, CHECK in (`in_progress`,`submitted`) |
| objective_score | float | nullable (set on submission) |
| max_objective_marks | float | nullable |
| started_at | timestamptz | NOT NULL |
| submitted_at | timestamptz | nullable |
| created_at, updated_at | timestamptz | NOT NULL |

Index: `(student_id, status)`. Ownership is enforced in the service layer (foreign key does not imply authorization).

### 3.10 `test_responses`

| Column | Type | Constraints |
| --- | --- | --- |
| id | uuid | PK |
| test_session_id | uuid | FK → test_sessions.id CASCADE, indexed |
| question_id | uuid | FK → questions.id SET NULL, nullable |
| order_index | integer | NOT NULL default 0 |
| question_snapshot | json | NOT NULL — full frozen question incl. keys/options/explanations/model answer |
| selected_option_id | uuid | nullable (snapshot option id) |
| selected_option_label | varchar(1) | nullable |
| answer_text | varchar(5000) | nullable |
| is_correct | boolean | nullable (objective only; null for written/unanswered) |
| marks_awarded | float | nullable (written always null) |
| self_assessment | varchar(20) | nullable, CHECK in (`got_it`,`need_practice`) |
| answered_at | timestamptz | nullable |
| created_at, updated_at | timestamptz | NOT NULL |

Unique index: `(test_session_id, question_id)`.

**Snapshot reliability:** all display/scoring after submission uses `question_snapshot`, so editing or deleting a question never changes historical results. Test session APIs strip everything except safe fields until submission.

### 3.11 `student_progress`

| Column | Type | Constraints |
| --- | --- | --- |
| id | uuid | PK |
| student_id | uuid | FK → profiles.id CASCADE, indexed |
| question_id | uuid | FK → questions.id CASCADE, indexed |
| chapter_id | uuid | FK → chapters.id CASCADE, indexed (denormalised for chapter stats) |
| status | varchar(20) | NOT NULL, CHECK in (`learning`,`learned`,`needs_practice`) |
| attempts | integer | NOT NULL default 0 |
| correct_attempts | integer | NOT NULL default 0 |
| last_activity_type | varchar(30) | nullable |
| last_studied_at | timestamptz | nullable |
| created_at, updated_at | timestamptz | NOT NULL |

Unique index `(student_id, question_id)`; index `(student_id, chapter_id)`.

### 3.12 `study_records`

Append-only activity log (MCQ answers, fill checks, written reveals, self-assessments).

| Column | Type | Constraints |
| --- | --- | --- |
| id | uuid | PK |
| student_id | uuid | FK → profiles.id CASCADE, indexed |
| question_id | uuid | FK → questions.id SET NULL, nullable |
| chapter_id | uuid | FK → chapters.id SET NULL, nullable |
| activity_type | varchar(30) | CHECK in (`mcq_answer`,`fill_blank_check`,`written_reveal`,`written_self_assess`) |
| result | varchar(20) | CHECK in (`correct`,`incorrect`,`revealed`,`got_it`,`need_practice`) |
| created_at | timestamptz | NOT NULL |

Index: `(student_id, created_at)`.

## 4. Row Level Security (Supabase)

Defined in `supabase/migrations/0001_rls_policies.sql`:

- `public.is_admin()` security-definer helper checks `profiles.role = 'admin'` for `auth.uid()`.
- **profiles:** select/update own; admin select/update; trigger blocks role/email/id changes outside backend/service role; no client inserts/deletes.
- **textbooks:** admin select only.
- **chapters / chapter_content:** authenticated students may select published chapters and content of published chapters; admin can manage all.
- **questions / question_options / question_answers:** admin select only; **no student policies** (answer keys are only served by the backend with Test Mode protection).
- **generation_jobs:** admin select only.
- **test_sessions / test_responses / student_progress / study_records:** students select their own rows; admin selects all; no client write policies (backend writes only). This prevents score forgery or modification of submitted tests through the Supabase client.
- **storage:** bucket `textbooks` private, PDF mime type, 100 MB limit; no client policies.

## 5. Migration procedure

1. Back up the database (Supabase dashboard → Database → Backups).
2. Run `alembic upgrade head` against the Supabase DB URL (CI/CD or manually).
3. Apply new SQL files in `supabase/migrations/` in order.
4. Verify with `alembic current`, `/health`, and the admin dashboard.
5. Never edit production schema manually; all changes belong in Alembic migrations in source control.
