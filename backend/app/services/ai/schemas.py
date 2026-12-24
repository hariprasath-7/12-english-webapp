"""Pydantic-validated schemas for AI-generated questions."""

from typing import Literal

from pydantic import BaseModel, Field, field_validator, model_validator


def _clean_list(values: list[str]) -> list[str]:
    seen: set[str] = set()
    out: list[str] = []
    for value in values:
        cleaned = (value or "").strip()
        if cleaned and cleaned.lower() not in seen:
            seen.add(cleaned.lower())
            out.append(cleaned)
    return out


class GeneratedOption(BaseModel):
    option_label: Literal["A", "B", "C", "D"]
    text_en: str = Field(min_length=1)
    text_ta: str | None = None
    explanation_en: str = Field(min_length=1)
    explanation_ta: str = Field(min_length=1)
    is_correct: bool = False

    @field_validator("text_en", "explanation_en", "explanation_ta")
    @classmethod
    def _non_empty(cls, v: str) -> str:
        v = (v or "").strip()
        if not v:
            raise ValueError("This field is required")
        return v


class GeneratedQuestion(BaseModel):
    question_type: Literal["mcq", "fill_blank", "written"]
    prompt: str = Field(min_length=5)
    prompt_ta: str | None = None
    marks: int = Field(default=1, ge=1, le=10)
    difficulty: Literal["easy", "medium", "hard"] = "medium"
    is_important: bool = False
    explanation_en: str = Field(min_length=1)
    explanation_ta: str = Field(min_length=1)
    options: list[GeneratedOption] = Field(default_factory=list)
    accepted_answers: list[str] = Field(default_factory=list)
    model_answer_en: str | None = None
    model_answer_ta: str | None = None
    keywords: list[str] = Field(default_factory=list)
    expected_points: list[str] = Field(default_factory=list)
    source_page: int | None = None
    source_reference: str | None = None

    @field_validator("prompt", "explanation_en", "explanation_ta")
    @classmethod
    def _non_empty(cls, v: str) -> str:
        v = (v or "").strip()
        if not v:
            raise ValueError("This field is required")
        return v

    @field_validator("accepted_answers", "keywords", "expected_points")
    @classmethod
    def _clean(cls, v: list[str]) -> list[str]:
        return _clean_list(v or [])

    @model_validator(mode="after")
    def _validate_by_type(self):
        if self.question_type == "mcq":
            if len(self.options) != 4:
                raise ValueError("MCQ must contain exactly four options")
            labels = [o.option_label for o in self.options]
            if sorted(labels) != ["A", "B", "C", "D"]:
                raise ValueError("MCQ options must be labelled A, B, C and D exactly once")
            if sum(1 for o in self.options if o.is_correct) != 1:
                raise ValueError("MCQ must have exactly one correct option")
            if self.marks not in (1,):
                self.marks = 1
        elif self.question_type == "fill_blank":
            if self.options:
                raise ValueError("Fill in the blanks questions cannot have options")
            if not (self.model_answer_en and self.model_answer_en.strip()):
                raise ValueError("Fill in the blanks requires a correct answer in model_answer_en")
            correct = self.model_answer_en.strip()
            if correct not in self.accepted_answers:
                self.accepted_answers = _clean_list([correct, *self.accepted_answers])
        elif self.question_type == "written":
            if self.options:
                raise ValueError("Written questions cannot have options")
            if self.marks not in (2, 4):
                raise ValueError("Written questions must be 2-mark or 4-mark questions")
            if not (self.model_answer_en and self.model_answer_en.strip()):
                raise ValueError("Written questions require a model answer")
            if not self.keywords:
                raise ValueError("Written questions require important keywords")
            if not self.expected_points:
                raise ValueError("Written questions require expected answer points")
        return self


def validate_source(item: GeneratedQuestion, start_page: int | None, end_page: int | None) -> str | None:
    """Return an error message when the AI cites a page outside the chapter range."""
    if start_page is None and end_page is None:
        return None
    if item.source_page is None:
        return "Missing source_page reference"
    low = start_page or 1
    high = end_page or start_page or item.source_page
    if item.source_page < low or item.source_page > high:
        return f"source_page {item.source_page} is outside chapter pages {low}-{high}"
    return None
