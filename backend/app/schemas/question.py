from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field, field_validator, model_validator

from app.schemas.common import ORMModel

OptionLabel = Literal["A", "B", "C", "D"]


def _strip_list(values: list[str] | None) -> list[str]:
    seen: set[str] = set()
    result: list[str] = []
    for raw in values or []:
        value = (raw or "").strip()
        if value and value.lower() not in seen:
            seen.add(value.lower())
            result.append(value)
    return result


class OptionIn(BaseModel):
    option_label: OptionLabel
    text_en: str = Field(min_length=1)
    text_ta: str | None = None
    explanation_en: str | None = None
    explanation_ta: str | None = None
    is_correct: bool = False

    @field_validator("text_en")
    @classmethod
    def _strip_text(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("Option text cannot be empty")
        return v


class OptionOut(ORMModel):
    id: UUID
    option_label: str
    text_en: str
    text_ta: str | None = None
    explanation_en: str | None = None
    explanation_ta: str | None = None
    is_correct: bool = False
    order_index: int = 0


class QuestionBaseInput(BaseModel):
    prompt: str = Field(min_length=1)
    prompt_ta: str | None = None
    marks: int | None = Field(default=None, ge=1, le=20)
    difficulty: Literal["easy", "medium", "hard"] = "medium"
    is_important: bool = False
    explanation_en: str | None = None
    explanation_ta: str | None = None
    model_answer_en: str | None = None
    model_answer_ta: str | None = None
    keywords: list[str] = Field(default_factory=list)
    expected_points: list[str] = Field(default_factory=list)
    accepted_answers: list[str] = Field(default_factory=list)
    source_page: int | None = Field(default=None, ge=1)
    source_reference: str | None = Field(default=None, max_length=300)

    @field_validator("prompt")
    @classmethod
    def _strip_prompt(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("Question text cannot be empty")
        return v

    @field_validator("keywords", "expected_points", "accepted_answers")
    @classmethod
    def _clean_list(cls, v: list[str] | None) -> list[str]:
        return _strip_list(v)


class QuestionCreate(QuestionBaseInput):
    chapter_id: UUID
    question_type: Literal["mcq", "fill_blank", "written"]
    options: list[OptionIn] = Field(default_factory=list)
    status: Literal["draft", "pending_review"] = "pending_review"

    @model_validator(mode="after")
    def _structural_checks(self):
        if self.question_type == "mcq":
            if len(self.options) != 4:
                raise ValueError("MCQ must have exactly four options")
            labels = [o.option_label for o in self.options]
            if sorted(labels) != ["A", "B", "C", "D"]:
                raise ValueError("MCQ options must be labelled A, B, C and D")
            if sum(1 for o in self.options if o.is_correct) != 1:
                raise ValueError("MCQ must have exactly one correct answer")
        elif self.options:
            raise ValueError("Only MCQ questions can have options")
        if self.question_type == "written" and self.marks is not None and self.marks not in (2, 4):
            raise ValueError("Written questions must be 2-mark or 4-mark questions")
        if self.question_type == "fill_blank":
            answers = [a for a in [self.model_answer_en or "", *self.accepted_answers] if a and a.strip()]
            if not answers:
                raise ValueError("Fill in the blanks requires a correct answer")
        if self.question_type == "written":
            if not (self.model_answer_en and self.model_answer_en.strip()):
                raise ValueError("Written questions require a model answer")
        return self


class QuestionUpdate(BaseModel):
    prompt: str | None = Field(default=None, min_length=1)
    prompt_ta: str | None = None
    marks: int | None = Field(default=None, ge=1, le=20)
    difficulty: Literal["easy", "medium", "hard"] | None = None
    is_important: bool | None = None
    explanation_en: str | None = None
    explanation_ta: str | None = None
    model_answer_en: str | None = None
    model_answer_ta: str | None = None
    keywords: list[str] | None = None
    expected_points: list[str] | None = None
    accepted_answers: list[str] | None = None
    source_page: int | None = Field(default=None, ge=1)
    source_reference: str | None = Field(default=None, max_length=300)
    options: list[OptionIn] | None = None

    @field_validator("prompt")
    @classmethod
    def _strip_prompt(cls, v: str | None) -> str | None:
        if v is None:
            return v
        v = v.strip()
        if not v:
            raise ValueError("Question text cannot be empty")
        return v

    @field_validator("keywords", "expected_points", "accepted_answers")
    @classmethod
    def _clean_list(cls, v: list[str] | None) -> list[str] | None:
        if v is None:
            return None
        return _strip_list(v)

    @model_validator(mode="after")
    def _check_options(self):
        if self.options is not None:
            if len(self.options) != 4:
                raise ValueError("MCQ must have exactly four options")
            labels = [o.option_label for o in self.options]
            if sorted(labels) != ["A", "B", "C", "D"]:
                raise ValueError("MCQ options must be labelled A, B, C and D")
            if sum(1 for o in self.options if o.is_correct) != 1:
                raise ValueError("MCQ must have exactly one correct answer")
        return self


class QuestionAdminOut(ORMModel):
    id: UUID
    chapter_id: UUID
    chapter_title: str = ""
    chapter_number: int = 0
    textbook_id: UUID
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
    provenance: str
    status: str
    generation_job_id: UUID | None = None
    created_at: datetime
    updated_at: datetime
    reviewed_at: datetime | None = None
    published_at: datetime | None = None
    options: list[OptionOut] = []
    validation_errors: list[str] = []
    approval_errors: list[str] = []
    can_approve: bool = False
    can_publish: bool = False


class QuestionStatusUpdate(BaseModel):
    action: Literal["submit_review", "approve", "reject", "publish", "unpublish", "archive"]
    note: str | None = Field(default=None, max_length=1000)


class QuestionListOut(BaseModel):
    items: list[QuestionAdminOut]
    total: int
    page: int
    limit: int
    status_counts: dict[str, int] = {}
