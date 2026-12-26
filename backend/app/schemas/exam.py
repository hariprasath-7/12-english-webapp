"""Schemas for Exam Practice (5-Mark Paragraphs, 2-Mark Q&A, 2-Mark Grammar)."""

import uuid

from pydantic import BaseModel, Field


class ParagraphBulletOut(BaseModel):
    en: str
    ta: str
    keywords: list[str] = Field(default_factory=list)
    blank_word: str
    blank_options: list[str] = Field(default_factory=list)


class ExamParagraphOut(BaseModel):
    paragraph_id: uuid.UUID
    slug: str
    category: str
    question_no: str
    order_index: int
    title: str
    author: str | None = None
    prompt: str
    bullets: list[ParagraphBulletOut]
    moral: str | None = None
    moral_ta: str | None = None
    best_score: int | None = None
    completed_steps: list[str] = Field(default_factory=list)


class ExamAttemptIn(BaseModel):
    item_kind: str = Field(pattern="^(paragraph|poetry_qa|grammar)$")
    item_id: uuid.UUID
    activity_type: str = Field(max_length=30)
    score: int | None = None
    max_score: int | None = None
    is_correct: bool = True


class ExamBatchAttemptsIn(BaseModel):
    attempts: list[ExamAttemptIn] = Field(default_factory=list, max_length=200)


class ExamBatchAttemptsOut(BaseModel):
    saved: int
