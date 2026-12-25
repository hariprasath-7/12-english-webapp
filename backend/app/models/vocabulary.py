"""Pre-registered students, vocabulary words and practice attempts."""

import uuid
from datetime import datetime

from sqlalchemy import JSON, Boolean, CheckConstraint, DateTime, ForeignKey, Index, Integer, String, Text, Uuid, func
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, TimestampMixin, UUIDMixin


class VocabularyStatus:
    DRAFT = "draft"
    PUBLISHED = "published"


class VocabularyDifficulty:
    EASY = "easy"
    MEDIUM = "medium"
    HARD = "hard"


class VocabularyActivityType:
    SYNONYM_MCQ = "synonym_mcq"
    SYNONYM_MATCH = "synonym_match"
    MEANING_MCQ = "meaning_mcq"
    SPELLING = "spelling"
    FLASHCARD_GOT_IT = "flashcard_got_it"
    FLASHCARD_NEED_PRACTICE = "flashcard_need_practice"


UNIT_TITLES: dict[int, str] = {
    1: "Two Gentlemen of Verona",
    2: "A Nice Cup of Tea",
    3: "In Celebration of Being Alive",
    4: "The Summit",
    5: "The Chair",
    6: "On the Rule of the Road",
}


class PreRegisteredStudent(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "pre_registered_students"

    email: Mapped[str] = mapped_column(String(320), unique=True, nullable=False, index=True)
    full_name: Mapped[str | None] = mapped_column(String(200))
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True, server_default="1")
    linked_profile_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("profiles.id", ondelete="SET NULL"), index=True
    )
    created_by: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("profiles.id", ondelete="SET NULL")
    )


class VocabularyWord(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "vocabulary_words"

    word: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    meaning_en: Mapped[str] = mapped_column(Text, nullable=False)
    meaning_ta: Mapped[str | None] = mapped_column(Text)
    synonyms: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    example_sentence: Mapped[str | None] = mapped_column(Text)
    example_sentence_ta: Mapped[str | None] = mapped_column(Text)
    difficulty: Mapped[str] = mapped_column(
        String(10), nullable=False, default=VocabularyDifficulty.EASY, server_default="easy"
    )
    chapter_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("chapters.id", ondelete="SET NULL"), index=True
    )
    lesson_number: Mapped[int | None] = mapped_column(Integer, index=True)
    status: Mapped[str] = mapped_column(
        String(20), nullable=False, default=VocabularyStatus.DRAFT, server_default="draft"
    )
    created_by: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("profiles.id", ondelete="SET NULL")
    )

    __table_args__ = (
        CheckConstraint("difficulty IN ('easy', 'medium', 'hard')", name="ck_vocabulary_words_difficulty"),
        CheckConstraint("status IN ('draft', 'published')", name="ck_vocabulary_words_status"),
        CheckConstraint(
            "lesson_number IS NULL OR (lesson_number >= 1 AND lesson_number <= 6)",
            name="ck_vocabulary_words_lesson_number",
        ),
        Index("ix_vocabulary_words_status_difficulty", "status", "difficulty"),
    )


class VocabularyAttempt(Base, UUIDMixin):
    __tablename__ = "vocabulary_attempts"

    student_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    word_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("vocabulary_words.id", ondelete="CASCADE"), nullable=False, index=True
    )
    activity_type: Mapped[str] = mapped_column(String(30), nullable=False)
    submitted_answer: Mapped[str | None] = mapped_column(Text)
    is_correct: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    __table_args__ = (
        CheckConstraint(
            "activity_type IN ('synonym_mcq', 'synonym_match', 'meaning_mcq', 'spelling', "
            "'flashcard_got_it', 'flashcard_need_practice')",
            name="ck_vocabulary_attempts_activity_type",
        ),
        Index("ix_vocabulary_attempts_student_activity", "student_id", "activity_type"),
    )
