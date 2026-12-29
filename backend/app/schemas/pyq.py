"""Pydantic schemas for Previous Year Question Papers (PYQ)."""

import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field


class PyqOptionOut(BaseModel):
    code: str
    text: str


class PyqQuestionOut(BaseModel):
    question_id: uuid.UUID
    slug: str
    part: str
    section: str | None = None
    section_title: str | None = None
    section_instruction: str | None = None
    q_number: int
    sub_label: str | None = None
    choice_group: str | None = None
    required_count: int | None = None
    question_type: str
    marks: int
    order_index: int
    prompt: str
    passage_or_lines: str | None = None
    underlined_text: str | None = None
    chart_data: dict | None = None
    options: list[PyqOptionOut] = Field(default_factory=list)
    correct_option: str | None = None
    model_answer: str = ""
    keywords: list[str] = Field(default_factory=list)
    explanation_en: str | None = None
    explanation_ta: str | None = None
    topic_tag: str | None = None
    board_note: str | None = None


class PyqAttemptSummaryOut(BaseModel):
    attempt_id: uuid.UUID
    mode: str
    status: str
    part_i_score: int | None = None
    self_score: float | None = None
    total_score: float | None = None
    max_score: int
    remaining_seconds: int | None = None
    started_at: datetime
    submitted_at: datetime | None = None
    updated_at: datetime


class PyqAttemptOut(PyqAttemptSummaryOut):
    paper_id: uuid.UUID
    answers: dict = Field(default_factory=dict)


class PyqPaperSummaryOut(BaseModel):
    paper_id: uuid.UUID
    slug: str
    year: int
    paper_code: str | None = None
    title: str
    subject: str
    max_marks: int
    duration_minutes: int
    instructions: list[str] = Field(default_factory=list)
    question_count: int = 0
    best_score: float | None = None
    attempt_count: int = 0
    in_progress_attempt: PyqAttemptSummaryOut | None = None


class PyqPaperDetailOut(BaseModel):
    paper_id: uuid.UUID
    slug: str
    year: int
    paper_code: str | None = None
    title: str
    subject: str
    max_marks: int
    duration_minutes: int
    instructions: list[str] = Field(default_factory=list)
    questions: list[PyqQuestionOut] = Field(default_factory=list)
    attempts: list[PyqAttemptSummaryOut] = Field(default_factory=list)


PyqMode = Literal["exam", "practice", "part_I", "part_II", "part_III", "part_IV"]


class PyqAttemptCreateIn(BaseModel):
    paper_slug: str
    mode: PyqMode = "exam"
    resume: bool = True


class PyqAttemptUpdateIn(BaseModel):
    answers: dict | None = None
    remaining_seconds: int | None = Field(default=None, ge=0, le=18000)


class PyqAttemptSubmitIn(BaseModel):
    answers: dict = Field(default_factory=dict)
    remaining_seconds: int | None = Field(default=None, ge=0, le=18000)
