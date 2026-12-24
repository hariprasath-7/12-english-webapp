# API Reference

Base URL: `<backend-origin>/api/v1` (local: `http://localhost:8000/api/v1`).  
Interactive OpenAPI docs: `<backend-origin>/docs`; health: `GET /health`.

## Conventions

- **Auth:** `Authorization: Bearer <Supabase access token>` (or local dev token when `AUTH_DEV_MODE=true`). Public endpoints are marked _public_.
- **Content type:** JSON (`application/json`) except textbook upload (`multipart/form-data`).
- **IDs:** UUID strings. **Timestamps:** ISO-8601 UTC.
- **Error shape:**

```json
{
  "detail": "Human readable message",
  "code": "validation_error",
  "errors": ["Option C needs an English explanation", "Option D needs a Tamil explanation"]
}
```

For request-validation failures `errors` is a list of `{field, message}`. Status codes: 400, 401, 403, 404, 409, 422, 500.

- **Access rules:** Student endpoints only expose published chapters/questions and the caller's own records. Admin endpoints require `profiles.role = 'admin'`.

---

## Meta

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| GET | `/` (root, not under `/api/v1`) | public | Service name, docs link. |
| GET | `/health` | public | `{status, database, storage_backend, ai_provider, ocr_provider, environment}`. |

---

## Auth — `/auth`

| Method | Path | Auth | Body | Response |
| --- | --- | --- | --- | --- |
| GET | `/auth/config` | public | — | `{dev_auth_enabled, supabase_configured, supabase_url, supabase_anon_key}` |
| POST | `/auth/dev-login` | public (dev mode only) | `{email, full_name?}` | `{access_token, token_type, user: Profile}` — 403 when disabled. |
| GET | `/auth/me` | any user | — | `Profile {id, email, full_name, avatar_url, role, created_at}` |
| PATCH | `/auth/me` | any user | `{full_name}` | Updated `Profile`. Role cannot be changed. |

---

## Student lessons

| Method | Path | Auth | Response |
| --- | --- | --- | --- |
| GET | `/lessons` | student | `LessonSummary[]`: `{id, chapter_number, title, description, textbook_id, textbook_title, start_page, end_page, question_counts {mcq, fill_blank, written, total}, progress {learned, needs_practice, learning, total}}` |
| GET | `/lessons/{chapter_id}` | student | `LessonDetail`: chapter info + `edition`, `updated_at`, `content: ChapterContent[]` (`id, content_type, title, content_en, content_ta, source_page_start, source_page_end, order_index`), `question_counts`, `progress`. 404 if chapter not published. |

Only chapters with `status = published` and their published questions are counted/returned.

---

## Study Mode

| Method | Path | Auth | Body | Response |
| --- | --- | --- | --- | --- |
| GET | `/study/{chapter_id}/questions` | student | — | `StudyQuestion[]` with full learning content: options (incl. `is_correct`, `explanation_en`, `explanation_ta`), accepted answers, model answers, keywords, expected points, `progress_status`. Empty list when no questions are published; 404 when chapter not published. |
| POST | `/study/questions/{question_id}/mcq-response` | student | `{option_id}` | `{question_id, is_correct, selected_option_id, correct_option_id, correct_option_label, options[], explanation_en, explanation_ta, progress_status}` |
| POST | `/study/questions/{question_id}/fill-blank-response` | student | `{answer}` | `{question_id, is_correct, submitted_answer, expected_answers[], explanation_en, explanation_ta, progress_status}` |
| POST | `/study/questions/{question_id}/written-response` | student | `{self_assessment: "got_it" \| "need_practice" \| null}` | `{question_id, model_answer_en, model_answer_ta, explanation_en, explanation_ta, keywords[], expected_points[], accepted_answers[], recorded_result ("revealed" \| "got_it" \| "need_practice"), progress_status}` |

Each call records a `study_records` entry and updates `student_progress` (correct/`got_it` → learned; incorrect/`need_practice` → needs_practice; reveal only → learning; a reveal never marks a question learned). Option from another question → 422. Unpublished question/chapter → 404.

---

## Test Mode — `/tests`

