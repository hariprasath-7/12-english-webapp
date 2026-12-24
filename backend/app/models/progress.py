"""Student progress and study activity records."""

import uuid
from datetime import datetime, timezone

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Index, Integer, String, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, TimestampMixin


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class ProgressStatus:
    LEARNING = "learning"
    LEARNED = "learned"
    NEEDS_PRACTICE = "needs_practice"


class ActivityType:
    MCQ_ANSWER = "mcq_answer"
    FILL_BLANK_CHECK = "fill_blank_check"
    WRITTEN_REVEAL = "written_reveal"
    WRITTEN_SELF_ASSESS = "written_self_assess"


class ActivityResult:
    CORRECT = "correct"
    INCORRECT = "incorrect"
    REVEALED = "revealed"
    GOT_IT = "got_it"
    NEED_PRACTICE = "need_practice"


class StudentProgress(Base, TimestampMixin):
    __tablename__ = "student_progress"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    student_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    question_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("questions.id", ondelete="CASCADE"), nullable=False, index=True
    )
    chapter_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("chapters.id", ondelete="CASCADE"), nullable=False, index=True
    )
    status: Mapped[str] = mapped_column(
        String(20), nullable=False, default=ProgressStatus.LEARNING, server_default=ProgressStatus.LEARNING
    )
    attempts: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    correct_attempts: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    last_activity_type: Mapped[str | None] = mapped_column(String(30))
    last_studied_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    __table_args__ = (
        CheckConstraint("status IN ('learning', 'learned', 'needs_practice')", name="ck_student_progress_status"),
        Index("uq_student_progress_student_question", "student_id", "question_id", unique=True),
        Index("ix_student_progress_student_chapter", "student_id", "chapter_id"),
    )


class StudyRecord(Base):
    __tablename__ = "study_records"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    student_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    question_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("questions.id", ondelete="SET NULL"), nullable=True
    )
    chapter_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("chapters.id", ondelete="SET NULL"), nullable=True
    )
    activity_type: Mapped[str] = mapped_column(String(30), nullable=False)
    result: Mapped[str] = mapped_column(String(20), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utcnow)

    __table_args__ = (
        CheckConstraint(
            "activity_type IN ('mcq_answer', 'fill_blank_check', 'written_reveal', 'written_self_assess')",
            name="ck_study_records_activity",
        ),
        CheckConstraint(
            "result IN ('correct', 'incorrect', 'revealed', 'got_it', 'need_practice')",
            name="ck_study_records_result",
        ),
        Index("ix_study_records_student_created", "student_id", "created_at"),
    )
