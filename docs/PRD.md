# Product Requirements Document (PRD)

**Product:** Padikkalam 12 — 12th English, made simple  
**Scope:** One student, one subject: Tamil Nadu State Board (Samacheer Kalvi), 12th Standard, English only.

## 1. Problem

A 12th Standard student in Tamil Nadu struggles with English. Textbooks and typical question banks explain in dense English, assume comfort with the language, and mix study material with exam-style testing. The student needs a calm, simple place to:

1. Learn one question at a time with explanations they understand (simple English **and** Tamil).
2. Practise tests that feel like the real thing without fear, with honest feedback afterwards.
3. See real evidence of progress to stay motivated.

Administrators (the student's teacher/parent) need to turn the official textbook PDF into published lessons and questions safely, without accidentally publishing unverified or incomplete AI content.

## 2. Goals

- Explain every answer in simple English **and** Tamil.
- Teach before testing; never mark a question learned just because it was viewed.
- Keep objective scores and written self-assessment strictly separate.
- Make textbook ingestion and question management real, reviewable and safe.
- Protect student data, answer keys and submitted tests.

## 3. Non-goals

- Other subjects, other standards, other boards, or multi-subject accounts.
- Official examination prediction or claims that generated questions are official exam questions.
- Chat/tutor features, payments, social features, messaging, leaderboards.
- Public file sharing of textbook PDFs (files remain private).

## 4. Roles

| Role | Capabilities |
| --- | --- |
| **Student** | Sign in, see published lessons, study questions, take tests, see results, track own progress, edit display name, sign out. Can only access published content and own records. |
| **Administrator** | Everything a student can see (for verification) plus upload/manage textbooks, monitor processing jobs, manage chapters/reading sections, trigger AI generation, create/edit/review/reject/approve/publish/unpublish/delete questions, publish/unpublish chapters. |

Administrators are bootstrapped **only** from the server-side `ADMIN_EMAILS` allow-list (or Supabase/service role management). Users can never self-assign the role.

## 5. Information architecture

### Student navigation (deliberately simple)

- **Home** — greeting, continue-learning hero, stats, Study/Test quick actions.
- **Lessons** — published chapters grouped by textbook, searchable.
  - **Chapter detail** — metadata, reading sections (English, optional Tamil toggle), Study Mode and Test Mode entry cards, progress summary.
  - **Study Mode** — one question at a time.
  - **Test Mode** — exam-like answering, then **Results**.
- **My Progress** — stats, accuracy, chapter progress, recent activity, test history, separate written self-check count.
- **Profile** — identity, display-name update, sign out.

Mobile uses a four-item bottom navigation; desktop uses a simple top navigation.

### Admin navigation

Dashboard · Textbooks · Processing jobs · Chapters (and Chapter editor) · Question bank (and Question editor) · Review queue · Publishing.

## 6. Feature specifications

### 6.1 Authentication

- Production: Supabase Auth with Google OAuth. Frontend signs in via `supabase.auth.signInWithOAuth({ provider: 'google' })`; the access token (JWT) is sent as `Authorization: Bearer` to FastAPI; FastAPI verifies it (legacy HS256 secret or asymmetric JWKS).
- Local development: when the backend sets `AUTH_DEV_MODE=true` (forced off in production) and exposes it via `/auth/config`, the login page offers an email/name form and two demo quick sign-ins.
- On first authenticated request the backend upserts a `profiles` row keyed by the JWT `sub`.

### 6.2 PDF processing pipeline

1. Admin uploads a PDF with a title (edition, notes optional).
2. Validation: `.pdf` extension, non-empty, size ≤ `MAX_PDF_MB`, magic bytes `%PDF-`, readable by PyMuPDF, not encrypted, page count ≤ 2000.
3. SHA-256 checksum; duplicate upload of the same PDF returns `409`.
4. Private storage (`textbooks/{textbook_id}/{safe_filename}`) — Supabase Storage or local filesystem in dev/tests.
5. A persistent `generation_jobs` job (`process_textbook`) extracts text per page (1-based page numbers preserved). Pages with little/no text trigger the configured OCR fallback (none / Tesseract / HTTP OCR service).
6. Chapter detection matches `UNIT n`, `CHAPTER n`, etc., skips table-of-contents pages and detects duplicate headings. If no heading is found, one chapter covers the whole document.
7. Each chapter gets reading sections grouped by page ranges (≤ 6000 chars per section) preserving source pages.
8. Existing exercises are heuristically extracted (MCQs with 4 options and printed answer; 2-mark and 4-mark written questions under "Answer the following…" headers) and saved as **pending review** drafts. They intentionally lack explanations/model answers, so they cannot be approved until an administrator completes them.
9. Reprocessing is idempotent: existing chapters (by chapter number) are skipped, and no duplicate questions are created.

### 6.3 AI question generation

- Admin chooses counts for MCQ, fill-in-the-blank and written (2/4 marks) plus optional instructions.
- A persistent job (`generate_questions`) calls the configured provider with a strict JSON prompt through the chapter text with `[PAGE n]` markers.
- Every returned item is validated with Pydantic (structure, required explanations in English + Tamil, MCQ option rules, written marks in {2,4}, keywords/points). Invalid items are skipped and reported. Source page must fall inside the chapter's page range.
- Duplicate detection uses a normalised prompt checksum plus fuzzy similarity ≥ 0.90 against existing prompts in the chapter.
- Created questions are `pending_review` with provenance `ai_generated`; **nothing is auto-published**.
- AI output is practice material, labelled in the admin UI as AI-generated and requiring verification against the textbook. The site never claims generated questions are official exam questions.

### 6.4 Question system

Exactly three formats:

| Format | Required for approval/publishing |
| --- | --- |
| **MCQ** | Exactly 4 options labelled A–D; exactly one correct; every option has text + **English explanation + Tamil explanation**; question text; source reference/page. Marks = 1. |
| **Fill in the blanks** | Question text with blank; one correct answer + accepted alternatives; simple English explanation; Tamil explanation; source reference/page. |
| **Written (2 or 4 marks)** | Question text; model answer (English; Tamil optional); simple English explanation; Tamil explanation; non-empty important keywords; non-empty expected answer points; source reference/page. Only 2-mark and 4-mark categories exist. |

Additional metadata on every question: marks, difficulty (easy/medium/hard), important-question flag, source page, source reference, provenance (`textbook`, `ai_generated`, `admin_created`), review/publishing audit fields.

Admin question lifecycle:

```text
draft / rejected --submit_review--> pending_review --approve--> approved --publish--> published
                                         |                        |                        |
                                         +--------reject----------+                        +--unpublish--> approved
                                                            (publish requires chapter published + valid content)
```

Editing a published/approved/pending/rejected question returns it to `pending_review` so edits are always reviewed before students see them. Deleting a question never corrupts submitted tests (snapshots).

### 6.5 Study Mode

- Lists published questions for a published chapter.
- **MCQ:** select an option → immediate correctness feedback → correct answer revealed → every one of the four options explained individually in English and Tamil → general explanation. "Try again" is allowed (each attempt is recorded).
- **Fill in the blanks:** type answer → check → correct/incorrect feedback, expected answers, explanations. Matching is case-insensitive, punctuation-tolerant and accepts configured alternatives.
- **Written:** write an answer → "Show model answer" → model answer (English/Tamil), keywords, expected points, explanation → compare → "Got it" or "Need more practice".
- Progress rules: correct MCQ/fill answer or written "Got it" → **learned**; wrong or "Need more practice" → **needs_practice**; revealing a model answer only → **learning** (never learned). Merely loading questions creates no progress or activity.
- Every answer/check/reveal/self-assessment writes a `study_records` row and updates `student_progress`.

### 6.6 Test Mode

- Student starts a test from a chapter with a chosen number of questions (or a mixed test across published chapters via API); the server selects a balanced mix across question types, capped by availability.
- At creation the server freezes a **snapshot** of each question (prompt, options, correct flags, explanations, model answers, accepted answers, keywords, points, source).
- Before submission, APIs return only safe fields (prompt, options text, marks, difficulty) — no correct flags, explanations, accepted answers, model answers, keywords or source metadata.
- Answers save automatically (MCQ on selection; text on blur / navigation / submit flush). Navigation: previous/next/skip, numbered navigator with answered state.
- Submission locks the test (`submitted`, immutable). Scoring: MCQ + fill-in-the-blank are auto-scored (full marks or zero); written answers are **never** auto-scored (`is_correct = null`, `marks_awarded = null`).
- Results show: objective score and percentage, correct/incorrect/unanswered counts, MCQ and fill-blank breakdown, **separate** written self-assessment summary, every question with selected vs correct answer, all four MCQ option explanations (English + Tamil), fill expected answers/explanations, written model answers/keywords/points. Written self-assessment ("Got it"/"Need more practice") can be set after submission and writes progress + activity.
- Objective tests with no objective questions have no percentage (written-only test).
- Editing a question later does not change a submitted test's results (snapshot).

### 6.7 Progress

For the signed-in student (computed on request):

- Chapters studied / available.
- Questions learned; questions needing more practice.
- Tests completed / in progress.
- MCQ accuracy and fill-in-the-blank accuracy (Study Mode answers + submitted-test objective answers).
- Best and average objective test percentage.
- Written self-assessment counts (Got it / Need more practice) — separate from objective accuracy.
- Per-published-chapter progress (total questions, learned, needs practice, learning, studied, last studied).
- Recent learning activity (study records + submitted tests) and test history.
- Correct empty states: no published lessons vs. not started yet.

### 6.8 Publishing

- Chapter can be published when it has a title and at least one reading section; publishing a chapter does not automatically publish its questions.
- Approved question can be published only when its chapter is published and content validation passes (all MCQ option explanations, blanks answers/explanations, written model/keywords/points, source reference).
- Unpublishing a chapter hides it and all its questions from students. Unpublishing a question returns it to `approved`.

## 7. UX and design direction

- Mobile-first, warm paper background, indigo primary, marigold accents, mint for correct and rose for incorrect.
- Large readable typography (Plus Jakarta Sans) with Noto Sans Tamil for Tamil text.
- Friendly, non-intimidating wording; short explanations; "Not quite — let's learn from it" tone.
- Every control is functional (no placeholder buttons): uploads, retries, publishing, filters, search, pagination, self-assessment, forms with validation and server errors.
- Clear states: loading, empty, error with retry, saving/loading buttons, toast confirmations, confirm dialogs for destructive actions, accessible labels/roles and visible focus rings.
- Admin pages use a distinct dark sidebar layout with amber branding.

## 8. Success criteria

- Admin can upload a textbook PDF, process it, generate drafts, review/complete/approve questions and publish a chapter + questions end to end.
- Student can study published questions (MCQ, fill-in-blanks, written) with English + Tamil explanations and accurate progress.
- Student can take, submit and review a test without answer leakage, with objective scoring and separate written self-assessment.
- Progress reflects study + test activity accurately, with correct empty states.
- Authorization, ownership, RLS policies and answer-key protection are enforced server-side.
- Tests, build, migrations and a real-browser E2E flow pass.