| Method | Path | Auth | Body | Response |
| --- | --- | --- | --- | --- |
| POST | `/tests` | student | `{chapter_id?: uuid, question_count: 1–50 (default 10), question_types?: ["mcq"\|"fill_blank"\|"written"]}` | `201 TestSession` (safe, no keys). `chapter_id` omitted → mixed test across all published chapters. Balanced selection across allowed types, capped by availability; 422 when no published questions exist. |
| GET | `/tests` | student | — | `TestSummary[]` for the caller: `{id, title, status, scope, chapter_id, chapter_title, question_count, objective_score, max_objective_marks, started_at, submitted_at}` |
| GET | `/tests/{test_id}` | student (owner) | — | `TestSession`: `{id, title, scope, chapter_id, chapter_title, status, question_count, objective_score, max_objective_marks, started_at, submitted_at, questions: TestQuestion[]}`. `TestQuestion` = `{response_id, question_id, order_index, question_type, prompt, prompt_ta, marks, difficulty, options: [{id, option_label, text_en, text_ta}], selected_option_id, selected_option_label, answer_text, answered}` — **never includes correct flags, explanations, model answers, accepted answers, keywords or source metadata**. |
| PUT | `/tests/{test_id}/responses/{response_id}` | student (owner) | `{selected_option_id?: uuid \| null, answer_text?: string \| null}` | `{response_id, selected_option_id, selected_option_label, answer_text, answered}`. Allowed only while `in_progress` (409 after submit). MCQ requires an option from that question; non-MCQ rejects options. |
| POST | `/tests/{test_id}/submit` | student (owner) | — | `TestResult` (full review). Scores objective questions; written remain unscored (`is_correct: null`, `marks_awarded: null`). 409 if already submitted. |
| GET | `/tests/{test_id}/result` | student (owner) | — | `TestResult`; 409 if still in progress. |
| PUT | `/tests/{test_id}/responses/{response_id}/self-assessment` | student (owner) | `{self_assessment: "got_it" \| "need_practice"}` | `{response_id, self_assessment, progress_status}`. Only for written responses; only after submission. Updates progress + records study activity. |

**`TestResult`**:

```json
{
  "id": "...", "title": "Unit 1: ... — Practice Test", "scope": "chapter",
  "chapter_id": "...", "chapter_title": "...", "status": "submitted",
  "question_count": 4, "objective_score": 3, "max_objective_marks": 3, "objective_percentage": 100.0,
  "started_at": "...", "submitted_at": "...",
  "questions": [{
    "response_id": "...", "question_id": "...", "order_index": 0,
    "question_type": "mcq", "prompt": "...", "prompt_ta": null, "marks": 1, "difficulty": "easy",
    "options": [{"id": "...", "option_label": "A", "text_en": "...", "text_ta": null,
                 "explanation_en": "...", "explanation_ta": "...", "is_correct": false}],
    "selected_option_id": "...", "selected_option_label": "B",
    "correct_option_id": "...", "correct_option_label": "B",
    "answer_text": null, "is_correct": true, "marks_awarded": 1, "self_assessment": null,
    "explanation_en": "...", "explanation_ta": "...",
    "model_answer_en": null, "model_answer_ta": null,
    "keywords": [], "expected_points": [], "accepted_answers": [],
    "source_page": 2, "source_reference": "Textbook page 2"
  }],
  "summary": {
    "correct_count": 3, "incorrect_count": 0, "unanswered_count": 0,
    "mcq_correct": 2, "mcq_total": 2, "fill_blank_correct": 1, "fill_blank_total": 1,
    "written_total": 1, "written_got_it": 1, "written_need_practice": 0, "written_not_assessed": 0
  }
}
```

`objective_percentage` is `null` when `max_objective_marks == 0` (written-only test).

---

## Progress — `/progress`

| Method | Path | Auth | Response |
| --- | --- | --- | --- |
| GET | `/progress` | student | `ProgressOverview`: `chapters_studied, chapters_available, questions_learned, questions_needing_practice, total_published_questions, tests_completed, tests_in_progress, mcq_correct, mcq_answered, mcq_accuracy, fill_blank_correct, fill_blank_answered, fill_blank_accuracy, best_score, average_score, written_self_assessment {got_it, need_practice}, chapter_progress[], recent_activity[], recent_tests[]` |

