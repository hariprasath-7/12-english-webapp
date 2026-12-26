"""Schemas for Antonyms (Opposites) practice endpoints."""

import uuid

from pydantic import BaseModel, Field


class AntonymWordOut(BaseModel):
    antonym_id: uuid.UUID
    word: str
    antonyms: list[str]
    antonym_display: str
    meaning_en: str
    meaning_ta: str | None = None
    antonym_meaning_en: str | None = None
    antonym_meaning_ta: str | None = None
    example_sentence: str | None = None
    example_sentence_ta: str | None = None
    prefix_tip: str | None = None
    pdf_note: str | None = None
    set_number: int
    order_index: int
    lesson_number: int | None = None
    lesson_title: str | None = None
    latest_status: str | None = None


class AntonymSetSummary(BaseModel):
    set_number: int
    total_words: int
    learned_count: int
    need_practice_count: int
    correct_count: int = 0
    wrong_count: int = 0


class AntonymAttemptIn(BaseModel):
    antonym_id: uuid.UUID
    activity_type: str = Field(pattern="^(antonym_mcq|antonym_match|flashcard_got_it|flashcard_need_practice)$")
    submitted_answer: str = ""


class AntonymBatchAttemptsIn(BaseModel):
    attempts: list[AntonymAttemptIn] = Field(default_factory=list, max_length=200)


class AntonymBatchAttemptsOut(BaseModel):
    saved: int
