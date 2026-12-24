from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field

from app.schemas.common import ORMModel


class TextbookOut(ORMModel):
    id: UUID
    title: str
    subject: str
    grade: str
    board: str
    edition: str | None = None
    description: str | None = None
    original_filename: str
    file_size_bytes: int
    checksum: str
    page_count: int | None = None
    status: Literal["uploaded", "processing", "processed", "failed"]
    created_at: datetime
    updated_at: datetime


class JobSummary(ORMModel):
    id: UUID
    job_type: str
    status: str
    progress: int
    attempts: int
    max_attempts: int
    created_at: datetime
    completed_at: datetime | None = None


class TextbookAdminOut(TextbookOut):
    chapter_count: int = 0
    question_count: int = 0
    published_question_count: int = 0
    latest_job: JobSummary | None = None


class ChapterPublicOut(ORMModel):
    id: UUID
    textbook_id: UUID
    chapter_number: int
    title: str
    description: str | None = None
    start_page: int | None = None
    end_page: int | None = None
    status: str
    created_at: datetime
    updated_at: datetime


class ChapterContentOut(ORMModel):
    id: UUID
    chapter_id: UUID
    content_type: Literal["summary", "section", "notes", "intro"]
    title: str | None = None
    content_en: str
    content_ta: str | None = None
    source_page_start: int | None = None
    source_page_end: int | None = None
    order_index: int


class QuestionCounts(BaseModel):
    mcq: int = 0
    fill_blank: int = 0
    written: int = 0
    total: int = 0


class ChapterProgressCounts(BaseModel):
    learned: int = 0
    needs_practice: int = 0
    learning: int = 0
    total: int = 0


class LessonSummary(BaseModel):
    id: UUID
    chapter_number: int
    title: str
    description: str | None = None
    textbook_id: UUID
    textbook_title: str
    start_page: int | None = None
    end_page: int | None = None
    question_counts: QuestionCounts
    progress: ChapterProgressCounts


class LessonDetail(BaseModel):
    id: UUID
    chapter_number: int
    title: str
    description: str | None = None
    textbook_id: UUID
    textbook_title: str
    edition: str | None = None
    start_page: int | None = None
    end_page: int | None = None
    content: list[ChapterContentOut]
    question_counts: QuestionCounts
    progress: ChapterProgressCounts
    updated_at: datetime | None = None


class ChapterAdminOut(ChapterPublicOut):
    textbook_title: str = ""
    question_counts: QuestionCounts
    content_count: int = 0
    publish_errors: list[str] = []


class ChapterAdminDetailOut(ChapterAdminOut):
    content: list[ChapterContentOut] = []


class TextbookUploadOut(BaseModel):
    textbook: TextbookAdminOut
    job: JobSummary


class ChapterCreate(BaseModel):
    textbook_id: UUID
    chapter_number: int = Field(ge=0)
    title: str = Field(min_length=1, max_length=300)
    description: str | None = None
    start_page: int | None = Field(default=None, ge=1)
    end_page: int | None = Field(default=None, ge=1)


class ChapterUpdate(BaseModel):
    chapter_number: int | None = Field(default=None, ge=0)
    title: str | None = Field(default=None, min_length=1, max_length=300)
    description: str | None = None
    start_page: int | None = Field(default=None, ge=1)
    end_page: int | None = Field(default=None, ge=1)
    status: Literal["draft", "published"] | None = None


class ChapterContentCreate(BaseModel):
    content_type: Literal["summary", "section", "notes", "intro"] = "section"
    title: str | None = Field(default=None, max_length=300)
    content_en: str = Field(min_length=1)
    content_ta: str | None = None
    source_page_start: int | None = Field(default=None, ge=1)
    source_page_end: int | None = Field(default=None, ge=1)
    order_index: int = 0


class ChapterContentUpdate(BaseModel):
    content_type: Literal["summary", "section", "notes", "intro"] | None = None
    title: str | None = Field(default=None, max_length=300)
    content_en: str | None = Field(default=None, min_length=1)
    content_ta: str | None = None
    source_page_start: int | None = Field(default=None, ge=1)
    source_page_end: int | None = Field(default=None, ge=1)
    order_index: int | None = None


class GenerateQuestionsRequest(BaseModel):
    mcq_count: int = Field(default=4, ge=0, le=30)
    fill_blank_count: int = Field(default=2, ge=0, le=30)
    written_count: int = Field(default=2, ge=0, le=20)
    instructions: str | None = Field(default=None, max_length=2000)
