"""Schemas for Unit-grouped Synonyms (Study Mode & Test Mode) and Listen & Spell."""

from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field


class LessonUnitOut(BaseModel):
    lesson_number: int
    title: str
    total_words: int
    learned_count: int
    need_practice_count: int
    correct_count: int = 0
    wrong_count: int = 0


class WeakWordOut(BaseModel):
    word_id: UUID
    word: str
    lesson_number: int | None = None
    lesson_title: str | None = None
    meaning_ta: str | None = None
    wrong_count: int
    last_activity_type: str


class PracticeSummaryOut(BaseModel):
    published_words_count: int
    can_practice_synonyms: bool
    total_attempts: int = 0
    total_correct: int = 0
    total_wrong: int = 0
    synonyms_attempts: int
    synonyms_correct: int
    synonyms_wrong: int = 0
    synonyms_accuracy_percent: float | None = None
    synonym_test_attempts: int = 0
    synonym_test_correct: int = 0
    synonym_test_wrong: int = 0
    match_attempts: int = 0
    match_correct: int = 0
    match_wrong: int = 0
    spelling_attempts: int
    spelling_correct: int
    spelling_wrong: int = 0
    spelling_accuracy_percent: float | None = None
    weak_words: list[WeakWordOut] = []


class BatchAttemptItem(BaseModel):
    word_id: UUID
    activity_type: Literal[
        "synonym_mcq",
        "synonym_match",
        "meaning_mcq",
        "spelling",
        "flashcard_got_it",
        "flashcard_need_practice",
    ]
    submitted_answer: str = Field(default="", max_length=1000)


class BatchAttemptRequest(BaseModel):
    attempts: list[BatchAttemptItem] = Field(min_length=1, max_length=200)


class BatchAttemptOut(BaseModel):
    saved: int


class WordCardOut(BaseModel):
    word_id: UUID
    word: str
    meaning_en: str
    meaning_ta: str | None = None
    synonyms: list[str] = []
    example_sentence: str | None = None
    example_sentence_ta: str | None = None
    difficulty: Literal["easy", "medium", "hard"]
    lesson_number: int | None = None
    lesson_title: str | None = None
    latest_status: Literal["got_it", "need_practice"] | None = None


class FlashcardMarkRequest(BaseModel):
    word_id: UUID
    status: Literal["got_it", "need_practice"]


class FlashcardMarkOut(BaseModel):
    word_id: UUID
    status: Literal["got_it", "need_practice"]


class SynonymTestBuildRequest(BaseModel):
    lesson_number: int | None = Field(default=None, ge=1, le=6)
    count: int = Field(default=10, ge=0, le=200)  # 0 means All words
    word_ids: list[UUID] | None = None


class SynonymTestQuestionOut(BaseModel):
    word_id: UUID
    mode: Literal["choose", "meaning"]
    difficulty: Literal["easy", "medium", "hard"]
    lesson_number: int | None = None
    lesson_title: str | None = None
    speech_text: str
    hint_meaning_ta: str | None = None
    options: list[str]


class SynonymTestBuildOut(BaseModel):
    title: str
    lesson_number: int | None = None
    questions: list[SynonymTestQuestionOut]


class SynonymTestAnswerInput(BaseModel):
    word_id: UUID
    mode: Literal["choose", "meaning"]
    selected_answer: str = Field(default="", max_length=1000)


class SynonymTestSubmitRequest(BaseModel):
    answers: list[SynonymTestAnswerInput] = Field(min_length=1, max_length=200)


class SynonymTestResultItem(BaseModel):
    word_id: UUID
    mode: Literal["choose", "meaning"]
    word: str
    lesson_number: int | None = None
    lesson_title: str | None = None
    selected_answer: str
    correct_answer: str
    is_correct: bool
    meaning_en: str
    meaning_ta: str | None = None
    synonyms: list[str] = []
    example_sentence: str | None = None
    example_sentence_ta: str | None = None
    selected_option_note: str | None = None


class SynonymTestSubmitOut(BaseModel):
    score: int
    total: int
    percentage: float
    results: list[SynonymTestResultItem]
    wrong_word_ids: list[UUID]


class SynonymQuestionOut(BaseModel):
    word_id: UUID
    mode: Literal["choose", "meaning"]
    difficulty: Literal["easy", "medium", "hard"]
    lesson_number: int | None = None
    lesson_title: str | None = None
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
    lesson_number: int | None = None
    lesson_title: str | None = None
    meaning_en: str
    meaning_ta: str | None = None
    synonyms: list[str] = []
    example_sentence: str | None = None
    example_sentence_ta: str | None = None
    selected_option_note: str | None = None


class MatchWordItem(BaseModel):
    id: UUID
    word: str
    lesson_number: int | None = None
    hint_meaning_ta: str | None = None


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
    lesson_number: int | None = None
    lesson_title: str | None = None
    selected_synonym: str
    correct_synonym: str
    is_correct: bool
    meaning_en: str
    meaning_ta: str | None = None
    synonyms: list[str] = []
    example_sentence: str | None = None
    example_sentence_ta: str | None = None


class MatchCheckOut(BaseModel):
    score: int
    total: int
    results: list[MatchPairResult]


class SpellingNextOut(BaseModel):
    word_id: UUID
    difficulty: Literal["easy", "medium", "hard"]
    lesson_number: int | None = None
    lesson_title: str | None = None
    speech_text: str
    question_word: str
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
    expected_synonym: str | None = None
    lesson_number: int | None = None
    lesson_title: str | None = None
    meaning_en: str | None = None
    meaning_ta: str | None = None
    synonyms: list[str] = []
    example_sentence: str | None = None
    example_sentence_ta: str | None = None
    message: str
