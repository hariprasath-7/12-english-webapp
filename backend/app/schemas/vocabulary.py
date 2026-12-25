"""Schemas for Admin Student Management and Vocabulary CRUD."""

from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field, field_validator

from app.schemas.common import ORMModel


# ---------------------------------------------------------------------------
# Student Management (Admin)
# ---------------------------------------------------------------------------
class PreRegisteredStudentCreate(BaseModel):
    email: str = Field(min_length=3, max_length=320)
    full_name: str | None = Field(default=None, max_length=200)

    @field_validator("email")
    @classmethod
    def _normalize_email(cls, v: str) -> str:
        v = v.strip().lower()
        if "@" not in v or "." not in v.split("@")[-1]:
            raise ValueError("Enter a valid email address")
        return v

    @field_validator("full_name")
    @classmethod
    def _strip_name(cls, v: str | None) -> str | None:
        if v is None:
            return None
        v = v.strip()
        return v or None


class StudentStatusUpdate(BaseModel):
    is_active: bool


class StudentSummaryOut(ORMModel):
    id: UUID
    email: str
    full_name: str | None = None
    avatar_url: str | None = None
    is_active: bool
    created_at: datetime
    tests_completed: int = 0
    avg_objective_percent: float | None = None
    vocab_attempts: int = 0
    vocab_correct: int = 0
    vocab_wrong: int = 0
    vocab_accuracy_percent: float | None = None


class PreRegisteredStudentOut(ORMModel):
    id: UUID
    email: str
    full_name: str | None = None
    is_active: bool
    linked_profile_id: UUID | None = None
    created_at: datetime


class StudentListOut(BaseModel):
    students: list[StudentSummaryOut]
    pre_registered: list[PreRegisteredStudentOut]
    total_students: int
    active_students: int


class StudentDetailOut(StudentSummaryOut):
    study_questions_learned: int = 0
    spelling_attempts: int = 0
    spelling_correct: int = 0
    spelling_wrong: int = 0
    spelling_accuracy_percent: float | None = None
    synonyms_attempts: int = 0
    synonyms_correct: int = 0
    synonyms_wrong: int = 0
    synonyms_accuracy_percent: float | None = None
    synonym_test_attempts: int = 0
    synonym_test_correct: int = 0
    synonym_test_wrong: int = 0
    match_attempts: int = 0
    match_correct: int = 0
    match_wrong: int = 0


# ---------------------------------------------------------------------------
# Vocabulary Management (Admin)
# ---------------------------------------------------------------------------
def _clean_synonyms(values: list[str]) -> list[str]:
    cleaned: list[str] = []
    seen: set[str] = set()
    for raw in values:
        item = (raw or "").strip()
        if not item:
            continue
        key = item.lower()
        if key not in seen:
            seen.add(key)
            cleaned.append(item)
    return cleaned


class VocabularyWordCreate(BaseModel):
    word: str = Field(min_length=1, max_length=120)
    meaning_en: str = Field(min_length=1, max_length=1000)
    meaning_ta: str | None = Field(default=None, max_length=1000)
    synonyms: list[str] = Field(default_factory=list)
    example_sentence: str | None = Field(default=None, max_length=1000)
    example_sentence_ta: str | None = Field(default=None, max_length=1000)
    difficulty: Literal["easy", "medium", "hard"] = "easy"
    chapter_id: UUID | None = None
    lesson_number: int | None = Field(default=None, ge=1, le=6)
    status: Literal["draft", "published"] = "draft"

    @field_validator("word", "meaning_en")
    @classmethod
    def _strip_required(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("This field cannot be empty")
        return v

    @field_validator("meaning_ta", "example_sentence", "example_sentence_ta")
    @classmethod
    def _strip_optional(cls, v: str | None) -> str | None:
        if v is None:
            return None
        v = v.strip()
        return v or None

    @field_validator("synonyms")
    @classmethod
    def _normalize_synonyms(cls, v: list[str]) -> list[str]:
        return _clean_synonyms(v)


class VocabularyWordUpdate(BaseModel):
    word: str | None = Field(default=None, min_length=1, max_length=120)
    meaning_en: str | None = Field(default=None, min_length=1, max_length=1000)
    meaning_ta: str | None = Field(default=None, max_length=1000)
    synonyms: list[str] | None = None
    example_sentence: str | None = Field(default=None, max_length=1000)
    example_sentence_ta: str | None = Field(default=None, max_length=1000)
    difficulty: Literal["easy", "medium", "hard"] | None = None
    chapter_id: UUID | None = None
    lesson_number: int | None = Field(default=None, ge=1, le=6)

    @field_validator("word", "meaning_en")
    @classmethod
    def _strip_non_empty(cls, v: str | None) -> str | None:
        if v is None:
            return None
        v = v.strip()
        if not v:
            raise ValueError("This field cannot be empty")
        return v

    @field_validator("meaning_ta", "example_sentence", "example_sentence_ta")
    @classmethod
    def _strip_optional(cls, v: str | None) -> str | None:
        if v is None:
            return None
        v = v.strip()
        return v or None

    @field_validator("synonyms")
    @classmethod
    def _normalize_synonyms(cls, v: list[str] | None) -> list[str] | None:
        if v is None:
            return None
        return _clean_synonyms(v)


class VocabularyStatusUpdate(BaseModel):
    status: Literal["draft", "published"]


class VocabularyWordOut(ORMModel):
    id: UUID
    word: str
    meaning_en: str
    meaning_ta: str | None = None
    synonyms: list[str] = []
    example_sentence: str | None = None
    example_sentence_ta: str | None = None
    difficulty: Literal["easy", "medium", "hard"]
    chapter_id: UUID | None = None
    chapter_title: str | None = None
    lesson_number: int | None = None
    lesson_title: str | None = None
    status: Literal["draft", "published"]
    publish_errors: list[str] = []
    created_at: datetime
    updated_at: datetime


class VocabularyListOut(BaseModel):
    items: list[VocabularyWordOut]
    total: int
    published_count: int
    draft_count: int
