"""Schemas for Student Synonyms Practice and Listen & Spell."""

from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field


class WeakWordOut(BaseModel):
    word_id: UUID
    word: str
    meaning_ta: str | None = None
    wrong_count: int
    last_activity_type: str


class PracticeSummaryOut(BaseModel):
    published_words_count: int
    can_practice_synonyms: bool
    synonyms_attempts: int
    synonyms_correct: int
    synonyms_accuracy_percent: float | None = None
    spelling_attempts: int
    spelling_correct: int
    spelling_accuracy_percent: float | None = None
    weak_words: list[WeakWordOut] = []


class WordCardOut(BaseModel):
    word_id: UUID
    word: str
    meaning_en: str
    meaning_ta: str | None = None
    synonyms: list[str] = []
    example_sentence: str | None = None
    difficulty: Literal["easy", "medium", "hard"]


class SynonymQuestionOut(BaseModel):
    word_id: UUID
    mode: Literal["choose", "meaning"]
    difficulty: Literal["easy", "medium", "hard"]
    speech_text: str
    hint_meaning_ta: str | None = None
    options: list[str]


class SynonymCheckRequest(BaseModel):
    word_id: UUID
    mode: Literal["choose", "meaning"]
    selected_answer: str = Field(min_length=1, max_length=1000)


class SynonymCheckOut(BaseModel):
    is_correct: bool
    correct_answer: str
    selected_answer: str
    word: str
    meaning_en: str
    meaning_ta: str | None = None
    synonyms: list[str] = []
    example_sentence: str | None = None
    selected_option_note: str | None = None


class MatchWordItem(BaseModel):
    id: UUID
    word: str


class MatchSynonymItem(BaseModel):
    synonym: str


class MatchRoundOut(BaseModel):
    words: list[MatchWordItem]
    synonyms: list[MatchSynonymItem]


class MatchPairInput(BaseModel):
    word_id: UUID
    synonym: str = Field(min_length=1, max_length=500)


class MatchCheckRequest(BaseModel):
    pairs: list[MatchPairInput] = Field(min_length=1, max_length=10)


class MatchPairResult(BaseModel):
    word_id: UUID
    word: str
    selected_synonym: str
    correct_synonym: str
    is_correct: bool
    meaning_en: str
    meaning_ta: str | None = None
    synonyms: list[str] = []
    example_sentence: str | None = None


class MatchCheckOut(BaseModel):
    score: int
    total: int
    results: list[MatchPairResult]


class SpellingNextOut(BaseModel):
    word_id: UUID
    difficulty: Literal["easy", "medium", "hard"]
    speech_text: str
    hint_meaning_ta: str | None = None
    letter_count: int = 0
    first_letter: str | None = None
    speech_sentence: str | None = None
    masked_sentence: str | None = None


class SpellingCheckRequest(BaseModel):
    word_id: UUID
    answer: str = Field(default="", max_length=200)
    reveal: bool = False


class SpellingCheckOut(BaseModel):
    is_correct: bool
    case_mismatch_only: bool = False
    submitted_answer: str
    expected_word: str | None = None
    meaning_en: str | None = None
    meaning_ta: str | None = None
    synonyms: list[str] = []
    example_sentence: str | None = None
    message: str
