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
    item_kind: str = Field(pattern="^(paragraph|poetry_qa|prose_qa|grammar)$")
    item_id: uuid.UUID
    activity_type: str = Field(max_length=30)
    score: int | None = None
    max_score: int | None = None
    is_correct: bool = True


class ExamBatchAttemptsIn(BaseModel):
    attempts: list[ExamAttemptIn] = Field(default_factory=list, max_length=200)


class ExamBatchAttemptsOut(BaseModel):
    saved: int


class PoetryItemOut(BaseModel):
    poetry_id: uuid.UUID
    slug: str
    poem_number: int
    poem_title: str
    poet: str
    item_type: str
    order_index: int
    stanza_label: str | None = None
    prompt_line: str
    question: str
    answer: str
    answer_ta: str | None = None
    keywords: list[str] = Field(default_factory=list)
    options: list[str] = Field(default_factory=list)
    answer_chunks: list[str] = Field(default_factory=list)
    clue_tip: str | None = None
    clue_tip_ta: str | None = None
    completed_steps: list[str] = Field(default_factory=list)
    correct_count: int = 0
    wrong_count: int = 0


class OneMarkItemOut(BaseModel):
    one_mark_id: uuid.UUID
    slug: str
    topic: str
    order_index: int
    prompt: str
    answer: str
    meaning_ta: str | None = None
    group_label: str | None = None
    hint: str | None = None
    options: list[str] = Field(default_factory=list)


class ProseQaItemOut(BaseModel):
    prose_qa_id: uuid.UUID
    slug: str
    unit_number: int
    unit_title: str
    author: str | None = None
    order_index: int
    question: str
    answer: str
    answer_ta: str | None = None
    keywords: list[str] = Field(default_factory=list)
    options: list[str] = Field(default_factory=list)


class GrammarItemOut(BaseModel):
    grammar_id: uuid.UUID
    slug: str
    topic: str
    question_no: str
    order_index: int
    group_label: str | None = None
    prompt: str
    instruction: str | None = None
    answer: str
    explanation_ta: str | None = None
    rule_tip: str | None = None
    options: list[str] = Field(default_factory=list)


class SpotErrorItemOut(BaseModel):
    spot_error_id: uuid.UUID
    slug: str
    category: str
    order_index: int
    incorrect_sentence: str
    wrong_word: str
    right_word: str
    corrected_sentence: str
    explanation_ta: str | None = None
    rule_tip: str | None = None
    options: list[str] = Field(default_factory=list)
