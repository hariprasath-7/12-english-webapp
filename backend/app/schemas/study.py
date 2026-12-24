from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field


class StudyOptionOut(BaseModel):
    id: UUID
    option_label: str
    text_en: str
    text_ta: str | None = None
    explanation_en: str | None = None
    explanation_ta: str | None = None
    is_correct: bool = False


class StudyQuestionOut(BaseModel):
    id: UUID
    chapter_id: UUID
    question_type: str
    prompt: str
    prompt_ta: str | None = None
    marks: int
    difficulty: str
    is_important: bool
    explanation_en: str | None = None
    explanation_ta: str | None = None
    model_answer_en: str | None = None
    model_answer_ta: str | None = None
    keywords: list[str] = []
    expected_points: list[str] = []
    accepted_answers: list[str] = []
    source_page: int | None = None
    source_reference: str | None = None
    provenance: str = "admin_created"
    options: list[StudyOptionOut] = []
    progress_status: str | None = None


class MCQResponseRequest(BaseModel):
    option_id: UUID


class MCQResponseResult(BaseModel):
    question_id: UUID
    is_correct: bool
    selected_option_id: UUID
    correct_option_id: UUID
    correct_option_label: str
    options: list[StudyOptionOut]
    explanation_en: str | None = None
    explanation_ta: str | None = None
    progress_status: str


class FillBlankResponseRequest(BaseModel):
    answer: str = Field(min_length=1, max_length=1000)


class FillBlankResponseResult(BaseModel):
    question_id: UUID
    is_correct: bool
    submitted_answer: str
    expected_answers: list[str]
    explanation_en: str | None = None
    explanation_ta: str | None = None
    progress_status: str


class WrittenResponseRequest(BaseModel):
    self_assessment: Literal["got_it", "need_practice"] | None = None


class WrittenResponseResult(BaseModel):
    question_id: UUID
    model_answer_en: str | None = None
    model_answer_ta: str | None = None
    explanation_en: str | None = None
    explanation_ta: str | None = None
    keywords: list[str] = []
    expected_points: list[str] = []
    accepted_answers: list[str] = []
    recorded_result: str
    progress_status: str | None = None


class StudyRecordOut(BaseModel):
    id: UUID
    activity_type: str
    result: str
    question_id: UUID | None = None
    chapter_id: UUID | None = None
    created_at: datetime
