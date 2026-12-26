"""Antonym words (exact PDF pairs, grouped into sets of 5) and student practice attempts."""

import uuid
from datetime import datetime

from sqlalchemy import JSON, Boolean, CheckConstraint, DateTime, ForeignKey, Index, Integer, String, Text, Uuid, func
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, TimestampMixin, UUIDMixin


class AntonymActivityType:
    ANTONYM_MCQ = "antonym_mcq"
    ANTONYM_MATCH = "antonym_match"
    FLASHCARD_GOT_IT = "flashcard_got_it"
    FLASHCARD_NEED_PRACTICE = "flashcard_need_practice"


class AntonymWord(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "antonym_words"

    word: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    # Verbatim PDF opposite(s), e.g. ["revealed", "open"] for "revealed / open"
    antonyms: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    antonym_display: Mapped[str] = mapped_column(String(200), nullable=False)
    meaning_en: Mapped[str] = mapped_column(Text, nullable=False)
    meaning_ta: Mapped[str | None] = mapped_column(Text)
    antonym_meaning_en: Mapped[str | None] = mapped_column(Text)
    antonym_meaning_ta: Mapped[str | None] = mapped_column(Text)
    example_sentence: Mapped[str | None] = mapped_column(Text)
    example_sentence_ta: Mapped[str | None] = mapped_column(Text)
    prefix_tip: Mapped[str | None] = mapped_column(String(200))
    pdf_note: Mapped[str | None] = mapped_column(Text)
    set_number: Mapped[int] = mapped_column(Integer, nullable=False, index=True)
    order_index: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    lesson_number: Mapped[int | None] = mapped_column(Integer, index=True)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="published", server_default="published")

    __table_args__ = (
        CheckConstraint("status IN ('draft', 'published')", name="ck_antonym_words_status"),
        CheckConstraint("set_number >= 1", name="ck_antonym_words_set_number"),
        CheckConstraint(
            "lesson_number IS NULL OR (lesson_number >= 1 AND lesson_number <= 6)",
            name="ck_antonym_words_lesson_number",
        ),
        Index("ix_antonym_words_status_set", "status", "set_number"),
    )


class AntonymAttempt(Base, UUIDMixin):
    __tablename__ = "antonym_attempts"

    student_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    antonym_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("antonym_words.id", ondelete="CASCADE"), nullable=False, index=True
    )
    activity_type: Mapped[str] = mapped_column(String(30), nullable=False)
    submitted_answer: Mapped[str | None] = mapped_column(Text)
    is_correct: Mapped[bool] = mapped_column(Boolean, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False, index=True
    )

    __table_args__ = (
        CheckConstraint(
            "activity_type IN ('antonym_mcq', 'antonym_match', 'flashcard_got_it', 'flashcard_need_practice')",
            name="ck_antonym_attempts_activity_type",
        ),
        Index("ix_antonym_attempts_student_activity", "student_id", "activity_type"),
    )
