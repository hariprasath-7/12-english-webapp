from datetime import datetime
from uuid import UUID

from pydantic import BaseModel

from app.schemas.common import ORMModel


class JobOut(ORMModel):
    id: UUID
    job_type: str
    status: str
    progress: int
    attempts: int
    max_attempts: int
    processed_items: int
    total_items: int
    error_message: str | None = None
    result_summary: dict | None = None
    payload: dict | None = None
    textbook_id: UUID | None = None
    chapter_id: UUID | None = None
    created_at: datetime
    started_at: datetime | None = None
    completed_at: datetime | None = None
    updated_at: datetime


class AdminDashboardOut(BaseModel):
    textbooks_total: int
    textbooks_processing: int
    chapters_total: int
    chapters_published: int
    questions_total: int
    questions_pending_review: int
    questions_published: int
    jobs_running: int
    jobs_failed: int
    students_total: int = 0
    students_active: int = 0
    vocabulary_published: int = 0
    antonyms_published: int = 0
    paragraphs_published: int = 0
    poetry_published: int = 0
    one_marks_published: int = 0
    prose_qa_published: int = 0
    grammar_published: int = 0
    spot_errors_published: int = 0
    recent_jobs: list[JobOut] = []