`mcq_accuracy` / `fill_blank_accuracy` are percentages (1 decimal) or `null`; they use Study Mode answers plus submitted test objective responses. `written_self_assessment` is always separate. `recent_activity` includes study records and a `test_submitted` entry (result `completed`); `recent_tests` includes `written_got_it`, `written_need_practice`.

---

## Admin — `/admin` (all endpoints require administrator role)

### Dashboard

| Method | Path | Response |
| --- | --- | --- |
| GET | `/admin/dashboard` | `{textbooks_total, textbooks_processing, chapters_total, chapters_published, questions_total, questions_pending_review, questions_published, jobs_running, jobs_failed, recent_jobs: Job[]}` |

### Textbooks & jobs

| Method | Path | Body | Response |
| --- | --- | --- | --- |
| POST | `/admin/textbooks` | multipart: `file` (PDF), `title`, `edition?`, `description?` | `201 {textbook: TextbookAdmin, job: JobSummary}`. Validates file; 409 on duplicate checksum; schedules processing. |
| GET | `/admin/textbooks` | — | `TextbookAdmin[]` (`...Textbook, chapter_count, question_count, published_question_count, latest_job?`) |
| GET | `/admin/textbooks/{id}` | — | `TextbookAdmin` |
| DELETE | `/admin/textbooks/{id}` | — | `{message}` — cascades chapters/questions and deletes stored PDF. |
| POST | `/admin/textbooks/{id}/reprocess` | — | `202 TextbookUpload`; 409 if a processing job is already active. Existing chapters are kept (idempotent). |
| GET | `/admin/jobs?status=&job_type=&limit=` | — | `Job[]` (`id, job_type, status, progress, attempts, max_attempts, processed_items, total_items, error_message, result_summary, payload, textbook_id, chapter_id, created_at, started_at, completed_at, updated_at`) |
| GET | `/admin/jobs/{id}` | — | `Job` |
| POST | `/admin/jobs/{id}/retry` | — | `202 Job` (failed jobs only; resets attempts and schedules). |

`TextbookAdmin.status ∈ uploaded|processing|processed|failed`; `Job.status ∈ queued|running|completed|failed`.

### Chapters, content & generation

| Method | Path | Body | Response |
| --- | --- | --- | --- |
| GET | `/admin/chapters?textbook_id=&status=` | — | `ChapterAdmin[]` (`...Chapter, textbook_title, question_counts (all statuses), content_count, publish_errors[]`) |
| POST | `/admin/chapters` | `{textbook_id, chapter_number, title, description?, start_page?, end_page?}` | `201 ChapterAdmin` |
| GET | `/admin/chapters/{id}` | — | `ChapterAdminDetail` (+ `content: ChapterContent[]`) |
| PATCH | `/admin/chapters/{id}` | `{chapter_number?, title?, description?, start_page?, end_page?, status?: "draft"\|"published"}` | `ChapterAdmin`. Publishing fails 422 with `errors` if title missing / no reading sections / invalid page range. |
| DELETE | `/admin/chapters/{id}` | — | `{message}` |
| POST | `/admin/chapters/{id}/content` | `{content_type: "section"\|"summary"\|"notes"\|"intro", title?, content_en, content_ta?, source_page_start?, source_page_end?, order_index?}` | `201 ChapterContent` |
| PATCH | `/admin/content/{content_id}` | partial of above | `ChapterContent` |
| DELETE | `/admin/content/{content_id}` | — | `{message}` |
| POST | `/admin/chapters/{id}/generate-questions` | `{mcq_count (0–30), fill_blank_count (0–30), written_count (0–20), instructions?}` | `202 Job`. 422 if total is 0, chapter has no content, or AI provider is not configured. |

> The `202` response returns the job before its background task finishes; poll `GET /admin/jobs/{id}` or the jobs list for completion and `result_summary`.

### Questions & publishing

