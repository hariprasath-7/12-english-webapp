"""Previous Year Question Papers (PYQ) models."""

import uuid
from datetime import datetime
from decimal import Decimal

from sqlalchemy import JSON, CheckConstraint, DateTime, ForeignKey, Index, Integer, Numeric, String, Text, Uuid, func
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, TimestampMixin, UUIDMixin


class PyqPaper(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "pyq_papers"

    slug: Mapped[str] = mapped_column(String(80), unique=True, nullable=False, index=True)
    year: Mapped[int] = mapped_column(Integer, nullable=False, index=True)
    paper_code: Mapped[str | None] = mapped_column(String(20))
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    subject: Mapped[str] = mapped_column(String(60), nullable=False, default="English", server_default="English")
    max_marks: Mapped[int] = mapped_column(Integer, nullable=False, default=90, server_default="90")
    duration_minutes: Mapped[int] = mapped_column(Integer, nullable=False, default=180, server_default="180")
    instructions: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="published", server_default="published")
    order_index: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")

    __table_args__ = (
        CheckConstraint("status IN ('draft', 'published')", name="ck_pyq_papers_status"),
        Index("ix_pyq_papers_status", "status", "order_index"),
    )


class PyqQuestion(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "pyq_questions"

    paper_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("pyq_papers.id", ondelete="CASCADE"), nullable=False
    )
    slug: Mapped[str] = mapped_column(String(120), unique=True, nullable=False, index=True)
    part: Mapped[str] = mapped_column(String(20), nullable=False)
    section: Mapped[str | None] = mapped_column(String(20))
    section_title: Mapped[str | None] = mapped_column(Text)
    section_instruction: Mapped[str | None] = mapped_column(Text)
    q_number: Mapped[int] = mapped_column(Integer, nullable=False)
    sub_label: Mapped[str | None] = mapped_column(String(10))
    choice_group: Mapped[str | None] = mapped_column(String(40))
    required_count: Mapped[int | None] = mapped_column(Integer)
    question_type: Mapped[str] = mapped_column(String(30), nullable=False)
    marks: Mapped[int] = mapped_column(Integer, nullable=False)
    order_index: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    prompt: Mapped[str] = mapped_column(Text, nullable=False)
    passage_or_lines: Mapped[str | None] = mapped_column(Text)
    underlined_text: Mapped[str | None] = mapped_column(String(160))
    chart_data: Mapped[dict | None] = mapped_column(JSON)
    options: Mapped[list[dict]] = mapped_column(JSON, nullable=False, default=list)
    correct_option: Mapped[str | None] = mapped_column(String(5))
    model_answer: Mapped[str] = mapped_column(Text, nullable=False, default="", server_default="")
    keywords: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    explanation_en: Mapped[str | None] = mapped_column(Text)
    explanation_ta: Mapped[str | None] = mapped_column(Text)
    topic_tag: Mapped[str | None] = mapped_column(String(60))
    board_note: Mapped[str | None] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="published", server_default="published")

    __table_args__ = (
        CheckConstraint("part IN ('PART_I', 'PART_II', 'PART_III', 'PART_IV')", name="ck_pyq_questions_part"),
        CheckConstraint(
            "question_type IN ('mcq', 'poem_lines', 'transform', 'erc', 'short', 'skill', 'paragraph', 'summary', 'letter', 'spot_error', 'story', 'comprehension')",
            name="ck_pyq_questions_type",
        ),
        CheckConstraint("status IN ('draft', 'published')", name="ck_pyq_questions_status"),
        Index("ix_pyq_questions_paper_order", "paper_id", "order_index"),
        Index("ix_pyq_questions_paper_part", "paper_id", "part"),
        Index("ix_pyq_questions_choice_group", "paper_id", "choice_group"),
    )


class PyqAttempt(Base, UUIDMixin):
    __tablename__ = "pyq_attempts"

    student_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False
    )
    paper_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("pyq_papers.id", ondelete="CASCADE"), nullable=False
    )
    mode: Mapped[str] = mapped_column(String(20), nullable=False)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="in_progress", server_default="in_progress")
    answers: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)
    part_i_score: Mapped[int | None] = mapped_column(Integer)
    self_score: Mapped[Decimal | None] = mapped_column(Numeric(5, 1))
    total_score: Mapped[Decimal | None] = mapped_column(Numeric(5, 1))
    max_score: Mapped[int] = mapped_column(Integer, nullable=False, default=90, server_default="90")
    remaining_seconds: Mapped[int | None] = mapped_column(Integer)
    started_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    submitted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )

    __table_args__ = (
        CheckConstraint(
            "mode IN ('exam', 'practice', 'part_I', 'part_II', 'part_III', 'part_IV')",
            name="ck_pyq_attempts_mode",
        ),
        CheckConstraint("status IN ('in_progress', 'submitted')", name="ck_pyq_attempts_status"),
        Index("ix_pyq_attempts_student_paper", "student_id", "paper_id", "updated_at"),
        Index("ix_pyq_attempts_status", "student_id", "status"),
    )
