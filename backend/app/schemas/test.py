from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field

from app.schemas.study import StudyOptionOut


class TestCreateRequest(BaseModel):
    chapter_id: UUID | None = None
    question_count: int = Field(default=10, ge=1, le=50)
    question_types: list[Literal["mcq", "fill_blank", "written"]] | None = None


class SafeOptionOut(BaseModel):
    id: UUID
    option_label: str
    text_en: str
    text_ta: str | None = None


class TestQuestionOut(BaseModel):
    response_id: UUID
    question_id: UUID | None = None
    order_index: int
    question_type: str
    prompt: str
    prompt_ta: str | None = None
    marks: int
    difficulty: str
    options: list[SafeOptionOut] = []
    selected_option_id: UUID | None = None
    selected_option_label: str | None = None
    answer_text: str | None = None
    answered: bool = False


class TestSessionOut(BaseModel):
    id: UUID
    title: str
    scope: str
    chapter_id: UUID | None = None
    chapter_title: str | None = None
    status: str
    question_count: int
    objective_score: float | None = None
    max_objective_marks: float | None = None
    started_at: datetime
    submitted_at: datetime | None = None
    questions: list[TestQuestionOut] = []


class SaveResponseRequest(BaseModel):
    selected_option_id: UUID | None = None
    answer_text: str | None = Field(default=None, max_length=5000)


class SaveResponseResult(BaseModel):
    response_id: UUID
    selected_option_id: UUID | None = None
    selected_option_label: str | None = None
    answer_text: str | None = None
    answered: bool


class TestResultQuestion(BaseModel):
    response_id: UUID
    question_id: UUID | None = None
    order_index: int
    question_type: str
    prompt: str
    prompt_ta: str | None = None
    marks: int
    difficulty: str
    options: list[StudyOptionOut] = []
    selected_option_id: UUID | None = None
    selected_option_label: str | None = None
    correct_option_id: UUID | None = None
    correct_option_label: str | None = None
    answer_text: str | None = None
    is_correct: bool | None = None
    marks_awarded: float | None = None
    self_assessment: str | None = None
    explanation_en: str | None = None
    explanation_ta: str | None = None
    model_answer_en: str | None = None
    model_answer_ta: str | None = None
    keywords: list[str] = []
    expected_points: list[str] = []
    accepted_answers: list[str] = []
    source_page: int | None = None
    source_reference: str | None = None


class ResultSummary(BaseModel):
    correct_count: int = 0
    incorrect_count: int = 0
    unanswered_count: int = 0
    mcq_correct: int = 0
    mcq_total: int = 0
    fill_blank_correct: int = 0
    fill_blank_total: int = 0
    written_total: int = 0
    written_got_it: int = 0
    written_need_practice: int = 0
    written_not_assessed: int = 0


class TestResultOut(BaseModel):
    id: UUID
    title: str
    scope: str
    chapter_id: UUID | None = None
    chapter_title: str | None = None
    status: str
    question_count: int
    objective_score: float | None = None
    max_objective_marks: float | None = None
    objective_percentage: float | None = None
    started_at: datetime
    submitted_at: datetime | None = None
    questions: list[TestResultQuestion] = []
    summary: ResultSummary


class SelfAssessmentRequest(BaseModel):
    self_assessment: Literal["got_it", "need_practice"]


class SelfAssessmentResult(BaseModel):
    response_id: UUID
    self_assessment: str
    progress_status: str


class TestSummaryOut(BaseModel):
    id: UUID
    title: str
    status: str
    scope: str
    chapter_id: UUID | None = None
    chapter_title: str | None = None
    question_count: int
    objective_score: float | None = None
    max_objective_marks: float | None = None
    started_at: datetime
    submitted_at: datetime | None = None