| Method | Path | Body | Response |
| --- | --- | --- | --- |
| GET | `/admin/questions?chapter_id=&textbook_id=&status=&question_type=&provenance=&search=&page=&limit=` | — | `{items: QuestionAdmin[], total, page, limit, status_counts}` |
| POST | `/admin/questions` | `QuestionCreate` (below) | `201 QuestionAdmin`; 409 duplicate prompt; 422 schema errors. |
| GET | `/admin/questions/{id}` | — | `QuestionAdmin` |
| PATCH | `/admin/questions/{id}` | partial `QuestionUpdate` (prompt, prompt_ta, marks, difficulty, is_important, explanation_*, model_answer_*, keywords, expected_points, accepted_answers, source_*, options?) | `QuestionAdmin`. Options replacement must still be 4 A–D with one correct. Edited questions return to `pending_review` (draft stays draft; archived stays archived). |
| DELETE | `/admin/questions/{id}` | — | `{message}` |
| POST | `/admin/questions/{id}/status` | `{action: "submit_review"\|"approve"\|"reject"\|"publish"\|"unpublish"\|"archive", note?}` | `QuestionAdmin`. Invalid transitions → 409. Approve → 422 with `errors` when content incomplete. Publish → 422 with `errors` when chapter unpublished or content incomplete. |

**`QuestionCreate`**:

```json
{
  "chapter_id": "uuid",
  "question_type": "mcq | fill_blank | written",
  "prompt": "required",
  "prompt_ta": null,
  "marks": 1,
  "difficulty": "easy | medium | hard",
  "is_important": false,
  "explanation_en": null, "explanation_ta": null,
  "model_answer_en": null, "model_answer_ta": null,
  "keywords": [], "expected_points": [], "accepted_answers": [],
  "source_page": 2, "source_reference": "Textbook page 2",
  "options": [
    {"option_label": "A", "text_en": "...", "text_ta": null, "explanation_en": "...", "explanation_ta": "...", "is_correct": true},
    {"option_label": "B", "...": "..."},
    {"option_label": "C", "...": "..."},
    {"option_label": "D", "...": "..."}
  ],
  "status": "pending_review | draft"
}
```

- MCQ requires exactly options A–D with one correct (validated on create/update).
- Fill in the blanks requires `model_answer_en` (correct answer) or `accepted_answers`; the primary answer is stored first and mirrored to `question_answers` rows.
- Written requires `model_answer_en`; marks must be 2 or 4.
- Explanations/keywords/points/source may be saved incomplete as a draft, but `validation_errors` / `approval_errors` block approval/publishing until complete.

**`QuestionAdmin`**:

```json
{
  "id": "...", "chapter_id": "...", "chapter_title": "...", "chapter_number": 1, "textbook_id": "...",
  "question_type": "mcq", "prompt": "...", "prompt_ta": null, "marks": 1, "difficulty": "easy",
  "is_important": false, "explanation_en": "...", "explanation_ta": "...",
  "model_answer_en": null, "model_answer_ta": null, "keywords": [], "expected_points": [], "accepted_answers": [],
  "source_page": 2, "source_reference": "...", "provenance": "ai_generated", "status": "pending_review",
  "generation_job_id": "...", "created_at": "...", "updated_at": "...",
  "reviewed_at": null, "published_at": null,
  "options": [{"id": "...", "option_label": "A", "text_en": "...", "text_ta": null, "explanation_en": "...", "explanation_ta": "...", "is_correct": true, "order_index": 0}],
  "validation_errors": ["Publish the chapter before publishing its questions"],
  "approval_errors": [],
  "can_approve": true,
  "can_publish": false
}
```

- `approval_errors` excludes chapter status; `validation_errors` includes it. `can_approve` (status pending_review + no approval errors) and `can_publish` (status approved + no validation errors) drive the UI buttons.

---

## Frontend service mapping

| Frontend module | Backend endpoints |
| --- | --- |
| `services/authService.js` | `/auth/config`, `/auth/me`, `/auth/dev-login`, Supabase OAuth |
| `services/learningService.js` (`lessonService`) | `/lessons`, `/lessons/{id}` |
| `learningService.js` (`studyService`) | `/study/...` |
| `learningService.js` (`testService`) | `/tests...` |
| `learningService.js` (`progressService`) | `/progress` |
| `services/adminService.js` | all `/admin/...` endpoints |
