"""Test session and test response models. Snapshots preserve historical results."""

import uuid
from datetime import datetime

from sqlalchemy import (
    JSON,
    Boolean,
    CheckConstraint,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Uuid,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin


class TestStatus:
    IN_PROGRESS = "in_progress"
    SUBMITTED = "submitted"


class SelfAssessment:
    GOT_IT = "got_it"
    NEED_PRACTICE = "need_practice"


class TestScope:
    CHAPTER = "chapter"
    ALL = "all"


class TestSession(Base, TimestampMixin):
    __tablename__ = "test_sessions"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    student_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    chapter_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("chapters.id", ondelete="SET NULL"), nullable=True
    )
    title: Mapped[str] = mapped_column(String(300), nullable=False)
    scope: Mapped[str] = mapped_column(String(20), nullable=False, default=TestScope.CHAPTER)
    question_count: Mapped[int] = mapped_column(Integer, nullable=False)
    status: Mapped[str] = mapped_column(
        String(20), nullable=False, default=TestStatus.IN_PROGRESS, server_default=TestStatus.IN_PROGRESS
    )
    objective_score: Mapped[float | None] = mapped_column(Float)
    max_objective_marks: Mapped[float | None] = mapped_column(Float)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    submitted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    responses = relationship(
        "TestResponse",
        back_populates="session",
        cascade="all, delete-orphan",
        order_by="TestResponse.order_index",
    )

    __table_args__ = (
        CheckConstraint("status IN ('in_progress', 'submitted')", name="ck_test_sessions_status"),
        CheckConstraint("scope IN ('chapter', 'all')", name="ck_test_sessions_scope"),
        Index("ix_test_sessions_student_status", "student_id", "status"),
    )


class TestResponse(Base, TimestampMixin):
    __tablename__ = "test_responses"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    test_session_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("test_sessions.id", ondelete="CASCADE"), nullable=False, index=True
    )
    question_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("questions.id", ondelete="SET NULL"), nullable=True
    )
    order_index: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    question_snapshot: Mapped[dict] = mapped_column(JSON, nullable=False)
    selected_option_id: Mapped[uuid.UUID | None] = mapped_column(Uuid(as_uuid=True), nullable=True)
    selected_option_label: Mapped[str | None] = mapped_column(String(1))
    answer_text: Mapped[str | None] = mapped_column(String(5000))
    is_correct: Mapped[bool | None] = mapped_column(Boolean)
    marks_awarded: Mapped[float | None] = mapped_column(Float)
    self_assessment: Mapped[str | None] = mapped_column(String(20))
    answered_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    session = relationship("TestSession", back_populates="responses")

    __table_args__ = (
        CheckConstraint(
            "self_assessment IS NULL OR self_assessment IN ('got_it', 'need_practice')",
            name="ck_test_responses_self_assessment",
        ),
        Index("uq_test_responses_session_question", "test_session_id", "question_id", unique=True),
    )
