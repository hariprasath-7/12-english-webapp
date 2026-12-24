"""Question, option and answer models."""

import uuid
from datetime import datetime

from sqlalchemy import (
    JSON,
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    Uuid,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin


class QuestionType:
    MCQ = "mcq"
    FILL_BLANK = "fill_blank"
    WRITTEN = "written"


class QuestionStatus:
    DRAFT = "draft"
    PENDING_REVIEW = "pending_review"
    APPROVED = "approved"
    PUBLISHED = "published"
    REJECTED = "rejected"
    ARCHIVED = "archived"


class Provenance:
    TEXTBOOK = "textbook"
    AI_GENERATED = "ai_generated"
    ADMIN_CREATED = "admin_created"


class Difficulty:
    EASY = "easy"
    MEDIUM = "medium"
    HARD = "hard"


class AnswerType:
    ACCEPTED = "accepted"  # accepted answer for fill-in-the-blank
    MODEL = "model"  # model answer for written questions


class Question(Base, TimestampMixin):
    __tablename__ = "questions"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    chapter_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("chapters.id", ondelete="CASCADE"), nullable=False, index=True
    )
    textbook_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("textbooks.id", ondelete="CASCADE"), nullable=False, index=True
    )
    question_type: Mapped[str] = mapped_column(String(20), nullable=False)
    prompt: Mapped[str] = mapped_column(Text, nullable=False)
    prompt_ta: Mapped[str | None] = mapped_column(Text)
    marks: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    difficulty: Mapped[str] = mapped_column(String(10), nullable=False, default=Difficulty.MEDIUM)
    is_important: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default="0")
    explanation_en: Mapped[str | None] = mapped_column(Text)
    explanation_ta: Mapped[str | None] = mapped_column(Text)
    model_answer_en: Mapped[str | None] = mapped_column(Text)
    model_answer_ta: Mapped[str | None] = mapped_column(Text)
    keywords: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    expected_points: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    accepted_answers: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    source_page: Mapped[int | None] = mapped_column(Integer)
    source_reference: Mapped[str | None] = mapped_column(String(300))
    provenance: Mapped[str] = mapped_column(String(20), nullable=False, default=Provenance.ADMIN_CREATED)
    status: Mapped[str] = mapped_column(
        String(20), nullable=False, default=QuestionStatus.DRAFT, server_default=QuestionStatus.DRAFT
    )
    generation_job_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("generation_jobs.id", ondelete="SET NULL"), nullable=True
    )
    checksum: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    created_by: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("profiles.id", ondelete="SET NULL"), nullable=True
    )
    reviewed_by: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("profiles.id", ondelete="SET NULL"), nullable=True
    )
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    chapter = relationship("Chapter", back_populates="questions")
    options = relationship(
        "QuestionOption",
        back_populates="question",
        cascade="all, delete-orphan",
        order_by="QuestionOption.order_index",
    )
    answers = relationship(
        "QuestionAnswer",
        back_populates="question",
        cascade="all, delete-orphan",
        order_by="QuestionAnswer.order_index",
    )

    __table_args__ = (
        CheckConstraint("question_type IN ('mcq', 'fill_blank', 'written')", name="ck_questions_type"),
        CheckConstraint(
            "status IN ('draft', 'pending_review', 'approved', 'published', 'rejected', 'archived')",
            name="ck_questions_status",
        ),
        CheckConstraint("provenance IN ('textbook', 'ai_generated', 'admin_created')", name="ck_questions_provenance"),
        CheckConstraint("difficulty IN ('easy', 'medium', 'hard')", name="ck_questions_difficulty"),
        CheckConstraint("marks > 0", name="ck_questions_marks_positive"),
        Index("ix_questions_chapter_status", "chapter_id", "status"),
    )


class QuestionOption(Base, TimestampMixin):
    __tablename__ = "question_options"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    question_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("questions.id", ondelete="CASCADE"), nullable=False, index=True
    )
    option_label: Mapped[str] = mapped_column(String(1), nullable=False)
    text_en: Mapped[str] = mapped_column(Text, nullable=False)
    text_ta: Mapped[str | None] = mapped_column(Text)
    explanation_en: Mapped[str | None] = mapped_column(Text)
    explanation_ta: Mapped[str | None] = mapped_column(Text)
    is_correct: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default="0")
    order_index: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")

    question = relationship("Question", back_populates="options")

    __table_args__ = (
        CheckConstraint("option_label IN ('A', 'B', 'C', 'D')", name="ck_question_options_label"),
        Index("uq_question_options_question_label", "question_id", "option_label", unique=True),
    )


class QuestionAnswer(Base, TimestampMixin):
    __tablename__ = "question_answers"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    question_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("questions.id", ondelete="CASCADE"), nullable=False, index=True
    )
    answer_type: Mapped[str] = mapped_column(String(20), nullable=False)
    answer_text: Mapped[str] = mapped_column(Text, nullable=False)
    answer_ta: Mapped[str | None] = mapped_column(Text)
    is_primary: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default="0")
    order_index: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")

    question = relationship("Question", back_populates="answers")

    __table_args__ = (CheckConstraint("answer_type IN ('accepted', 'model')", name="ck_question_answers_type"),)
